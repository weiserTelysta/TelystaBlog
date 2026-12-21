import {createHash} from 'node:crypto';
import {execFileSync} from 'node:child_process';
import {mkdir, readFile, readdir, writeFile} from 'node:fs/promises';
import {dirname,join} from 'node:path';
import sharp from 'sharp';
import {articleImages,imageType,manifestPath,manifestText,maxImageBytes} from '../shared/contracts/articleImages';
import {readPostLinkIndex} from './lib/post-link-index.mjs';

const [action, id, input] = process.argv.slice(2);
const bucket = 'telysta-private-article-images';
const digest = (data:Buffer) => createHash('sha256').update(data).digest('hex');
const posts: {id:string; file:string; body:string; href:string; data:{draft?:boolean;access?:string}}[] = readPostLinkIndex().posts;
const production = process.env.CF_PAGES === '1' && process.env.CF_PAGES_BRANCH === 'main';
const cache = '.article-images';
const generated = 'data/blog-assets/attachments';

async function save(path:string, data:Buffer|string) {
	await mkdir(dirname(path),{recursive:true});
	await writeFile(path,data);
}

async function validate(bytes:Buffer) {
	const ext=imageType(bytes);
	const image=sharp(bytes,{limitInputPixels:40_000_000,failOn:'warning'});
	const meta=await image.metadata();
	if ((meta.format==='jpeg'?'jpg':meta.format)!==ext || (meta.pages || 1)>1)
		throw new Error('仅支持单帧图片。');
	await image.clone().resize(32,32).toBuffer();
	return digest(bytes)+'.'+ext;
}

async function download(key:string) {
	const {ARTICLE_IMAGES_READ_TOKEN:token} = process.env;
	if (!token) throw new Error('缺少生产环境私有配图只读配置。');
	const res = await fetch('https://telysta.com/console/api/build-images/'+key, {
		headers:{Authorization:'Bearer '+token},redirect:'error',signal:AbortSignal.timeout(30000)
	});
	if (!res.ok || Number(res.headers.get('content-length')) > maxImageBytes) throw new Error('配图读取失败 '+key);
	return Buffer.from(await res.arrayBuffer());
}

if (action==='add') {
	if (!posts.some(post=>post.id===id) || !input) throw new Error('用法：npm run post:image -- add WEISER编号 图片路径');
	const bytes=await readFile(input);
	const file=await validate(bytes);
	await save(join(cache,id,file),bytes);
	console.log('![图片说明](/blog_imgs/'+id+'/'+file+')');
} else {
	if (!['sync','upload','build','check'].includes(action)) throw new Error('请选择 add、sync、upload、check 或 build。');
	if (action==='upload' && !posts.some(post=>post.id===id)) throw new Error('请指定文章编号。');
	const known=new Set<string>();
	const existing:string[]=await readdir(generated).catch((error:NodeJS.ErrnoException)=>{
		if (error.code==='ENOENT') return [];
		throw error;
	});
	for (const post of posts) {
		const path=manifestPath(post.id);
		const files=articleImages(post.id,await readFile(post.file,'utf8'));
		known.add(post.id+'.json');
		if (!files.length && !existing.includes(post.id+'.json')) continue;
		const expected=manifestText(files);
		if (action==='sync' && (!id || id===post.id)) await save(path,expected);
		if (await readFile(path,'utf8') !== expected) throw new Error(path+' 与正文不符，请运行 npm run post:image -- sync');
		for (const file of files) {
			const key=post.id+'/'+file;
			if (action==='upload' && post.id===id) {
				const local=join(cache,key);
				const bytes = await readFile(local).catch(async (error:NodeJS.ErrnoException) => {
					if (error.code !== 'ENOENT') throw error;
					// A previous author may already have uploaded the original.
					const original = execFileSync('workers/console/node_modules/.bin/wrangler',
						['r2','object','get',bucket+'/'+key,'--pipe','--remote'],{maxBuffer:maxImageBytes+1});
					if (await validate(original)!==file) throw new Error('远端配图不匹配 '+key);
					return null;
				});
				if (!bytes) continue;
				if (await validate(bytes)!==file) throw new Error('配图校验失败 '+key);
				execFileSync('workers/console/node_modules/.bin/wrangler',['r2','object','put',bucket+'/'+key,'--file',local,'--remote'],{stdio:'inherit'});
			}
			if (action!=='build' || post.data.draft || (post.data.access && post.data.access!=='public')) continue;
			const target=join('dist/blog_imgs',key);
			if (!production) {
				// Untrusted previews never contact the private bucket.
				const ext=file.split('.')[1] as 'png'|'jpg'|'webp';
				await save(target,await sharp({create:{width:640,height:360,channels:3,background:'#ede6dc'}}).toFormat(ext==="jpg"?"jpeg":ext).toBuffer());
				continue;
			}
			const html=await readFile(join('dist',post.href,'index.html'),'utf8');
			if(!html.includes('src="/blog_imgs/'+key+'"')) throw new Error('上线正文未引用配图 '+key);
			const bytes=await download(key);
			if(await validate(bytes)!==file) throw new Error('配图指纹不一致 '+key);
			// Re-encode to discard metadata and any bytes outside the image.
			await save(target,await sharp(bytes).rotate().toBuffer());
		}
	}
	if(existing.some(name=>!known.has(name))) throw new Error('存在无对应文章的配图清单。');
}
