// Derive a light mask and a forgiving hit target from the same alpha tile.
// No per-frame image processing or pointer tracking is needed in the browser.
import sharp from 'sharp';

const side = 256;
const pad = 24;
const stride = side + 2 * pad;
const mono = (pixels) => sharp(pixels, { raw: { width: stride, height: stride, channels: 1 } }).greyscale();

function outside(alpha) {
	// Flood from the transparent margin. Don't fill closed details, such as
	// the cutwork in the dress or the jewels at the ear, with a light source.
	const open = new Uint8Array(alpha.length);
	const queue = new Uint32Array(alpha.length);
	let end = 0;
	const visit = (i) => {
		if (alpha[i] < 80 && !open[i]) {
			open[i] = 1;
			queue[end++] = i;
		}
	};
	visit(0);
	for (let j = 0; j < end; j++) {
		const i = queue[j];
		if (i % stride) visit(i - 1);
		if (i % stride < stride - 1) visit(i + 1);
		if (i >= stride) visit(i - stride);
		if (i < alpha.length - stride) visit(i + stride);
	}
	return open;
}

function hitPath(open, soft) {
	// Only the invisible pointer target is simplified. Include nearby pixels
	// to keep fingers, loose hair and the small props easy to select by touch.
	const step = 4;
	let d = '';
	for (let y = 0; y < side; y += step) {
		let start = -1;
		for (let x = 0; x <= side; x += step) {
			const i = (y + pad + step / 2) * stride + x + pad + step / 2;
			const hit = x < side && (!open[i] || soft[i] >= 16);
			if (hit && start < 0) start = x;
			if (!hit && start >= 0) {
				d += 'M' + start + ' ' + y + 'H' + x + 'v' + step + 'H' + start + 'Z';
				start = -1;
			}
		}
	}
	return d;
}

export async function contours(sheet) {
	const tiles = [];
	const paths = [];
	for (let n = 0; n < 6; n++) {
		const left = n % 3;
		const top = Math.floor(n / 3);
		const tile = sharp(sheet).extract({ left: 512 * left, top: 512 * top, width: 512, height: 512 });
		const alpha = await tile
			.resize(side, side, { fit: 'fill' })
			.extend({ top: pad, bottom: pad, left: pad, right: pad, background: '#0000' })
			.extractChannel('alpha')
			.raw()
			.toBuffer();
		if (n === 5) {
			// The departing dove moves independently of the figure.
			for (let y = 0; y < side * 0.16; y++) {
				const offset = (y + pad) * stride + pad;
				alpha.fill(0, offset, offset + Math.ceil(side * (y < side * 0.11 ? 0.21 : 0.16)));
			}
		}
		const open = outside(alpha);
		const blur = (sigma) => mono(alpha).blur(sigma).raw().toBuffer();
		const [edge, near, far] = await Promise.all([blur(1.45), blur(5.5), blur(11)]);
		const light = Buffer.alloc(alpha.length);
		for (let i = 0; i < alpha.length; i++) {
			if (!open[i]) continue;
			const strength = edge[i] * 0.86 + near[i] * 0.73 + far[i] * 0.46;
			light[i] = Math.min(255, Math.round(strength / 6) * 6);
		}
		paths.push(hitPath(open, near));
		const input = await sharp({ create: { width: stride, height: stride, channels: 3, background: '#fff' } })
			.joinChannel(light, { raw: { width: stride, height: stride, channels: 1 } })
			.png()
			.toBuffer();
		tiles.push({ input, top: top * stride, left: left * stride });
	}
	const mask = await sharp({ create: { width: stride * 3, height: stride * 2, channels: 4, background: '#0000' } })
		.composite(tiles)
		.webp({ lossless: true })
		.toBuffer();
	return { mask, paths, side, inset: (-100 * pad) / side };
}
