import fs from 'node:fs/promises';
import path from 'node:path';
import { parseArgs } from 'node:util';
import sharp from 'sharp';
import { HOME_PROFILES } from '../src/config/pages/homeProfiles';

const { values } = parseArgs({ options: { source: { type: 'string' }, cdn: { type: 'boolean' } } });
if (!values.source && !values.cdn) throw new Error('Use --source <local avatars directory> or --cdn');
await fs.mkdir('public/favicons', { recursive: true });
for (const profile of HOME_PROFILES) {
	const isSiteAvatar = profile.id === 'telysta';
	if (profile.enabled === false && !isSiteAvatar) continue;
	const filename = decodeURIComponent(new URL(profile.avatar.src, 'https://assets.telysta.com/').pathname.split('/').at(-1)!);
	let source: string | Buffer;
	if (profile.avatar.src.startsWith('/media/')) source = await fs.readFile(path.join('public', profile.avatar.src));
	else if (values.source) source = path.join(values.source, filename);
	else {
		const response = await fetch(profile.avatar.src, { signal: AbortSignal.timeout(30000) });
		if (!response.ok) throw new Error(`Avatar download failed: ${profile.id} (${response.status})`);
		source = Buffer.from(await response.arrayBuffer());
	}
	if (profile.enabled !== false) {
		for (const size of [32, 48]) {
			await sharp(source).resize(size, size, { fit: 'cover' }).png().toFile(`public/favicons/${profile.id}-${size}.png`);
		}
	}
	if (isSiteAvatar) await writeSiteIcons(source);
}
console.log('Generated favicon variants and the Telysta site icons.');

async function writeSiteIcons(source: string | Buffer) {
	const small = await sharp(source).resize(32, 32).png().toBuffer();
	// A single PNG image directory entry for browsers that request /favicon.ico.
	const icoHeader = Buffer.from([0, 0, 1, 0, 1, 0, 32, 32, 0, 0, 1, 0, 32, 0, 0, 0, 0, 0, 22, 0, 0, 0]);
	icoHeader.writeUInt32LE(small.length, 14);

	await Promise.all([
		fs.writeFile('public/favicon-32x32.png', small),
		fs.writeFile('public/favicon.ico', Buffer.concat([icoHeader, small])),
		sharp(source).resize(192, 192).png({ palette: true }).toFile('public/favicon-192x192.png'),
		sharp(source).resize(180, 180).flatten({ background: '#f7f2e9' }).png({ palette: true }).toFile('public/apple-touch-icon.png'),
	]);
}
