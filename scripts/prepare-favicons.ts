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
	if (isSiteAvatar) {
		await writeSiteIcons();
		continue;
	}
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
}
console.log('Generated favicon variants and the Telysta site icons.');

async function writeSiteIcons() {
	// Public tab / favorites icons come from the official Telysta · Camellia III.10
	// pack, never from the legacy R2 profile portraits. The flower emblem is the
	// tab logo; the official character portrait is the favorites / app icon.
	const portrait = 'public/brand/telysta-camellia-avatar.png';
	await Promise.all([
		fs.copyFile('public/brand/Telysta-Camellia-32.png', 'public/favicon-32x32.png'),
		fs.copyFile('public/brand/Telysta-Camellia-32.png', 'public/favicons/telysta-32.png'),
		fs.copyFile('public/brand/Telysta-Camellia-48.png', 'public/favicons/telysta-48.png'),
		fs.copyFile('public/brand/favicon.ico', 'public/favicon.ico'),
		sharp(portrait).resize(192, 192).png({ palette: true, quality: 100, compressionLevel: 9, effort: 10 }).toFile('public/favicon-192x192.png'),
		sharp(portrait).resize(180, 180).png({ palette: true, quality: 100, compressionLevel: 9, effort: 10 }).toFile('public/apple-touch-icon.png'),
	]);
}
