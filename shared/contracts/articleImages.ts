import { fromMarkdown } from 'mdast-util-from-markdown';
import { splitMarkdownSource } from './markdownSource';

// Only normalized Markdown image destinations in this namespace can move
// private draft media into a production build. No object keys from frontmatter.
export const maxImageBytes = 8 * 1024 * 1024;
export const imageTypes = { png: 'image/png', jpg: 'image/jpeg', webp: 'image/webp' } as const;
export type ImageType = keyof typeof imageTypes;
export function imageType(bytes: Uint8Array): ImageType {
	if (!bytes.length || bytes.length > maxImageBytes) throw new Error('图片大小须在 8 MB 以内。');
	const starts = (...prefix: number[]) => prefix.every((value, index) => bytes[index] === value);
	if (starts(137,80,78,71,13,10,26,10)) return 'png';
	if (starts(255,216,255)) return 'jpg';
	if (starts(82,73,70,70) && String.fromCharCode(...bytes.slice(8,12)) === 'WEBP') return 'webp';
	throw new Error('仅支持 PNG、JPEG 和 WebP 图片。');
}
export function manifestPath(id: string) {
	if (!/^WEISER[a-f0-9]{12}$/.test(id)) throw new Error('文章编号无效。');
	return 'data/blog-assets/attachments/' + id + '.json';
}
export const manifestPattern = /^data\/blog-assets\/attachments\/WEISER[a-f0-9]{12}\.json$/;
export const imageName = /^[a-f0-9]{64}\.(?:png|jpg|webp)$/;
export function articleImages(id: string, markdown: string) {
	manifestPath(id);
	const images = new Set<string>();
	const prefix = '/blog_imgs/' + id + '/';
	if (!markdown.includes('/blog_imgs/')) return [];
	const tree = fromMarkdown(splitMarkdownSource(markdown).body);
	function collect(node: typeof tree | (typeof tree.children)[number]) {
		if (node.type === 'image' && node.url.startsWith('/blog_imgs/WEISER')) {
			const file = node.url.slice(prefix.length);
			if (!node.url.startsWith(prefix) || !imageName.test(file))
				throw new Error('请使用当前文章上传的图片。');
			images.add(file);
		}
		if (node.type === 'definition' && node.url.startsWith('/blog_imgs/WEISER'))
			throw new Error('配图请使用直接插入的 Markdown 图片。');
		if ('children' in node) node.children.forEach(collect);
	}
	collect(tree);
	if (images.size > 40) throw new Error('单篇文章最多附加 40 张图片。');
	return [...images].sort();
}
export function manifestText(images: string[]) {
	return JSON.stringify({images}, null, 2) + '\n';
}
