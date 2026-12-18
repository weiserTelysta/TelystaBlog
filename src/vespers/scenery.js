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
				// Trace the exact closed Gothic vault ring between consecutive pointed arches
				// so vault shading wraps organically over the ceiling with zero straight cut edges or vertical gaps.
				const vaultRing =
					`M${-300 * a} ${138 * a}V${-120 * a}Q${-300 * a} ${-317 * a} 0 ${-452 * a}Q${300 * a} ${-317 * a} ${300 * a} ${-120 * a}V${138 * a}` +
					`L${300 * s} ${138 * s}V${-120 * s}Q${300 * s} ${-317 * s} 0 ${-452 * s}Q${-300 * s} ${-317 * s} ${-300 * s} ${-120 * s}V${138 * s}Z`;
				const shadeAlpha = (0.14 + (i / (hall.length - 1)) * 0.62).toFixed(2);
				const lancet = `<g transform="translate(${300 * s} 0) scale(${3 * (a - s)} ${s}) skewY(-11)">
<path d="M12 115V-180Q12 -245 50 -298 Q88 -245 88 -180V148Z" fill="var(--glass)" stroke="var(--glass-trim)"/>
<path d="M17 107V-176Q17 -245 50 -275Q83 -245 83 -176V136Z M50 -248L75 -90L50 91L25 -90Z" stroke="var(--tracery)" fill="var(--glass-dark)"/>
<path d="M50 -220L70 -89L50 17L30 -89Z" fill="var(--glass-facet)" stroke="var(--facet-edge)"/>
<path d="M50 -185L56 -89L50 -18L44 -89Z" fill="var(--light)" />
<use href="#star" x="50" y="66"/>
</g>`;
				return `<g opacity="${Math.min(0.94, s * 1.3)}"><g transform="translate(1040 535)"><path d="${vaultRing}" fill="var(--wall)" opacity="${shadeAlpha}"/>${lancet}<g transform="scale(-1 1)">${lancet}</g></g>
<use href="#arch" transform="${plane(s)}"/></g>`;
			})
			.join('');
		// Soft warm apse glow nestled cleanly inside the innermost pointed sanctuary arch (s = 0.19).
		const apseLight = `<g transform="translate(1040 535)"><path d="M-57 26V-23Q-57 -60 0 -86Q57 -60 57 -23V26Z" fill="url(#radiance)" opacity=".52"/></g>`;
		return `<g id="hall">${apseLight}${architecture}</g>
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
			ring(1040, 665, 157, 23, 0, 0.4) +
			ring(1040, 665, 169, 27, 0, 0.18) +
			ring(1040, 665, 206, 33, 0, 0.25) +
			ring(1040, 665, 213, 34, 0, 0.17) +
			sequence(72, (i) =>
				point(
					1040 + 191 * Math.cos((i * Math.PI) / 36),
					665 + 30 * Math.sin((i * Math.PI) / 36),
					i % 6 === 0 ? 1.4 : 0.6,
					0.55,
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
	// The reading room is drawn about x = 0. The back wall curves towards the
	// viewer on both sides, above and below the same eye line.
	const wallScale = (x) => 0.8 + (x / 646) ** 2;
	const wallY = (x, y) => Math.round(434 + (y - 475) * wallScale(x));
	const cornice = (y) => `M-1300 ${wallY(1300, y)}Q0 ${2 * wallY(0, y) - wallY(1300, y)} 1300 ${wallY(1300, y)}`;
	const brass = 'var(--moulding)';
	const stone = 'var(--pier-inset)';
	const reflect = (art) => both(art, 0);

	// Group the gilt bindings by colour so each shelf is only a few paths.
	function bindings() {
		const leather = [glass, 'var(--pier)', 'var(--flute)', 'var(--arch-base)', 'var(--glass-trim)', brass];
		const spines = leather.map(() => '');
		let bands = '',
			titles = '',
			gleam = '';
		for (let x = 0; x < 194;) {
			const width = Math.floor(4 + rand() * 7);
			const h = Math.round(13 + rand() * 9);
			const lean = rand() < 0.12 && x > 5 ? -4 : 0;
			x -= lean;
			const tone = Math.floor(rand() ** 1.35 * leather.length);
			spines[tone] += `M${x} 0l${lean} -${h}h${width}l${-lean} ${h}Z`;
			bands += `M${x + lean} ${3 - h}h${width}M${x} -2h${width}`;
			gleam += `M${x + 1} 0l${lean} -${h}`;
			if (rand() > 0.38) titles += `M${x + lean + 1} ${6 - h}h${width - 2}`;
			x += width + (rand() < 0.18 ? 4 : 1);
		}
		return (
			spines.map((d, i) => path(d, leather[i], i === 5 ? 0.23 : 0.53)).join('') +
			line(gleam, warm, 0.65, 0.23) +
			line(bands, warm, 0.64, 0.45) +
			line(titles, gold, 1.2, 0.4) +
			rect(0, 0, 200, 4, stone) +
			line('M0 0H200M0 3H200', edge, 0.8, 0.52)
		);
	}

	function fanlight() {
		const fan = 'M0 100A100 100 0 0 1 200 100';
		return (
			path(fan + 'V100H0Z', night) +
			oval(100, 76, 89, 75, 'url(#radiance)', 0.52) +
			line(fan, 'url(#line)', 10, 0.29) +
			line(fan + 'M6 100A94 94 0 0 1 194 100M-6 100A106 106 0 0 1 206 100', warm, 1.4, 0.78) +
			`<path d="${fan}" fill="none" stroke="${brass}" stroke-dasharray="3 6" stroke-width="9" opacity=".59"/>` +
			place(
				100,
				100,
				seq(9, (j) =>
					place(
						0,
						0,
						line('M0 0Q-26 -45 0 -81Q26 -45 0 0', brass, 0.98, 0.7) +
							path('M0 -19Q-17 -49 0 -73Q17 -49 0 -19', glass, 0.55) +
							ref('star', 0, -61, 0.3, 0.8),
						1,
						j * 20 - 80,
					),
				),
			) +
			line('M10 100A90 90 0 0 1 190 100M0 100H200', edge, 1.25, 0.8)
		);
	}

	function parapet() {
		const rail = seq(16, (n) => {
			const x = n * 12 + 10;
			return `M${x} 210v27m0 -22q-4 8 0 17q4 -9 0 -17`;
		});
		return (
			rect(0, 207, 200, 45, shade, 0.65) +
			line(rail, brass, 1.24, 0.8) +
			rect(0, 237, 200, 13, stone) +
			line('M0 207H200M0 211H200M0 236H200M0 241H200M0 249H200', warm, 1.22, 0.88) +
			'<path d="M0 245H200" stroke="var(--arch-trim)" stroke-width="4" stroke-dasharray="1 4"/>'
		);
	}

	function stacks() {
		const pier =
			rect(-10, 78, 20, 315, 'url(#column)') +
			line('M-10 81V393M10 81V393M-6 82V392M5 82V392', edge, 1, 0.85) +
			[84, 238, 386]
				.map((y) =>
					place(
						0,
						y,
						path('M-18-13H18L12 3V11H-12V3Z', stone) +
							line('M-18-13H18L12 3V11H-12V3ZM-17-9H17M-13 3H13M-14 7H14', brass, 1.1, 0.85) +
							ref('star', 0, -3, 0.39, 0.96),
					),
				)
				.join('');
		const posts = [222, 381, 575, 827, 1220];
		const wall = posts
			.slice(1)
			.map((b, j) => {
				const a = posts[j];
				// Project each shelf at its own elevation so adjoining bays meet at every post.
				const band = (base, art) => {
					const y = wallY(a, base);
					const slope = (wallY(b, base) - y) / 200;
					return group(
						art,
						`transform="matrix(${(b - a) / 200} ${slope} 0 ${wallScale((a + b) / 2).toFixed(3)} ${a} ${y})"`,
					);
				};
				return (
					path(`M${a} ${wallY(a, 311)}L${b} ${wallY(b, 311)}V${wallY(b, 610)}L${a} ${wallY(a, 610)}Z`, night) +
					band(311, ref('fanlight', 0, -100)) +
					seq(11, (k) => band(k < 5 ? 329 + 24 * k : 477 + 24 * (k - 5), ref('binding-' + ((k + j) % 6)))) +
					band(448, ref('balcony', 0, -237))
				);
			})
			.join('');
		return wall + posts.map((x) => place(x, wallY(x, 211), pier, wallScale(x))).join('');
	}

	function cupola() {
		const rise = (x, y) => Math.round(y - (434 - y) * (x / 788) ** 2);
		const arc = (y) => `M-960 ${rise(960, y)}Q0 ${2 * y - rise(960, y)} 960 ${rise(960, y)}`;
		const pane = 'M-12 0V-41A12 12 0 0 1 12-41V0Z';
		const glasswork =
			path(pane, 'url(#clerestory)') +
			line(pane + 'M-15 0V-41A15 15 0 0 1 15-41V0M-13-38H13M0-53V0M0-37L11-19L0-2L-11-19Z', shade, 1.25, 0.95) +
			line(pane, warm, 0.9, 0.9) +
			mist(0, -21, 42, 51, 0.83);
		const ribs = seq(9, (j) => {
			const x = 20 + j * 40;
			return `M${x} ${rise(x, 105)}Q${x * 0.52} -12 0 -18`;
		});
		const drum = arc(105) + 'V-1100H-960Z';
		return (
			`<defs><g id="dome-light">${glasswork}</g></defs>` +
			path(arc(176) + 'V-1100H-960Z', shade) +
			path(drum, 'url(#radiance)', 0.6) +
			reflect(line(ribs, night, 7, 0.67) + line(ribs, edge, 3, 0.4) + line(ribs, warm, 0.8, 0.8)) +
			seq(6, (j) => line(arc(21 + j * 14), brass, 0.63, 0.36)) +
			line(arc(105) + arc(164), night, 14) +
			`<path d="${arc(105) + arc(164)}" stroke="${edge}" fill="none" stroke-width="7" stroke-dasharray="2 4" opacity=".68"/>` +
			line([99, 101, 110, 159, 168, 172, 177].map(arc).join(''), warm, 1.1, 0.8) +
			seq(25, (i) => {
				const x = (i - 12) * 40;
				return group(
					ref('dome-light'),
					`transform="matrix(1 ${-x / 1110} 0 ${(0.83 * wallScale(x)).toFixed(3)} ${x} ${rise(x, 157)})"`,
				);
			})
		);
	}

	// Leave the middle bay open. Every arch, shelf and floor seam of the
	// long gallery behind it converges on the same distant reading lamp.
	function nave() {
		const arch = 'M-220 126V-25a220 220 0 0 1 440 0V126';
		const span =
			line(arch, 'var(--arch-shade)', 19) +
			line(arch, edge, 12, 0.28) +
			line(
				'M-209 126V-25a209 209 0 0 1 418 0V126' + arch + 'M-228 126V-25a228 228 0 0 1 456 0V126',
				warm,
				1.25,
				0.84,
			) +
			`<path d="${arch}" stroke="${brass}" stroke-dasharray="2 7" stroke-width="8" opacity=".64" fill="none"/>` +
			reflect(
				rect(210, -25, 20, 151, 'url(#column)') +
					line(
						'M210-25V123M215-25V123M225-25V123M200-27H231M203-22H231M206-16H231M206 117H234M201 125H234',
						brass,
						1.65,
						0.88,
					) +
					ref('star', 217, -21, 0.56) +
					place(181, -150, filigree(152), 0.82),
			);
		const rays = seq(21, (j) => {
			const a = (j * Math.PI) / 20;
			return `M0 0L${Math.round(220 * Math.cos(a))} ${Math.round(-25 - 220 * Math.sin(a))}`;
		});
		const hall =
			path(arch + 'Z', 'url(#radiance)') +
			line(rays, brass, 0.8, 0.49) +
			reflect(path('M0 0L221-26V127Z', shade) + line('M0 0L221-26M0 0L221 106M0 0L221 126', edge, 1.2));
		const scales = [0.09, 0.135, 0.19, 0.26, 0.36, 0.49, 0.66, 0.83, 1];
		const aisle = scales
			.slice(1)
			.map((s, i) => {
				const a = scales[i],
					k = (s - a) / 200;
				// At this distance a book projects to less than a pixel. Draw only the shelf edges.
				const shelves =
					s < 0.6
						? line(
								seq(6, (j) => {
									const y = j * 21 - 4;
									return `M${220 * a} ${y * a}L${220 * s} ${y * s}`;
								}),
								brass,
								0.85,
								0.53,
							)
						: seq(6, (j) => {
								const y = j * 21 - 4;
								return group(
									ref('binding-' + j),
									`transform="matrix(${220 * k} ${y * k} 0 ${s * 0.8} ${220 * a} ${y * a})"`,
								);
							});
				return (
					reflect(shelves) +
					line(`M${-220 * s} ${126 * s}h${440 * s}`, edge, 0.85, 0.7) +
					ref('reading-arch', 0, 0, s, 0.19 + 0.81 * s)
				);
			})
			.join('');
		return (
			`<defs><g id="reading-arch">${span}</g></defs>` +
			place(
				0,
				434,
				hall +
					aisle +
					oval(0, 0, 297, 288, 'url(#radiance)', 0.67) +
					mist(0, -12, 152, 140, 0.35) +
					mist(0, -6, 62, 68, 0.24),
			)
		);
	}

	// One quarter-turn stair. Both flights follow the same rise, with foreshortened
	// treads at the landing and the nearer rail flaring out into the reading circle.
	function stair() {
		const count = 24;
		const step = (j, dy, near = true) => {
			const t = j / count;
			const x = 212 + 566 * t - 219 * t * t + (near ? 96 + 8 * t : 0);
			const y = near ? 618 - 212 * t : 578 - 184 * t;
			return Math.round(x) + ' ' + Math.round(y + dy);
		};
		const through = (dy, near = true) => 'M' + seq(count + 1, (j) => step(j, dy, near) + ' ');
		// Consolidate the treads, risers and lit edges into three paths.
		const treads = through(0, false) + 'L' + seq(count + 1, (j) => step(count - j, 0) + ' ') + 'Z';
		const risers = seq(count, (j) => `M${step(j + 1, 0, false)}L${step(j + 1, 0)}v8L${step(j + 1, 8, false)}Z`);
		const lips = seq(count, (j) => `M${step(j + 1, 0, false)}L${step(j + 1, 0)}`);
		const rail = (near) =>
			line(through(-43, near), shade, 5) +
			line(through(-44, near) + through(-40, near) + through(-32, near), brass, 1.08, 0.89) +
			line(
				seq(count, (j) => `M${step(j, -40, near)}v42m0 -12q-6 -6 0 -17q6 11 0 17`),
				edge,
				0.98,
				0.72,
			);
		const newel =
			rect(-8, -51, 16, 65, 'url(#column)') +
			line('M-8 -51H8V12H-8ZM-11 -50H11M-10 -45H10M-10 7H10M-12 12H12', brass, 1.6) +
			oval(0, -59, 6, 8, 'url(#satellite)') +
			mist(0, -60, 40, 40, 0.5);
		return (
			rail(false) +
			path(treads, night) +
			path(risers, stone) +
			line(lips, edge, 1.24, 0.91) +
			line(through(7), shade, 23) +
			line(through(-5) + through(0) + through(14) + through(17), edge, 1.13, 0.77) +
			rail(true) +
			place(308, 618, newel) +
			place(212, 578, newel) +
			place(559, 394, newel, 0.87)
		);
	}

	function dais() {
		const tiles = seq(40, (j) => {
			const angle = (j * Math.PI) / 20;
			const vertex = (r, offset = 0) =>
				Math.round(Math.sin(angle) * r + Math.cos(angle) * offset) +
				' ' +
				Math.round(-Math.cos(angle) * r + Math.sin(angle) * offset);
			return `M${vertex(243)}L${vertex(295, 15)}L${vertex(392)}L${vertex(295, -15)}Z`;
		});
		const inlay = path(tiles, edge, 0.12) + line(tiles, brass, 2.14, 0.62);
		return (
			oval(0, 665, 406, 80, 'url(#foot-shadow)', 0.71) +
			oval(0, 665, 366, 63, 'var(--floor-mid)', 0.94) +
			oval(0, 660, 369, 64, 'url(#radiance)', 0.4) +
			[246, 349, 360, 366, 386].map((r) => ring(0, 665, r, r * 0.175, 0, 0.48)).join('') +
			place(0, 665, inlay, '.91 .16')
		);
	}

	function marbleFloor() {
		return (
			rect(-1700, 433, 3400, 900, 'url(#ground)') +
			oval(0, 623, 980, 202, 'url(#radiance)', 0.36) +
			[590, 605, 819, 1230].map((r) => ring(0, 665, r, r * 0.18, 0, 0.37)).join('') +
			seq(29, (j) => line(`M0 434L${(j - 14) * 260} 1180`, edge, 0.8, 0.25)) +
			reflect(
				path('M0 434L809 1200H0Z', 'var(--floor)', 0.12) +
					line('M0 434L809 1200M0 434L764 1200M0 434L729 1200', brass, 1.15, 0.52),
			) +
			reflect(
				oval(306, 666, 27, 103, 'url(#aura)', 0.17) +
					oval(214, 646, 31, 127, 'url(#aura)', 0.11) +
					line('M301 628V783M316 632V793M292 663H322M200 600V749M221 592V748', brass, 1.28, 0.16) +
					oval(482, 682, 57, 166, 'url(#aura)', 0.19) +
					line(
						'M381 634V893M396 634V890M575 660V910M589 660V900M656 787V946M667 787V946M744 787V946M358 845Q405 763 575 668M387 841Q442 765 586 677',
						brass,
						1.45,
						0.19,
					),
			) +
			seq(7, (j) => line(cornice(541 + 12 * j + j * j * 2.5), brass, 0.75, 0.26))
		);
	}

	// The folio uses the same ink as the petals in the gallery. The spine
	// stays still while individual folds catch the light.
	function folio() {
		const leaf = seq(8, (j) => {
			const d = `M0 32 Q${6 + j * 4} ${-16 + j * 3} ${36 + 10 * j} ${-47 + 8 * j} Q${18 + 7 * j} ${-18 + 8 * j} 0 32`;
			return (
				path(d, 'url(#petal-ink)', 0.13) +
				line(d, warm, 0.92, 0.84) +
				(j % 2 ? motion('kindle', line(d, gold, 1.45, 0.98), -j * 0.26) : '')
			);
		});
		const book = reflect(leaf + line('M0 39Q41 7 108 20L122 8 M0 36Q32 5 104 14', gold, 1.3, 0.9));
		const spark = turn(fineDust(0, 0, 80, 26, 153) + chain(86, 8), -94);
		return place(
			1040,
			282,
			mist(0, 0, 155, 130, 0.64) +
				outline(0, 0, 84, 0.57) +
				outline(0, 0, 88, 0.37) +
				spark +
				book +
				line('M0-110V-64 M0-53V-27 M0 41V96 M-6 74L0 55L6 74L0 98Z', brass, 1.1) +
				glint(0, -15, 1.7) +
				glint(0, 35, 0.64) +
				glint(0, 74, 0.57),
		);
	}

	function colonnade() {
		const side =
			path('M670-100H1550V1300H670Z', night, 0.5) +
			rect(655, -76, 89, 846, shade, 0.9) +
			path('M673 262L698 121L724 262V648L698 708L673 648Z', stone, 0.7) +
			line(
				'M655-100V770H744V-100 M664-100V751H736V-100 M673 262L698 121L724 262V648L698 708L673 648Z M679 264L698 161L718 264V644L698 683L679 644Z',
				edge,
				1.22,
				0.72,
			) +
			line('M698-82V121M698 229V614M677 398H719M671 406H726M677 414H719', brass, 0.91, 0.64) +
			place(698, 406, filigree(0), 1.7) +
			path('M639 714H759V780H639Z', shade) +
			line('M652 704H745M647 712H751M638 718H758M649 731H747M649 739H747M641 766H755M634 780H764', warm, 1.5, 0.65);
		return reflect(side);
	}

	function readingRoom() {
		seed = 315;
		const room =
			marbleFloor() +
			nave() +
			reflect(ref('book-wall', 0, 0, 1, 0.81)) +
			cupola() +
			reflect(oval(445, 581, 288, 148, 'url(#foot-shadow)', 0.92) + ref('stair')) +
			colonnade() +
			oval(0, 405, 650, 340, 'url(#radiance)', 0.21) +
			mist(0, 148, 386, 170, 0.4) +
			reflect(mist(295, 406, 156, 190, 0.33) + mist(488, 385, 180, 182, 0.24));
		return (
			'<radialGradient id="foot-shadow"><stop stop-color="var(--void)"/><stop offset="1" stop-color="var(--void)" stop-opacity="0"/></radialGradient>' +
			'<linearGradient id="clerestory" x2="0" y2="1">' +
			'<stop stop-color="var(--glass-trim)"/><stop offset=".48" stop-color="var(--sky-halo)"/>' +
			'<stop offset=".87" stop-color="var(--glow-core)"/><stop offset="1" stop-color="var(--arch-trim)"/></linearGradient>' +
			seq(6, (i) => `<g id="binding-${i}">${bindings()}</g>`) +
			`<g id="fanlight">${fanlight()}</g><g id="balcony">${parapet()}</g><g id="book-wall">${stacks()}</g>` +
			`<g id="stair">${stair()}</g><g id="reading-dais">${dais()}</g><g id="rotunda">${room}</g>`
		);
	}

	function library() {
		if (!document.getElementById('rotunda'))
			document.querySelector('#stencils defs').insertAdjacentHTML('beforeend', readingRoom());
		seed = 110;
		const lamps = reflect(
			[247, 480]
				.map((x, j) =>
					place(x, -50, filigree(356 - j * 24) + mist(0, 356 - j * 24, 98, 127, 0.89), 1.12 + j * 0.32),
				)
				.join(''),
		);
		// Long hairlines share the gallery's ribbon ink. Their glints travel
		// independently of the static, much more detailed wall.
		const leaves = seq(8, (j) => {
			const d = `M-550 ${501 - j * 18}C-321 ${292 + j * 12} -244 ${520 + j * 10} -62 490 S197 ${298 + j * 18} 529 ${403 - j * 13}`;
			return line(d, 'url(#ribbon)', j ? 0.72 : 1.52, j ? 0.28 : 0.72);
		});
		const stardust = stipple(386, () => {
			const x = (rand() - 0.5) * 901;
			return [x, 429 - 63 * Math.sin(x / 135) + (rand() - rand()) * 55];
		});
		const light =
			group(leaves + stardust, 'opacity=".83"') +
			[
				[-303, 406],
				[305, 353],
				[-466, 372],
				[414, 465],
			]
				.map(([x, y], j) => motion('shine', glint(x, y, j % 2 ? 0.6 : 0.89), -1.5 * j))
				.join('');
		const roomLayer = (art) => group(art, 'class="library-depth"');
		return [
			roomLayer(ref('rotunda', 1040)) + ref('reading-dais', 1040),
			roomLayer(place(1040, 0, lamps) + folio()) + portalRing(),
			place(1040, 0, light),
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
		// Two tapered reflections move along the inlay instead of lighting its entire circumference.
		const gleam =
			mist(162, 0, 12, 42, 0.78) +
			oval(162, 0, 1.5, 5, gold, 0.93) +
			path('M161 0A161 161 0 0 0 130 -97A163 163 0 0 1 163 0Z', gold, 0.65);
		return group(
			`<ellipse class="portal-pool" cx="1040" cy="665" rx="198" ry="32" fill="url(#aura)"/>` +
				ring(1040, 665, 162, 24.5, 0, 0.42) +
				place(1040, 665, turn(gleam + place(0, 0, gleam, 1, 180), 24, 3), '1 .151') +
				place(1040, 665, turn(chain(190, 12) + ticks(205, 108, 9, 0.44), -63), '1 .159'),
			'class="portal-ring"',
		);
	}
	function chamber(i) {
		if (i === 3) return library();
		const hall = i === 0 ? ref('palace') : i === 2 ? ref('palace', 0, 0, 1, 0.17) : nightSea(i === 1);
		const details = { 0: procession, 1: moonlight, 2: salon, 4: orrery, 5: passage };
		const [back, front, rays] = details[i]();
		const aura = mist(1040, 532, 303, 277, i === 0 ? 0.24 : 0.085);
		return [hall + back + aura, front + portalRing(), rays];
	}
	// Coordinates in the packed 512px masks: palm, nib, fingers, book, lantern, dove.
	const pins = [
		[433, 83],
		[92, 235],
		[479, 10],
		[127, 99],
		[466, 206],
		[91, 79],
	];
	function paint(i, silhouettesVisible = true) {
		seed = 107 + i;
		const [far, front, wisps] = chamber(i);
		const size = [24.4, 21.8, 24.7, 24.6, 26, 25.3][i];
		const [x, y] = pins[i];
		const glow = `<span class="${i === 0 ? 'palm' : 'glint'}" style="left:${(x / 5.12).toFixed(2)}%;top:${(y / 5.12).toFixed(2)}%"></span>`;
		const contour = '<div class="contour" aria-hidden="true"><div class="rim"><div class="figure"></div></div></div>';
		const body = '<div class="figure"></div>';
		const bird = i === 5 ? '<div class="figure bird"></div>' : '';
		// Emergency hide: keep the six scenes but render no character actor
		// (nor silhouette-derived decoration such as the small bird).
		const actor = silhouettesVisible
			? `<a class="cast p${i}" style="--size:${size}%;--col:${(i % 3) * 50}%;--row:${i < 3 ? 0 : 100}%">${contour}<div class="person">${body}${glow}${bird}</div></a>`
			: '';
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
			glaze(fire() + drift + sweep(true, i), 'sparkles') +
			actor +
			glaze(i === 2 ? wisps : i === 0 ? both(place(1633, 0, filigree(504))) : '', 'close')
		);
	}
	return { paint, libraryOfForms };
})();
