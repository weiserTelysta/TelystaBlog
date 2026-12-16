const Atelier = (() => {
	const night = 'var(--void)',
		shade = 'var(--wall)',
		edge = 'var(--arch-trim)',
		gold = 'var(--star)',
		dark = 'var(--sky-haze)';
	const seq = (n, fn) => Array.from({ length: n }, (_, i) => fn(i)).join('');
	const group = (children, attrs = '') => `<g ${attrs}>${children}</g>`;
	const place = (x, y, body, scale = 1, angle = 0) =>
		group(body, `transform="translate(${x} ${y}) rotate(${angle}) scale(${scale})"`);
	const path = (d, fill, alpha = 1) => `<path d="${d}" fill="${fill}" opacity="${alpha}"/>`;
	const line = (d, color = edge, w = 1, alpha = 1) =>
		`<path d="${d}" fill="none" stroke="${color}" stroke-width="${w}" opacity="${alpha}" stroke-linecap="round"/>`;
	const rect = (x, y, w, h, fill, alpha = 1) =>
		`<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="${fill}" opacity="${alpha}"/>`;
	const oval = (x, y, rx, ry, fill, alpha = 1) =>
		`<ellipse cx="${x}" cy="${y}" rx="${rx}" ry="${ry}" fill="${fill}" opacity="${alpha}"/>`;
	const ref = (id, x = 0, y = 0, scale = 1, a = 1, angle = 0) =>
		`<use href="#${id}" opacity="${a}" transform="translate(${x} ${y}) rotate(${angle}) scale(${scale})"/>`;
	const glint = (x, y, size = 1) => place(x, y, oval(0, 0, 51, 51, 'url(#aura)', 0.7) + ref('star'), size);
	const motion = (name, s, delay = 0) => group(s, `class="act ${name}" style="animation-delay:${delay}s"`);
	const both = (s, cx = 1040) => s + group(s, `transform="translate(${2 * cx} 0) scale(-1 1)"`);

	let seed = 31;
	const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
	const rand = random,
		sequence = seq;
	const mist = (x, y, w, h, o) => oval(x, y, w, h, 'url(#aura)', o);
	function glaze(s, distance, attrs = '') {
		return `<div class="plane ${distance}" ${attrs}><svg viewBox="0 0 1600 1000" preserveAspectRatio="xMidYMid meet">${s}</svg></div>`;
	}

	const plane = (scale) => 'translate(1040 535) scale(' + scale + ')';
	const point = (x, y, r, o) => `<circle cx="${x}" cy="${y}" r="${r}" opacity="${o}" fill="var(--dust)"/>`;
	const sparkle = (x, y, r) =>
		`<g transform="translate(${x} ${y}) scale(${r})"><circle r="42" fill="url(#aura)"/><use href="#star"/></g>`;
	const ring = (x, y, w, h, a, opacity) =>
		`<ellipse cx="${x}" cy="${y}" rx="${w}" ry="${h}" transform="rotate(${a} ${x} ${y})" fill="none" stroke="var(--ring)" stroke-width="0.8" opacity="${opacity}"/>`;
	function vault() {
		const hall = [0.19, 0.24, 0.3, 0.38, 0.49, 0.64, 0.81, 1.04, 1.4, 1.98, 2.84];
		const architecture = hall
			.map((s, i) => {
				const a = hall[i + 1] || 4;
				// Taper the side wall along the true perspective spandrel so it never leaves a vertical gap above the nave.
				const panel = `<path d="M${300 * s} ${s * 138} L${300 * a} ${138 * a} L${300 * a} ${-345 * a} L${300 * s} ${-345 * s}Z" fill="var(--wall)" opacity=".68"/>
<g transform="translate(${300 * s} 0) scale(${3 * (a - s)} ${s}) skewY(-11)">
<path d="M12 115V-180Q12 -245 50 -298 Q88 -245 88 -180V148Z" fill="var(--glass)" stroke="var(--glass-trim)"/>
<path d="M17 107V-176Q17 -245 50 -275Q83 -245 83 -176V136Z M50 -248L75 -90L50 91L25 -90Z" stroke="var(--tracery)" fill="var(--glass-dark)"/>
<path d="M50 -220L70 -89L50 17L30 -89Z" fill="var(--glass-facet)" stroke="var(--facet-edge)"/>
<path d="M50 -185L56 -89L50 -18L44 -89Z" fill="var(--light)" />
<use href="#star" x="50" y="66"/>
</g>`;
				return `<g opacity="${Math.min(0.94, s * 1.3)}"><g transform="translate(1040 535)">${panel}<g transform="scale(-1 1)">${panel}</g></g>
<use href="#arch" transform="${plane(s)}"/></g>`;
			})
			.join('');
		// Soft continuous cathedral ceiling canopy enclosing the outer vault without hard vertical edges.
		const canopy = `<path d="M-260 -120H2340V535L1040 449L-260 535Z" fill="var(--wall)" opacity=".34"/>`;
		return `<g id="hall">${canopy}${architecture}</g>
<path d="M-40 1040L982 560H1098L2120 1040Z" fill="url(#ground)" opacity=".91"/>
<g opacity=".20" transform="translate(0 1070) scale(1 -1)"><use href="#hall"/></g>
<g stroke="var(--floor-line)" stroke-width=".8" opacity=".46">${[-2.15, -1.86, -1.83, -1.33, -1.26, -0.73, 0.73, 1.26, 1.33, 1.83, 1.86, 2.15].map((t) => `<path d="M${1040 + t * 24} 559 L${1040 + t * 510} 1045"/>`).join('')}
${hall.map((s) => `<path d="M${1040 - 300 * s} ${535 + 138 * s}h${600 * s}"/>`).join('')}</g>
${sequence(40, (i) => {
	const d = 31 + i * i * 0.28;
	return [-1, 1]
		.map(
			(sign) =>
				`<path d="M${1040 + d * sign * 1.28} ${535 + d} h${sign * d * 0.05}" stroke="var(--floor-inlay)" opacity=".65"/>`,
		)
		.join('');
})}`;
	}
	// Consolidate thousands of tiny stars into a handful of round-capped paths.
	function stipple(count, xy) {
		const tracks = ['', '', '', ''];
		for (let i = 0; i < count; i++) {
			const [x, y] = xy(i);
			tracks[Math.floor(random() ** 3 * 4)] += 'M' + x.toFixed(1) + ' ' + y.toFixed(1) + 'h.1';
		}
		return tracks.map((d, k) => line(d, 'var(--dust)', 0.69 + k * 0.52, 0.33 + k * 0.16)).join('');
	}
	function dust() {
		return (
			stipple(650, () => [random() * 1600, random() * 950]) +
			stipple(400, () => {
				const x = random() * 1550;
				return [x, 650 - x * 0.28 + Math.cos(x / 150) * 50 + (random() - random()) * 88];
			})
		);
	}
	function circles() {
		return (
			ring(1040, 665, 157, 23, 0, 0.76) +
			ring(1040, 665, 169, 27, 0, 0.26) +
			ring(1040, 665, 206, 33, 0, 0.25) +
			ring(1040, 665, 213, 34, 0, 0.17) +
			sequence(72, (i) =>
				point(
					1040 + 191 * Math.cos((i * Math.PI) / 36),
					665 + 30 * Math.sin((i * Math.PI) / 36),
					i % 6 === 0 ? 1.6 : 0.6,
					0.9,
				),
			) +
			ring(1040, 551, 242, 62, -21, 0.55) +
			ring(1040, 551, 255, 66, -21, 0.23) +
			sequence(12, (i) => ring(1040, 550, 415 + i * 4, 119 + i * 2, -22 + i * 0.5, 0.06))
		);
	}
	function fire() {
		return (
			[
				[1225, 440, 1.5],
				[833, 595, 0.9],
				[1010, 680, 0.5],
				[728, 414, 1.1],
				[1355, 413, 1.3],
				[1040, 106, 1.1],
				[902, 263, 0.65],
				[538, 658, 0.65],
				[1193, 755, 0.55],
				[1094, 309, 0.5],
				[643, 215, 0.46],
			]
				.map((a, i) => motion('shine', sparkle(...a), -i * 0.73))
				.join('') +
			stipple(270, () => {
				const t = random() * 4.7;
				return [
					1040 + 241 * Math.cos(t) * 0.93 + 61 * Math.sin(t) * 0.36 + random() * 8,
					551 - 241 * Math.cos(t) * 0.36 + 61 * Math.sin(t) * 0.93 + (random() - random()) * 20,
				];
			})
		);
	}

	const warm = 'var(--arch-crest)',
		silver = 'var(--arch-trim)',
		glass = 'var(--glass-facet)';
	const outline = (x, y, r, opacity = 0.6) => ring(x, y, r, r, 0, opacity);
	function tracer(size, count) {
		const petal =
			line('M0-15 C-31-26 -17-74 0-92 C17-74 31-26 0-15 M0-31 C-12-41 -9-66 0-79 C9-66 12-41 0-31', warm, 0.58, 0.7) +
			path('M0-36Q-11-48 0-75Q11-48 0-36', glass, 0.56) +
			ref('star', 0, -59, 0.26, 0.65);
		return place(
			0,
			0,
			seq(count, (i) => place(0, 0, petal, 1, (i * 360) / count)) +
				seq(3, (i) => outline(0, 0, 88 + 4 * i)) +
				ticks(96, count * 6, 6, 0.65),
			size / 100,
		);
	}
	function filigree(length) {
		return (
			line(`M0 0V${length}`, silver, 0.95, 0.68) +
			seq(5, (i) => oval(0, length - i * 14, i === 0 ? 3 : 1.34, i === 0 ? 7 : 1.34, gold, 0.73)) +
			place(0, length, line('M0-46L12 0L0 46L-12 0Z M0-23L7 0L0 23L-7 0Z', warm, 0.92, 0.84) + glint(0, 0, 1))
		);
	}
	// Project a grand open-air starlit observatory library cloister.
	// Twin tiered book walls frame a soaring celestial sphere, open-air astronomical ribs,
	// and a distant triumphal horizon gate — all strictly obeying perspective toward (1040, 535).
	const depthStops = [0.18, 0.24, 0.33, 0.45, 0.61, 0.84, 1.15, 1.6, 2.25, 3.15];
	function terraceWall() {
		const x0 = 1040,
			y0 = 535;
		const to = (s, y, x = 300) => `${(x0 + s * x).toFixed(2)} ${(y0 + s * y).toFixed(2)}`;
		const span = (a, b, y, x = 300) => `M${to(a, y, x)}L${to(b, y, x)}`;
		const face = (a, b, y, z, x = 300) => span(a, b, y, x) + `L${to(b, z, x)}L${to(a, z, x)}Z`;
		function shelf(a, b, base, pitch) {
			const bindings = ['', '', '', '', ''];
			let tooling = '',
				foil = '';
			const count = b < 0.55 ? 7 : 12;
			for (let j = 0; j < count; j++) {
				const at = (t) => 1 / ((1 - t) / a + t / b);
				const s = at(j / count),
					e = at((j + 0.89) / count);
				const h = pitch * (0.56 + rand() * 0.32);
				const tone = Math.floor(rand() * 5);
				if (rand() < 0.06) continue;
				bindings[tone] += face(s, e, base - h, base, 302);
				tooling += span(s, e, base - h + 2.4, 302) + span(s, e, base - 3, 302);
				if (rand() > 0.46) foil += span(s, e, base - h + 6.5, 302);
			}
			return (
				bindings
					.map((d, j) =>
						path(
							d,
							[glass, edge, 'var(--sky-halo)', 'var(--pier)', 'var(--moulding)'][j],
							[0.68, 0.56, 0.66, 0.84, 0.45][j],
						),
					)
					.join('') +
				line(tooling, warm, b * 0.52, 0.72) +
				line(foil, gold, b * 1.05, 0.66) +
				path(face(a, b, base, base + 4.5, 301), shade) +
				line(span(a, b, base, 301), warm, b * 0.88, 0.78)
			);
		}
		function bay(s, b) {
			const mid = (s + b) / 2;
			const wall =
				path(face(s, b, -264, 138, 304), night, 0.96) +
				// Subtle warm candlelight cove wash bathing each scholar alcove.
				path(face(s, b, -222, 112, 303), 'url(#wash)', Math.min(0.24, 0.06 + mid * 0.12));
			const shelves =
				seq(4, (j) => shelf(s, b, 108 - j * 36, 36)) + seq(3, (j) => shelf(s, b, -108 - j * 36, 36));
			// Classical stone parapet & continuous perspective cornice capping the open terrace wall.
			const parapet =
				path(face(s, b, -264, -222, 298), shade) +
				line(span(s, b, -266, 294), warm, b * 1.45, 0.92) +
				line(span(s, b, -258, 296), edge, b * 0.9, 0.78) +
				line(span(s, b, -242, 298), gold, b * 0.6, 0.52) +
				line(span(s, b, -222, 298), warm, b * 1.2, 0.86);
			// Mezzanine walkway & perspective-spaced balustrade grounded cleanly to the wall.
			let balusters = '';
			for (let j = 1; j < 8; j++) {
				const t = 1 / ((1 - j / 8) / s + j / 8 / b);
				balusters += `M${to(t, -86, 268)}L${to(t, -54, 268)}`;
			}
			const railing =
				path(span(s, b, -44, 268) + `L${to(b, -36, 304)}L${to(s, -36, 304)}Z`, night, 0.86) +
				path(face(s, b, -54, -44, 268), shade) +
				line(balusters, edge, mid * 1.15, 0.92) +
				line(span(s, b, -86, 268), warm, b * 1.38, 0.9) +
				line(span(s, b, -80, 268), edge, b * 0.65, 0.78) +
				line(span(s, b, -54, 268), warm, b * 1.25, 0.94) +
				line(span(s, b, -44, 268), edge, b * 0.9, 0.82);
			const base =
				path(face(s, b, 112, 138, 298), shade) +
				line(span(s, b, 112, 298), warm, b * 0.9, 0.86) +
				line(span(s, b, 118, 298), edge, b * 0.65, 0.76) +
				line(span(s, b, 136, 298), edge, b * 0.8, 0.84);
			return group(wall + shelves + parapet + base + railing, `opacity="${Math.min(0.985, 0.24 + mid * 0.82)}"`);
		}
		// Full-height fluted terrace pilasters with grounded mezzanine newels and vertical roof finials.
		const pilasterShape =
			rect(286, -264, 20, 402, 'url(#column)') +
			line('M290 -262V136 M296 -262V136 M302 -262V136', edge, 0.85, 0.68) +
			rect(280, 124, 32, 14, shade) +
			line('M280 124H312 M278 138H314', warm, 1.1, 0.85) +
			rect(282, -56, 28, 13, shade) +
			line('M282 -56H310 M282 -43H310', warm, 1, 0.86) +
			rect(278, -270, 36, 15, shade) +
			line('M276 -270H316 M280 -264H312 M282 -255H310', warm, 1.25, 0.92) +
			path('M289 -270L296 -284L303 -270Z', shade) +
			line('M289 -270L296 -284L303 -270 M296 -270V-314', warm, 1.15, 0.86) +
			ref('star', 296, -304, 0.42, 0.88) +
			line('M268 -86H296 M268 -52H296', warm, 1.2, 0.88) +
			rect(264, -90, 8, 46, 'url(#column)') +
			line('M264 -90V-44 M272 -90V-44 M262 -90H274', edge, 0.9, 0.82) +
			ref('star', 268, -94, 0.34, 0.84);
		const pilasters = depthStops
			.map((s) => place(x0, y0, group(pilasterShape, `opacity="${Math.min(0.96, 0.24 + s * 0.78)}"`), s))
			.join('');
		const walls = depthStops
			.slice(1)
			.map((b, i) => bay(depthStops[i], b))
			.join('');
		return '<g id="terrace">' + both(walls + pilasters) + '</g>';
	}
	function terraceLibrary() {
		if (!document.getElementById('terrace')) {
			seed = 315;
			document.querySelector('#stencils defs').insertAdjacentHTML('beforeend', terraceWall());
		}
		seed = 110;
		// 1. Grand Observatory Celestial Vault: sweeping Milky Way river, ecliptic dome meridians & zenith nebula.
		const celestialGrid =
			// Subtle open-sky celestial sphere arcs framing the zenith above the cloister.
			seq(4, (j) => {
				const r = 340 + j * 145;
				return line(`M${1040 - r} 495 A ${r} ${r * 0.72} 0 0 1 ${1040 + r} 495`, 'url(#ribbon)', 0.72, 0.22 - j * 0.03);
			}) +
			// Sweeping diagonal ecliptic orbit bands arcing across the starry sky.
			line('M220 430 Q1040 40 1860 320', 'url(#ribbon)', 1.1, 0.42) +
			line('M260 470 Q1040 95 1820 355', edge, 0.65, 0.24);
		const starRiver =
			oval(1040, 265, 860, 480, 'url(#radiance)', 0.56) +
			seq(8, (j) => {
				const x = 490 + j * 145;
				const y = 340 - (x - 520) * 0.24 + Math.sin(x * 0.012) * 32;
				return mist(x, y, 130, 82, 0.09);
			}) +
			stipple(540, () => {
				const x = 180 + rand() * 1720;
				const band = rand() < 0.65;
				const y = band
					? 330 - (x - 540) * 0.24 + Math.sin(x * 0.012) * 28 + (rand() - rand()) * 115
					: rand() * 440;
				return [x, Math.max(8, Math.min(490, y))];
			}) +
			seq(10, () => {
				const x = 520 + rand() * 1040;
				const y = 26 + rand() * 270;
				return glint(x, y, 0.24 + rand() * 0.34);
			});
		// 2. Distant Horizon Vista & Triumphal Observatory Portal anchoring the end of the terrace (s = 0.18).
		const horizonVista =
			// Soft distant twilight mountain ridges glimpsed beyond the grand terrace balustrade.
			path(
				'M920 560 L965 512 L1002 526 L1040 486 L1078 524 L1116 508 L1160 560 Z',
				dark,
				0.52,
			) +
			line('M920 560 L965 512 L1002 526 L1040 486 L1078 524 L1116 508 L1160 560', 'url(#ribbon)', 0.7, 0.38) +
			// Distant glowing sanctuary balustrade & triple-arch celestial gate closing the corridor gracefully.
			place(
				1040,
				535,
				path('M-54 25 V-48 Q-54 -84 0 -106 Q54 -84 54 -48 V25 Z', 'url(#radiance)', 0.62) +
					line('M-54 25 V-48 Q-54 -84 0 -106 Q54 -84 54 -48 V25', warm, 1.3, 0.82) +
					line('M-46 25 V-44 Q-46 -74 0 -94 Q46 -74 46 -44 V25', edge, 0.85, 0.64) +
					// Flanking slender arcade arches inside the terrace screen.
					both(
						line('M22 25 V-36 Q22 -52 38 -58 Q54 -52 54 -36 V25', edge, 0.8, 0.56) +
							line('M54 -48 H78 M54 25 H82', warm, 0.9, 0.65),
						0,
					) +
					// Low marble terrace overlook rail across the vanishing horizon.
					line('M-56 12 H56 M-56 24 H56', warm, 1.1, 0.78) +
					mist(0, -24, 118, 128, 0.42),
			);
		// 3. Gossamer Open-Air Astronomical Rib Arches spanning cleanly between matching pilaster capitals (100% sky open!).
		const skyRibs = [0.33, 0.45, 0.61, 0.84, 1.15]
			.map((s, idx) => {
				const rx = 296 * s;
				const yCap = 535 - 268 * s;
				const ry = 165 * s;
				const apexY = yCap - ry;
				const alpha = Math.min(0.68, 0.28 + idx * 0.09);
				return (
					line(`M${(1040 - rx).toFixed(1)} ${yCap.toFixed(1)} A ${rx.toFixed(1)} ${ry.toFixed(1)} 0 0 1 ${(1040 + rx).toFixed(1)} ${yCap.toFixed(1)}`, warm, 0.95 + idx * 0.14, alpha) +
					line(`M${(1040 - rx).toFixed(1)} ${(yCap - 7 * s).toFixed(1)} A ${rx.toFixed(1)} ${(ry + 7 * s).toFixed(1)} 0 0 1 ${(1040 + rx).toFixed(1)} ${(yCap - 7 * s).toFixed(1)}`, edge, 0.65, alpha * 0.62) +
					`<path d="M${(1040 - rx * 0.96).toFixed(1)} ${(yCap - 3 * s).toFixed(1)} A ${(rx * 0.96).toFixed(1)} ${(ry * 0.96).toFixed(1)} 0 0 1 ${(1040 + rx * 0.96).toFixed(1)} ${(yCap - 3 * s).toFixed(1)}" fill="none" stroke="${gold}" stroke-width="${(3.2 * s).toFixed(2)}" stroke-dasharray="1.1 ${(9 * s).toFixed(1)}" opacity="${(alpha * 0.55).toFixed(2)}"/>` +
					ref('star', 1040, apexY, 0.34 + idx * 0.08, alpha * 0.95)
				);
			})
			.join('');
		// 4. Soaring Celestial Astrolabe & Rose-Window Oculus suspended in the open starlit zenith.
		const oculus = place(
			1040,
			268,
			mist(0, 0, 235, 225, 0.28) +
				ring(0, 0, 178, 36, -18, 0.44) +
				ring(0, 0, 178, 36, 18, 0.36) +
				turn(ref('rose-window', 0, 0, 0.56, 0.9), -128) +
				starWheel(114, 145) +
				glint(0, 0, 1.08),
		);
		// 5. Mirror-Polished Celestial Marble Promenade Floor with inlaid brass aisle & lamp reflection pools.
		const floor =
			path('M-300 1150L986 560H1094L2380 1150Z', 'url(#ground)', 0.95) +
			// Warm golden starlight carpet streaming forward from the triumphal gate toward Telysta.
			path('M680 1090L1002 560H1078L1400 1090Z', 'url(#wash)', 0.36) +
			both(
				[0.44, 0.96, 1.32, 1.78, 2.18]
					.map((f) => line(`M${1040 + 24 * f} 560L${1040 + 548 * f} 1085`, edge, 0.95, 0.42))
					.join(''),
			) +
			depthStops.map((s) => line(`M${1040 - 296 * s} ${535 + 138 * s}h${592 * s}`, silver, 0.85, 0.34)).join('') +
			seq(20, (j) => {
				const d = 32 + j * j * 0.62;
				return both(line(`M${1040 + d * 1.296} ${535 + d}h${d * 0.046}`, warm, d * 0.005, 0.72));
			}) +
			// Soft golden marble reflections beneath the terrace lamps.
			both(
				[0.84, 1.15, 1.6]
					.map((s) => mist(1040 + s * 255, 535 + s * 145, 72 * s, 20 * s, 0.2))
					.join(''),
			);
		// 6. Poetic Luminous Reading Ribbons rising gracefully from Telysta's open book into the starry vault.
		const scrollStreams = seq(5, (j) =>
			line(
				`M${895 - j * 14} ${522 + j * 9} C${795 - j * 18} ${415 + j * 14} ${945 + j * 24} ${350 - j * 11} ${1040 + j * 8} ${268 + j * 6} S${1325 + j * 22} ${365 - j * 14} ${1490 + j * 18} ${255 + j * 12}`,
				'url(#ribbon)',
				j === 0 ? 1.35 : 0.72,
				0.52 - j * 0.075,
			),
		);
		// 7. Grounded wrought-gold terrace lanterns mounted directly atop foreground mezzanine newel posts.
		const lamps = both(
			[0.84, 1.15, 1.6]
				.map((s) =>
					place(
						1040 + s * 268,
						535 - s * 90,
						line('M0 0V-52 M-5 -42H5 M0 -68L9 -52L0 -36L-9 -52Z', warm, 1.35, 0.92) +
							glint(0, -52, 0.9) +
							mist(0, -52, 58, 64, 0.44),
						s * 0.84,
					),
				)
				.join(''),
		);
		return [
			starRiver + celestialGrid + horizonVista + ref('terrace') + skyRibs + floor + oculus + scrollStreams,
			lamps + portalRing(),
			seq(6, (n) => {
				const x = [862, 1188, 792, 1304, 926, 1118][n],
					y = [445, 372, 354, 495, 582, 468][n];
				const leaf =
					path('M-32-20Q0-11 35-21Q17 0 32 20Q0 26-25 17Q-17-6-32-20Z', 'url(#wash)') +
					line('M-32-20Q0-11 35-21Q17 0 32 20Q0 26-25 17Q-17-6-32-20Z', warm, 1.33, 0.86) +
					seq(4, (k) => line(`M-17 ${-9 + k * 6}q19 5 ${k === 3 ? 21 : 36} 0`, gold, 0.85, 0.84));
				return place(
					x,
					y,
					motion('float-page', leaf, -n * 1.45),
					[0.52, 0.36, 0.45, 0.54, 0.31, 0.38][n],
					[27, -27, -19, 38, 17, -14][n],
				);
			}),
		];
	}
	function milkyWay() {
		// Concentrate the brightest stars in a broken, rising river across the valley.
		let clusters = [[], [], [], []];
		for (let j = 0; j < 3250; j++) {
			const x = rand() * 1460 + 210;
			const width = 69 + 48 * Math.sin(0.016 * x);
			const y =
				j < 900 ? rand() * 543 : 365 - (x - 650) * 0.32 + Math.sin(x * 0.015) * 17 + (rand() - rand()) * width * 1.33;
			if (y < 0 || y > 525) continue;
			const bin = Math.floor(rand() ** 3.8 * 4);
			clusters[bin].push('M' + x.toFixed(1) + ' ' + y.toFixed(1) + 'h.12');
		}
		const field = clusters
			.map((parts, i) =>
				line(parts.join(''), i === 3 ? gold : 'var(--dust)', [0.83, 1.18, 1.79, 2.22][i], [0.49, 0.68, 0.79, 0.92][i]),
			)
			.join('');
		const glow = seq(16, (j) => {
			const x = 413 + j * 64;
			return mist(x, 365 - (x - 650) * 0.32 + Math.sin(x * 0.015) * 27, 102, 88 + 49 * Math.sin(0.016 * x), 0.058);
		});
		const accents = seq(24, () => {
			const x = rand() * 904 + 562;
			return glint(x, 365 - (x - 650) * 0.32 + (rand() - rand()) * 155, 0.2 + rand() ** 2 * 0.47);
		});
		return field + glow + accents;
	}

	function libraryOfForms() {
		seed = 315;
		const rosette =
			outline(0, 0, 44, 0.9) +
			outline(0, 0, 39, 0.8) +
			line(
				seq(8, (k) => {
					const pt = (r, t) =>
						[Math.cos(t + (k * Math.PI) / 4) * r, Math.sin(t + (k * Math.PI) / 4) * r]
							.map((v) => v.toFixed(2))
							.join(' ');
					return 'M' + pt(7, 0) + 'Q' + pt(25, 0.51) + ' ' + pt(36, 0) + 'Q' + pt(25, -0.51) + ' ' + pt(7, 0);
				}),
				warm,
				1.3,
				0.78,
			);
		return `<g id="small-rosette">${rosette}</g><g id="palace">${vault()}</g><g id="mist-dots">${dust()}</g><g id="mirror-rings">${circles()}</g><g id="rose-window">${tracer(175, 16) + tracer(92, 12) + tracer(49, 8)}</g><clipPath id="distant"><rect x="-310" y="-310" width="620" height="310"/></clipPath><clipPath id="passing"><rect x="-310" y="0" width="620" height="310"/></clipPath>`;
	}

	function orrery() {
		// Full-width receding celestial observatory floor with inlaid brass rings grounding the lantern-bearer.
		const terrace =
			rect(-240, 646, 2560, 480, 'url(#ground)', 0.72) +
			line('M160 646H1920', 'url(#ribbon)', 0.85, 0.34) +
			both(
				[0.52, 1.08, 1.68, 2.34]
					.map((f) => line(`M${1040 + 68 * f} 646L${1040 + 540 * f} 1070`, edge, 0.72, 0.24))
					.join(''),
			) +
			ring(1040, 665, 290, 48, 0, 0.34) +
			ring(1040, 665, 316, 52, 0, 0.22) +
			ring(1040, 665, 430, 71, 0, 0.16) +
			place(1040, 665, ticks(304, 72, 6, 0.28), '1 .165') +
			mist(1040, 665, 380, 58, 0.22);
		const dial =
			seq(5, (j) => outline(0, 0, 239 + j * 8, 0.8)) +
			ticks(272, 144, 12, 0.69) +
			seq(12, (j) => place(0, 0, ref('small-rosette', 0, -272, 0.68) + ref('star', 0, -272, 0.52), 1, j * 30));
		const back =
			terrace +
			place(
				1040,
				406,
				motion('orbit', dial) +
					ref('rose-window', 0, 0, 1.3, 0.52) +
					motion('orbit-reverse', ref('rose-window', 0, 0, 0.7)) +
					ring(0, 0, 340, 64, 42, 0.74) +
					ring(0, 0, 341, 78, -43, 0.98),
			);
		const front = both(place(1417, 0, filigree(472)) + place(1446, 0, filigree(389))) + glint(1273, 193, 1.54);
		return [back, front, ''];
	}
	// Rotation lives inside a stationary projection: the projected ellipse never tilts.
	function turn(art, seconds, phase = 0) {
		return group(
			art,
			`class="act wheel" style="--period:${Math.abs(seconds)}s;animation-delay:${-phase}s;animation-direction:${seconds < 0 ? 'reverse' : 'normal'}"`,
		);
	}
	function ticks(r, n, major, alpha = 0.65) {
		const mark = (j, d) => {
			const t = (j * Math.PI * 2) / n;
			return [(Math.sin(t) * d).toFixed(2), (-Math.cos(t) * d).toFixed(2)].join(' ');
		};
		const ticks = ['', ''];
		for (let j = 0; j < n; j++)
			ticks[+(j % major === 0)] += 'M' + mark(j, r) + 'L' + mark(j, r * (j % major === 0 ? 0.931 : 0.981));
		return line(ticks[0], warm, 0.78, alpha) + line(ticks[1], warm, 1.5, alpha);
	}
	function chain(r, steps) {
		return seq(steps, (j) =>
			place(0, 0, ref('star', 0, -r, j % 3 ? 0.41 : 0.78, 0.78) + point(0, -r + 12, 1.2, 0.95), 1, (360 * j) / steps),
		);
	}
	function starWheel(r, speed) {
		return outline(0, 0, r, 0.5) + outline(0, 0, r - 7, 0.5) + turn(ticks(r, 108, 9) + chain(r - 4, 12), speed);
	}
	function fineDust(x, y, d, a, n) {
		return stipple(n, () => {
			const theta = rand() * Math.PI * 2,
				r = d + (rand() - rand()) * a;
			return [x + Math.cos(theta) * r, y + Math.sin(theta) * r];
		});
	}
	function horizon(waterY) {
		// Broken contour lines and pinpoints reflect the brightest part of the sky.
		const reflection = rect(40, waterY, 2000, 700, night, 0.51) + mist(1040, waterY + 3, 780, 64, 0.15);
		return (
			reflection +
			seq(156, (j) => {
				const depth = rand() ** 2,
					y = waterY + depth * 355;
				const x = 1040 + (rand() - rand()) * (230 + depth * 566);
				return rect(
					x,
					y,
					3 + rand() ** 3 * (35 + depth * 129),
					rand() * 0.84 + 0.32,
					j % 4 ? warm : gold,
					rand() * 0.32 + 0.05,
				);
			}) +
			seq(13, () => {
				const d = rand() ** 2;
				return line(`M${713 - d * 233} ${waterY + 329 * d}h${371 + d * 498}`, 'url(#ribbon)', 0.65, 0.23);
			})
		);
	}
	function hill(base, height, seed, alpha) {
		const pts = Array.from({ length: 142 }, (_, i) => {
			const t = i * 14 - 50;
			const d = Math.abs(t - 1040) / 640;
			return [
				t,
				base -
					height *
						(Math.sin(t * 0.009 + seed) * 0.35 +
							Math.sin(t * 0.015 + seed * 2) * 0.15 +
							Math.sin(t * 0.041) * 0.052 +
							rand() * 0.04 +
							0.51) *
						Math.min(1, d + 0.32),
			];
		});
		const shape = 'M' + pts.map((p) => p.join(' ')).join('L');
		return path(shape + 'V1260H-50Z', dark, alpha) + line(shape, 'url(#ribbon)', 0.89, alpha * 0.52);
	}
	function nightSea(lake) {
		const waters = lake ? horizon(605) : '';
		const hills = lake ? hill(549, 206, 6, 0.58) + hill(572, 187, 21, 0.66) + hill(598, 186, 13, 0.95) : '';
		const stars = stipple(1660, () => {
			const x = rand() * 1640 + 186;
			return [x, 611 - x * 0.31 + Math.sin(x / 190) * 81 + (rand() - rand()) * 200];
		});
		return oval(1040, 502, 904, 749, 'url(#radiance)', 0.69) + stars + (lake ? milkyWay() : '') + hills + waters;
	}
	// Telysta's birthday, 11 October. The scales sit behind the planet's limb.
	function libra() {
		// Stylised outline after the IAU OAE Libra chart. The two pans trail below the balance.
		const stars = [
			[-12, -86, 0.65],
			[-91, -30, 0.44],
			[-87, 49, 0.28],
			[-102, 79, 0.33],
			[79, -11, 0.7],
			[90, 21, 0.31],
			[41, 84, 0.5],
		];
		const join = (...indices) =>
			line('M' + indices.map((i) => stars[i].slice(0, 2).join(' ')).join('L'), warm, 1, 0.68);
		const map =
			join(3, 2, 1, 0, 4, 6) +
			join(1, 4) +
			join(4, 5) +
			stars.map(([x, y, r]) => mist(x, y, 28, 28, 0.22) + glint(x, y, r) + oval(x, y, 1.4, 1.4, gold)).join('');
		return group(map, 'class="libra"');
	}
	// Orbits use a stationary ellipse and a circular satellite. No skew or
	// projection transform is inherited by the satellite itself.
	function satellite(rx, ry, angle, r, period, phase, alpha) {
		const d =
			'M-' + rx + ' 0a' + rx + ' ' + ry + ' 0 1 0 ' + 2 * rx + ' 0a' + rx + ' ' + ry + ' 0 1 0 -' + 2 * rx + ' 0';
		const orb =
			mist(0, 0, r * 2.5, r * 2.5, 0.24) +
			oval(0, 0, r, r, 'url(#satellite)') +
			outline(0, 0, r, 0.7) +
			line('M-' + r + ' 0a' + r + ' ' + r + ' 0 0 1 ' + r + ' -' + r, gold, 1.2, 0.88);
		return place(
			0,
			0,
			line(d, 'url(#ribbon)', 1.12, alpha) +
				group(
					orb,
					`class="moon" style="offset-path:path('${d}');--cycle:${period}s;--phase:${phase}%;animation-delay:-${(phase * period) / 100}s"`,
				),
			1,
			angle,
		);
	}
	function moonlight() {
		const limb = seq(6, (j) => {
			const rx = 149 - j * 6;
			return line(`M0 -150 A ${rx} 150 0 0 0 0 150`, j === 0 ? gold : warm, j ? 0.79 : 1.82, 0.92 - j * 0.117);
		});
		const clock = turn(ticks(168, 120, 10, 0.75) + fineDust(0, 0, 172, 10, 90), 116, 15);
		const sphere =
			oval(0, 0, 150, 150, 'url(#terminator)') +
			outline(0, 0, 150, 0.74) +
			limb +
			outline(0, 0, 168, 0.5) +
			outline(0, 0, 174, 0.34) +
			clock +
			turn(glint(0, -172, 0.69) + glint(0, 172, 0.38), -82, 9) +
			glint(-96, 115, 1.02);
		const planet = place(
			1040,
			280,
			mist(-94, 17, 162, 195, 0.12) +
				sphere +
				libra() +
				ring(0, 0, 271, 52, -24, 0.23) +
				ring(0, 0, 278, 54, -24, 0.55) +
				satellite(285, 55, -24, 12.5, 58, 7, 0.88) +
				satellite(239, 98, 28, 7.6, 44, 55, 0.74) +
				satellite(201, 82, -62, 4.4, 38, 16, 0.55) +
				satellite(332, 68, -24, 5.5, 91, 62, 0.28) +
				satellite(239, 98, 28, 3.3, 44, 84, 0.12),
		);
		const waterGlow =
			mist(1040, 698, 220, 48, 0.17) +
			seq(14, (k) => {
				const spread = 128 - k * 7;
				return line(`M${1040 - spread} ${680 + k * 9.5}h${spread * 2}`, 'url(#ribbon)', 0.78, 0.25 - k * 0.014);
			});
		return [planet + waterGlow, '', ''];
	}
	function velvet() {
		const silk = 'M-90 -30H651Q583 233 439 454Q463 550 376 1120H-120Z';
		const folds = seq(12, (k) => {
			const x = 641 - k * 26;
			const fold = `M${x}-43Q${548 - k * 18} 274 ${432 - k * 4} 456Q${471 - k * 13} 627 ${315 - k * 25} 963`;
			return line(fold, night, 21, 0.46) + line(fold, glass, 8, 0.31) + line(fold, edge, 1, 0.32);
		});
		const cord = seq(4, (k) => line(`M278 ${366 + k * 5}Q342 ${454 + k * 6} 448 ${436 + k * 7}`, warm, 1.8, 0.78));
		return both(
			path(silk, shade) +
				path(silk, 'url(#wash)', 0.36) +
				folds +
				line(silk, edge, 3, 0.92) +
				line('M633 -40Q566 230 431 429M425 481Q427 799 379 913', warm, 1.1) +
				cord +
				place(437, 452, filigree(134)) +
				place(437, 452, tracer(34, 9) + glint(0, 0, 1)),
		);
	}
	// One continuous painted drop. Both banks meet in the same light behind Telysta.
	function landscape() {
		const ridge = (at, amp, phase) => {
			const pts = seq(301, (j) => {
				const x = j * 8 - 150;
				const distance = Math.min(1, Math.abs(x - 1040) / 422);
				const h =
					amp * (0.65 + 0.27 * Math.sin(x * 0.014 + phase) + 0.13 * Math.cos(x * 0.045 + phase) + rand() * 0.058);
				const y = at - h * (0.11 + distance * 0.89);
				return (j ? 'L' : 'M') + x + ' ' + y.toFixed(1);
			});
			return pts + 'V577H-150Z';
		};
		const ranges = seq(5, (j) => {
			const d = ridge(483 + 21 * j, 219 - j * 26, 12 + j * 9);
			return path(d, j < 2 ? dark : shade, 0.43 + j * 0.104) + line(d, 'url(#ribbon)', 0.83, 0.6);
		});
		const trees = seq(87, (j) => {
			const x = 367 + j * 6.1;
			const height = (0.35 + rand() ** 2 * 0.95) * Math.min(1, (945 - x) / 290);
			const pine =
				'M0 -157L-5 -122L-2 -126L-11 -91L-6 -95L-16 -65L-9 -68L-22 -31L-13 -38L-27 0H27L12-34L21-30L10-65L16-61L7-95L12-91L2-125L5-121Z';
			return place(
				x,
				572,
				path(pine, night, 0.93) + line('M2-127L10-96L7-98L14-67L9-69L20-32', edge, 0.82, 0.58),
				height,
			);
		});
		const towers = seq(39, (j) => {
			const x = 1158 + j * 14;
			const h = (22 + rand() ** 2 * 93 + 116 * Math.exp(-(((x - 1397) / 41) ** 2))) * (j < 5 ? 0.48 : 1);
			const w = 7 + rand() * 7;
			const spire = j % 4 === 1 || j % 5 === 0;
			const spike = spire ? Math.round(h * 0.39) : 14;
			const roof = `M${-w - 2} 0L-4 ${-spike * 0.56}L0 ${-spike}L4 ${-spike * 0.56}L${w + 2} 0Z`;
			return place(
				x,
				575 - h,
				rect(-w, 0, w * 2, h, night) +
					path(roof, night) +
					line(`M${-w} ${h}V0L0 ${-spike}v-11`, edge, 0.95, 0.76) +
					(spire
						? line(`M${-w - 2} 0H${w + 2} M${-w} 4H${w}`, edge, 1.12, 0.77) + ref('star', 0, -spike - 10, 0.34)
						: '') +
					seq(Math.floor(h / 12), (k) =>
						seq(2, (n) =>
							rand() > 0.66 ? rect(-w + 4 + 6 * n, 9 + k * 11, 2, 4 + rand() * 4, warm, 0.4 + rand() * 0.53) : '',
						),
					),
			);
		});
		const sunset = oval(1040, 500, 819, 390, 'url(#radiance)', 0.56) + mist(1076, 515, 572, 241, 0.27);
		const mistBank = oval(1040, 525, 715, 111, 'url(#aura)', 0.33);
		const scenery = ranges + trees + towers + mistBank;
		const reflection = group(ref('city-silhouette'), 'transform="translate(0 962) scale(1 -.67)" opacity=".32"');
		const rippleTracks = ['', '', ''];
		for (let i = 0; i < 160; i++) {
			const x = 453 + rand() * 1174;
			const y = 577 + rand() ** 2 * 140;
			const w = rand() ** 2 * 47 + 2;
			rippleTracks[Math.floor(rand() * 3)] += `M${x.toFixed(1)} ${y.toFixed(1)}h${w.toFixed(1)}`;
		}
		const ripples = rippleTracks
			.map((d, k) => line(d, warm, 0.65 + k * 0.28, 0.14 + k * 0.11))
			.join('');
		return (
			sunset +
			group(scenery, 'id="city-silhouette"') +
			rect(40, 575, 2000, 525, night, 0.57) +
			reflection +
			mist(1040, 575, 580, 42, 0.16) +
			ripples +
			line('M310 575H1810', 'url(#ribbon)', 1.21, 0.7)
		);
	}
	function salon() {
		const luminance = landscape();
		// The rose is made of light. The sky remains visible between the petals.
		const petals = seq(19, (j) => {
			const x = 675 + rand() * 725,
				y = 232 + rand() * 414;
			return place(
				x,
				y,
				motion(
					'float-page',
					path('M0 0Q-17-8-9-17Q-6-23 1-18Q13-22 0 0', 'url(#petal-ink)', 0.94) +
						line('M-10-13Q-6-22 4-18', warm, 1.06),
					-1.38 * j,
				),
				0.35 + rand() * 0.74,
				rand() * 310,
			);
		});
		const lace = both(
			seq(3, (j) =>
				line(`M397 ${46 + j * 12}Q679 ${389 + j * 19} 1040 ${90 + j * 14}`, warm, j === 1 ? 1.45 : 0.86, 0.77),
			) +
				seq(44, (j) => {
					const t = j / 44;
					return point(397 + 564 * t + 79 * t * t, 58 + 700 * t - 654 * t * t, j % 4 ? 1.44 : 3, 0.89);
				}) +
				[
					[578, 425],
					[631, 341],
					[761, 315],
					[834, 273],
				]
					.map(([x, y]) => place(x, -105, filigree(y + 105)))
					.join(''),
		);
		const flower = seq(10, (j) =>
			place(
				0,
				0,
				line(
					'M0-15C90-46 105-136 27-157Q-20-167-15-117Q-10-86 12-107 M0-21Q55-69 31-106Q16-132 11-108M-35-149Q-7-170 0-199Q9-176 34-149',
					warm,
					1.17,
					0.95,
				) +
					path('M0-20Q76-55 43-108Q7-150 8-88Q35-62 0-20', glass, 0.29) +
					line('M0-35Q54-61 33-92Q-6-131 10-59 M0-182L0-158', edge, 0.97, 0.91) +
					ref('star', 0, -181, 0.56, 0.92),
				1,
				j * 36,
			),
		);
		const blossom = place(
			1040,
			280,
			turn(flower, 194) +
				turn(tracer(112, 10) + tracer(53, 6), -135) +
				turn(fineDust(0, 0, 166, 33, 245), 123) +
				glint(0, 0, 1.33),
			0.86,
		);
		const ribbon = seq(11, (j) => {
			const d = `M380 ${412 + j * 4} C702 ${187 + j * 7} 802 ${680 - j * 19} 1154 448 S1519 ${201 + j * 5} 1785 ${358 + j * 3}`;
			return line(d, 'url(#ribbon)', j === 0 ? 1.6 : 0.79, j === 0 ? 0.75 : 0.47 - j * 0.032);
		});
		return [group(luminance, 'class="mountain-city"') + lace + ribbon, blossom + petals, velvet()];
	}
	function passage() {
		// Split the flight into three distances. Pin feathers catch the light
		// above the lower wing, with a softer downstroke below.
		const bird =
			path(
				'M-30 -13 Q-16 -14 -3 -2 Q0 -1 4 -5 Q17 -25 35 -23 Q22 -19 16 -8 L24 -12 Q17 -4 7 0 L1 4 L-7 3 L-14 6 L-11 1 Q-18 0 -25 -7 L-16 -4 Z',
				warm,
				0.91,
			) + line('M-28 -13 Q-13 -12 -3 0 M4 -4 Q21 -25 35 -23', gold, 0.92, 0.9);
		const flock = [
			[442, 280, 18, 0.29],
			[541, 347, 11, 0.46],
			[684, 364, -4, 0.61],
			[765, 390, 17, 0.29],
			[866, 365, -7, 0.56],
			[959, 405, 21, 0.22],
			[1138, 327, -18, 0.24],
			[1235, 291, -13, 0.46],
			[1316, 316, 12, 0.22],
			[1392, 259, 12, 0.69],
			[1468, 285, -9, 0.28],
			[1550, 213, -6, 0.41],
			[1605, 152, -15, 0.24],
		];
		const birds = flock.map(([x, y, angle, s], j) => place(x, y, motion('soar', bird, -j * 1.57), s, angle)).join('');
		const trail = seq(10, (j) =>
			line(
				`M-285 ${239 + j * 7} C243 ${-78 + j * 22} 587 ${540 - j * 5} 886 ${376 + j * 3} S1477 ${239 + j * 38} 2094 538`,
				'url(#ribbon)',
				j === 0 ? 1.6 : 0.92,
				0.62 - j * 0.04,
			),
		);
		const arcs = seq(4, (j) =>
			line(
				`M209 261Q572 ${137 + 20 * j} 905 406C1149 ${560 - 8 * j} 1349 ${179 + 38 * j} 1900 87`,
				'url(#ribbon)',
				0.91,
				0.45 - j * 0.068,
			),
		);
		const wake = seq(4, (k) => {
			let sparks = '';
			for (let n = 0; n < 153; n++) {
				const x = 372 + rand() * 1320;
				const y = 330 - 65 * Math.sin((x - 1000) / 207) + (rand() - rand()) * 46;
				sparks += 'M' + x.toFixed(1) + ' ' + y.toFixed(1) + 'h.1';
			}
			return motion('murmur', line(sparks, k === 3 ? gold : warm, 0.8 + k * 0.37, 0.74), -k * 3.6);
		});
		const pennons = seq(5, (j) =>
			place(
				[503, 622, 933, 1290, 1524][j],
				[226, 322, 383, 359, 218][j],
				motion(
					'feather',
					path('M0 0 Q-17 -24 0 -65 Q18 -42 12 -29 L7 -24 L11 -25 Q9 -5 0 0', 'url(#petal-ink)', 0.65) +
						line(
							'M0 10Q4 -28 0 -65 M0 0Q-17 -24 0 -65Q18 -42 12 -29 L7 -24 L11 -25Q9 -5 0 0 M2 -18l8 -11M-5 -38l7 11',
							warm,
							1,
						),
					-j * 2.1,
				),
				0.38 + 0.05 * j,
				-46 + j * 21,
			),
		);
		// Distant nocturnal mountain & sea horizon anchoring the cliffside release of the birds.
		const overlook =
			hill(738, 118, 17, 0.46) +
			hill(766, 92, 5, 0.68) +
			mist(1040, 695, 520, 88, 0.14) +
			line('M180 738H1900', 'url(#ribbon)', 0.75, 0.22);
		return [overlook + group(trail + arcs + wake, 'class="flight-path"'), birds, pennons];
	}
	function procession() {
		// Successive pointed ribs softly kindle towards the viewer; no vertical center bar.
		const arches = [0.24, 0.3, 0.38, 0.49, 0.64, 0.81, 1.04, 1.4]
			.map((s, j) =>
				group(
					motion(
						'kindle',
						line('M-297 -115Q-297 -317 0 -449Q297 -317 297 -115', gold, 1.85, 0.72) +
							both(glint(302, -117, 1.15), 0),
						-8.5 + j * 0.58,
					),
					`transform="${plane(s)}"`,
				),
			)
			.join('');
		const threads = both(
			seq(3, (j) =>
				line(`M1040 525Q${1220 + j * 82} ${265 + j * 50} 1825 ${395 - j * 55}`, 'url(#ribbon)', 1.13, 0.48 - j * 0.09),
			),
		);
		// Soft vanishing-point sanctuary rose glow deepening the pointed nave without harsh beams.
		const sanctuary = place(1040, 502, mist(0, 0, 155, 140, 0.28) + ref('rose-window', 0, 0, 0.24, 0.44));
		return [sanctuary + arches, threads, ''];
	}
	// Project one circular orbit twice and clip it at the equator. The back half
	// passes behind the character, and the front half passes over the hem.
	function sweep(near, i) {
		const period = [29, -43, 36, -48, 52, 39][i];
		const tail = seq(5, (k) =>
			line(
				seq(10, (l) => {
					const angle = -0.008 * (k * 10 + l) * Math.sign(period);
					return 'M' + (241 * Math.cos(angle)).toFixed(1) + ' ' + (241 * Math.sin(angle)).toFixed(1) + 'h.1';
				}),
				'var(--dust)',
				2.3 - k * 0.48,
				0.87 - k * 0.16,
			),
		);
		const dots = seq(3, (j) => place(0, 0, glint(241, 0, j === 0 ? 0.91 : 0.51) + tail, 1, 120 * j));
		return place(
			1040,
			551,
			group(turn(dots, period, 6), `clip-path="url(#${near ? 'passing' : 'distant'})"`),
			'1 .256',
			-21,
		);
	}
	function portalRing() {
		return group(
			`<ellipse class="portal-pool" cx="1040" cy="665" rx="198" ry="32" fill="url(#aura)" opacity="0"/>` +
				`<ellipse class="portal-glow" cx="1040" cy="665" rx="162" ry="24.5" fill="none" stroke="var(--star)" stroke-width="2.2" opacity="0"/>` +
				`<ellipse class="portal-glow-outer" cx="1040" cy="665" rx="196" ry="30.5" fill="none" stroke="var(--glow-veil)" stroke-width="3.2" opacity="0"/>` +
				ring(1040, 665, 162, 24.5, 0, 0.56) +
				place(1040, 665, turn(chain(190, 12) + ticks(205, 108, 9, 0.44), -63), '1 .159'),
			'class="portal-ring"',
		);
	}
	function chamber(i) {
		if (i === 3) return terraceLibrary();
		const hall = i === 0 ? ref('palace') : i === 2 ? ref('palace', 0, 0, 1, 0.17) : nightSea(i === 1);
		const details = { 0: procession, 1: moonlight, 2: salon, 4: orrery, 5: passage };
		const [back, front, rays] = details[i]();
		const aura = mist(1040, 532, 303, 277, i === 0 ? 0.24 : 0.085);
		return [hall + back + aura, front + portalRing(), rays];
	}
	const pins = [
		[453, 56],
		[105, 202],
		[449, 30],
		[133, 81],
		[422, 167],
		[118, 59],
	];
	function paint(i) {
		seed = 107 + i;
		const [far, front, wisps] = chamber(i);
		const size = [24.4, 23.4, 24.7, 24.6, 24.7, 25.3][i];
		const [x, y] = pins[i];
		const glow = `<span class="${i === 0 ? 'palm' : 'glint'}" style="left:${(x / 5.12).toFixed(2)}%;top:${(y / 5.12).toFixed(2)}%"></span>`;
		const shot = `<div class="figure"></div>`;
		const actor = `<a class="cast p${i}" style="--size:${size}%;--col:${(i % 3) * 50}%;--row:${i < 3 ? 0 : 100}%"><div class="person">${shot}${glow}${i === 5 ? '<div class="figure bird"></div>' : ''}</div></a>`;
		const bg =
			rect(-1350, -300, 4520, 1740, 'var(--sky-edge)') +
			oval(1040, 531, 960, 696, 'url(#radiance)', 0.68) +
			far +
			ref('mist-dots') +
			ref('mirror-rings');
		const drift = seq(3, (n) =>
			motion(
				'dust',
				stipple(56, () => [560 + rand() * 960, 143 + rand() * 568]),
				-3 * n,
			),
		);
		return (
			glaze(bg, 'far') +
			glaze(front + (i === 2 ? '' : wisps) + sweep(false, i), 'props') +
			actor +
			glaze(fire() + drift + sweep(true, i), 'sparkles') +
			glaze(i === 2 ? wisps : i === 0 ? both(place(1633, 0, filigree(504))) : '', 'close')
		);
	}
	return { paint, libraryOfForms };
})();
