import { articleImages, imageName, imageType, imageTypes, maxImageBytes, type ImageType } from '../../../shared/contracts/articleImages';
import { HttpError, json } from './http';

function storage(env: ConsoleEnv) {
	if (!env.ARTICLE_IMAGES) throw new HttpError(503, '私有配图存储尚未配置。');
	return env.ARTICLE_IMAGES;
}
export async function requireImages(env: ConsoleEnv, id: string, source: string) {
	let files;
	try { files = articleImages(id, source); }
	catch { throw new HttpError(422, '请检查文章配图编号、文件名和数量。'); }
	for (const file of files) {
		if (!await storage(env).head(id + '/' + file)) throw new HttpError(422, '配图缺失，请重新上传。');
	}
}

export async function handleArticleImage(request: Request, env: ConsoleEnv, id: string, file?: string) {
	const article = await env.DB.prepare("SELECT id FROM documents WHERE kind='post' AND id=?1").bind('post_'+id).first();
	if (!article) throw new HttpError(404, '文章不存在。');
	const bucket = storage(env);
	if (request.method === 'GET' && file && imageName.test(file)) {
		return readImage(bucket, id + '/' + file);
	}
	if (request.method !== 'PUT' || file) throw new HttpError(405, '方法不支持。');
	const size=Number(request.headers.get('Content-Length'));
	if (!Number.isSafeInteger(size) || size<1 || size>maxImageBytes) throw new HttpError(413,'请选择 8 MB 以内的图片。');
	const data=await request.arrayBuffer();
	if (size!==data.byteLength) throw new HttpError(400,'文件传输不完整。');
	let ext;
	try { ext=imageType(new Uint8Array(data)); }
	catch { throw new HttpError(415,'仅支持 PNG、JPEG 和 WebP 图片。'); }
	const hash=await crypto.subtle.digest('SHA-256',data);
	const name=Array.from(new Uint8Array(hash),v=>v.toString(16).padStart(2,'0')).join('')+'.'+ext;
	await bucket.put(id+'/'+name,data,{sha256:hash,httpMetadata:{contentType:imageTypes[ext]}});
	return json({src:'/blog_imgs/'+id+'/'+name},201);
}

async function readImage(bucket: R2Bucket, key: string) {
	const image = await bucket.get(key);
	if (!image) throw new HttpError(404, '配图不存在。');
	return new Response(image.body, { headers: {
		'Content-Type': imageTypes[key.split('.')[1] as ImageType],
		'Cache-Control': 'private, no-store', 'X-Content-Type-Options':'nosniff',
		'X-Robots-Tag': 'noindex',
	} });
}

// A build can read a single known object. A browser session never grants this permission.
export async function readBuildImage(request: Request, env: ConsoleEnv & {ARTICLE_IMAGES_READ_TOKEN?: string}, key: string) {
	const token = env.ARTICLE_IMAGES_READ_TOKEN;
	const encoder = new TextEncoder();
	const supplied = encoder.encode(request.headers.get('Authorization') || '');
	const expected = encoder.encode('Bearer ' + token);
	if (!token || token.length !== 64 || supplied.length !== expected.length ||
		!crypto.subtle.timingSafeEqual(supplied, expected)) throw new HttpError(401, '构建凭证无效。');
	if (request.method !== 'GET' || !/^WEISER[a-f0-9]{12}\//.test(key) || !imageName.test(key.slice(19)))
		throw new HttpError(404, '配图不存在。');
	return readImage(storage(env), key);
}
