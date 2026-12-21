// Emergency visibility switches come from src/config/siteVisibility.ts via bundle.mjs.
// The literal fallback keeps this raw source usable on its own.
const silhouettesVisible = /* @site-visibility:homepageSilhouettes */ true;
// A chapter can reuse an existing scene without extending the sprite sheet.
// id and href identify the destination; scene selects its independent art direction.
const pages = [
	{
		id: 'prologue',
		scene: 'prologue',
		name: '序章',
		inscription: '初次见面，或者是好久不见，\n今夕何夕，见此邂逅。',
		title: ['Vademecum', 'Telystae'],
		href: '/prologue/',
	},
	{
		id: 'essays',
		scene: 'essays',
		name: '手记',
		inscription: '于纸落笔日里的遐思，\n赤心面向昨夜的自己。',
		title: ['Essays', '& Notes'],
		href: '/essays/',
	},
	{
		id: 'gallery',
		scene: 'gallery',
		name: '画廊',
		inscription: '星宇万里不绝，颜彩晚些入梦。',
		title: ['The', 'Gallery'],
		href: '/gallery/',
	},
	{
		id: 'library',
		scene: 'library',
		name: '书室',
		inscription: '书山有路，学海无涯，\n千帆阅尽，知我是我。',
		title: ['The', 'Library'],
		href: '/library/',
	},
	{
		id: 'resources',
		scene: 'resources',
		name: '资源',
		inscription: '也曾借得星光赶路，\n与你分享一丝残火。',
		title: ['Collected', 'Works'],
		href: '/resources/',
	},
	{
		id: 'links',
		scene: 'links',
		name: '友链',
		inscription: '鸟儿终究学会飞翔，览尽山海与你相见。',
		title: ['Kindred', 'Spirits'],
		href: '/links/',
	},
];
const scenes = ['prologue', 'essays', 'gallery', 'library', 'resources', 'links'];
function chapterNumber(number) {
	let result = '';
	for (const [value, digits] of [
		[1000, 'M'],
		[900, 'CM'],
		[500, 'D'],
		[400, 'CD'],
		[100, 'C'],
		[90, 'XC'],
		[50, 'L'],
		[40, 'XL'],
		[10, 'X'],
		[9, 'IX'],
		[5, 'V'],
		[4, 'IV'],
		[1, 'I'],
	]) {
		while (number >= value) {
			result += digits;
			number -= value;
		}
	}
	return result;
}
const destination = (path) => (location.protocol === 'file:' ? 'https://telysta.com' + path : path);
const $ = (s) => document.querySelector(s);
const choices = [
	['camellia', '赤丹', 'Camellia', '#180d1d', '#781428', '#ebd7b6'],
	['winter', '冬庭', 'Winter Court', '#111b2a', '#574257', '#fcd9aa'],
	['candle', '烛金', 'Candlelight', '#38151e', '#ad5335', '#f3dbb7'],
];
const defaultTheme = 'candle';

const root = document.documentElement,
	skyPanel = $('#sky-panel'),
	skyButton = $('#open-sky'),
	dial = $('dialog'),
	stage = $('.scene');
root.dataset.silhouettes = silhouettesVisible ? 'shown' : 'hidden';
const reduce = matchMedia('(prefers-reduced-motion:reduce)');
const cached = new Map();
function preference(key, value) {
	try {
		const name = 'telysta.stage.' + key;
		if (value === undefined) return localStorage.getItem(name);
		localStorage.setItem(name, value);
	} catch {
		/* Storage can be unavailable when opening the standalone file. */
	}
}
let index = -1,
	active = null;
function moving() {
	return !reduce.matches && !root.hasAttribute('data-paused');
}
function saveUrl() {
	const params = new URLSearchParams({ scene: pages[index].id, sky: root.dataset.sky });
	try {
		history.replaceState(history.state, '', '#' + params);
	} catch {}
}
function setPanel(open) {
	skyPanel.hidden = !open;
	skyButton.setAttribute('aria-expanded', String(open));
}
function setSky(id) {
	const [, name, en] = choices.find((c) => c[0] === id);
	root.dataset.sky = id;
	$('#sky-name').textContent = en;
	skyButton.setAttribute('aria-label', '配色与动效，当前为' + name);

	skyPanel.querySelectorAll('[data-sky]').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.sky === id)));
}
function pinSky(id) {
	setSky(id || defaultTheme);
	preference('theme', root.dataset.sky);
	saveUrl();
}

const choreography = [
	// exit camera, exit caption, entrance camera, entrance caption
	['scale(1.065)', 'translateX(-38px)', 'scale(1.055)', 'translateX(-38px)'],
	['translateX(-4%) scale(1.04)', 'translateX(48px)', 'translateX(3%) scale(1.04)', 'translateY(-26px)'],
	['scale(.91)', 'translateY(40px)', 'scale(1.085)', 'translateY(37px)'],
	['translateY(-4%) scale(1.13)', 'translateY(-32px)', 'translateY(3%) scale(1.045)', 'translateY(-43px)'],
	['rotate(-5deg) scale(.92)', 'translateX(-31px)', 'rotate(3deg) scale(1.06)', 'translateX(-40px)'],
	['translateY(7%) scale(.87)', 'translateY(-28px)', 'translateY(-3%) scale(1.04)', 'translateY(-24px)'],
];
function animate(node, frames, ms, delay, curve) {
	const a = node.animate(frames, {
		duration: ms,
		delay,
		fill: 'both',
		easing: curve || 'cubic-bezier(.22,.78,.14,1)',
	});
	a.onfinish = () => a.cancel();
	return a;
}
// Parse the adjacent chapter off stage. Keep a single spare DOM tree so
// rehearsal does not leave hidden animation layers or a growing cache.
let spare;
let pending;
function prepare(i) {
	const art = scenes.indexOf(pages[i].scene);
	if (art < 0) throw new Error('Unknown scene');
	if (spare?.art === art) return spare;
	if (!cached.has(art)) cached.set(art, window.TelystaArt.paint(art, silhouettesVisible));
	const world = document.createElement('div');
	world.className = 'world';
	world.innerHTML = cached.get(art);
	return { world, art };
}
function queueNext(i) {
	const next = i < pages.length - 1 ? i + 1 : i - 1;
	clearTimeout(pending);
	if (next < 0 || navigator.connection?.saveData) return;
	pending = setTimeout(() => {
		const warm = () => {
			if (!stage.isConnected || index !== i || document.hidden) return;
			spare = prepare(next);
		};
		if (window.requestIdleCallback) window.requestIdleCallback(warm, { timeout: 1400 });
		else warm();
	}, 420);
}
let dissolve;
function cut(i) {
	// Keep the last fully painted shot behind the dissolve, even when a trackpad skips a stop.
	if (dissolve) {
		dissolve.finish();
		dissolve = null;
	}
	const target = document.createElement('section');
	target.className = 'shot';
	const page = pages[i];
	const { art, world } = prepare(i);
	spare = null;
	target.dataset.location = scenes[art];
	target.dataset.chapter = page.id;
	target.append(world);
	queueNext(i);
	const old = active;
	for (const n of [...stage.children]) if (n !== old) n.remove();
	const { name, title, href, inscription } = page;
	const actor = target.querySelector('.cast');
	if (actor) {
		actor.setAttribute('aria-label', '进入' + name);
		actor.href = destination(href);
		if (page.scene === 'essays') actor.setAttribute('aria-description', 'Telysta 的生日是 10 月 11 日，星图为天秤座。');
	}
	const caption = document.createElement('article');
	caption.lang = 'en';
	caption.innerHTML =
		'<div aria-hidden="true" class="chapter"><span></span></div><h1><span></span> <span class="second"></span></h1>';
	const q = (s) => caption.querySelector(s);
	q('.chapter span').textContent = chapterNumber(i + 1);
	q('h1 span').textContent = title[0];
	q('h1 .second').textContent = title[1];
	if (inscription) {
		const fragment = caption.appendChild(document.createElement('p'));
		fragment.lang = 'zh-CN';
		fragment.textContent = inscription;
	}

	const veil = target.appendChild(document.createElement('div'));
	veil.className = 'veil';
	target.append(caption);
	if (old) {
		if (old.contains(document.activeElement)) $('#menu').focus({ preventScroll: true });
		old.inert = true;
		old.setAttribute('aria-hidden', 'true');
	}

	active = target;
	if (!old || !moving()) stage.append(target);
	$('#announce').textContent = '第' + (i + 1) + '幕，' + name;
	if (!moving()) {
		old?.remove();
		return;
	}
	if (!old) {
		if (actor) animate(actor, [{ opacity: 0 }, { opacity: 1 }], 870, 120);
		return;
	}
	// No transform is applied to the cast or its parent. The silhouette disappears before the next one fades in.
	const previous = scenes.indexOf(old.dataset.location);
	const [cameraOut, typeOut] = choreography[previous];
	const [, , cameraIn, typeIn] = choreography[art];
	// The outgoing silhouette clears first. Text follows, then the distant scenery.
	const exitCurve = 'cubic-bezier(.42,0,.65,1)';
	const prev = (q) => old.querySelector(q);
	const hide = (node, ms, delay = 0, transform = 'none') => {
		const frame = { opacity: getComputedStyle(node).opacity, transform: getComputedStyle(node).transform };
		node.getAnimations().forEach((a) => a.cancel());
		const a = animate(node, [frame, { opacity: 0, transform }], ms, delay, exitCurve);
		a.onfinish = () => {
			node.style.opacity = '0';
			a.cancel();
		};
	};
	const outgoing = prev('.cast');
	if (outgoing) {
		const opacity = getComputedStyle(outgoing).opacity;
		outgoing.getAnimations().forEach((a) => a.cancel());
		outgoing.style.opacity = '0';
		animate(outgoing, [{ opacity }, { opacity: 0 }], 148, 0, 'cubic-bezier(.2,.62,.35,1)');
	}
	hide(prev('.sparkles'), 330, 30);
	hide(prev('.props'), 385, 52, cameraOut);
	hide(prev('.close'), 355, 50, 'scale(1.06)');
	[...prev('article').children].reverse().forEach((el, n) => hide(el, 208, 45 + n * 22, typeOut));
	// Only the incoming frame changes opacity. Its distant landscape and veil
	// are painted together. The previous sky stays fully opaque underneath it.
	stage.append(target);
	dissolve = animate(target, [{ opacity: 0 }, { opacity: 1 }], 570, 0, 'cubic-bezier(.38,0,.29,1)');
	const transition = dissolve;
	transition.onfinish = () => {
		old.remove();
		transition.cancel();
		if (dissolve === transition) dissolve = null;
	};
	const reveal = (el, transform, ms, delay) =>
		animate(
			el,
			[
				{ opacity: 0, transform },
				{ opacity: 1, transform: 'none' },
			],
			ms,
			delay,
		);
	const here = (q) => target.querySelector(q);
	// Keep the high-detail background stationary; only foreground props travel.
	reveal(here('.props'), cameraIn, 815, 65);
	reveal(here('.close'), 'scale(1.09)', 930, 68);
	reveal(here('.sparkles'), 'scale(.96)', 790, 130);
	if (actor) animate(actor, [{ opacity: 0 }, { opacity: 1 }], 530, 315, 'cubic-bezier(.32,0,.24,1)');
	reveal(q('.chapter'), typeIn, 490, 205);
	reveal(q('h1 span'), typeIn, 630, 240);
	reveal(q('h1 .second'), typeIn, 660, 295);
	if (inscription) reveal(q('p'), typeIn, 640, 353);
}
// Native full-height scroll stops drive one fixed stage. The browser handles
// momentum, touch and document boundaries without a custom scroll lock.
const stops = $('#stops');
const rail = $('#rail');
const entries = [];
const railButtons = [];
function show(n, write = true) {
	if (index !== n) {
		index = n;
		entries.forEach((entry, i) => entry.setAttribute('aria-pressed', String(i === index)));
		railButtons.forEach((btn, i) => {
			if (i === index) btn.setAttribute('aria-current', 'step');
			else btn.removeAttribute('aria-current');
		});
		cut(index);
	}
	if (write) saveUrl();
}
function goTo(n, write = true, fromWheel = false) {
	const next = Math.max(0, Math.min(pages.length - 1, n));
	if (!fromWheel) {
		consumed = false;
		travel = 0;
		envelope = 0;
	}
	window.scrollTo({ top: stops.children[next].offsetTop, behavior: 'instant' });
	show(next, write);
}
function followScroll() {
	const extent = stops.firstElementChild.getBoundingClientRect().height;
	const n = Math.max(0, Math.min(pages.length - 1, Math.round(scrollY / extent)));
	if (n !== index) show(n);
}
function read() {
	const params = new URLSearchParams(location.hash.slice(1));
	const sky = params.get('sky') ?? preference('theme');
	setSky(choices.some((c) => c[0] === sky) ? sky : defaultTheme);
	goTo(
		Math.max(
			0,
			pages.findIndex((page) => page.id === params.get('scene')),
		),
		false,
	);
}
const brand = $('.brand');
brand.href = destination('/prologue/');
$('#stencils defs').insertAdjacentHTML('beforeend', window.TelystaArt.libraryOfForms());
if (rail && pages.length > 8) rail.dataset.dense = 'true';
pages.forEach(({ name, href }, i) => {
	stops.append(document.createElement('div'));
	const num = chapterNumber(i + 1);
	if (rail) {
		const marker = document.createElement('button');
		marker.type = 'button';
		marker.setAttribute('aria-label', '第 ' + num + ' 幕，' + name);
		const tip = document.createElement('span');
		tip.className = 'rail-tip';
		tip.setAttribute('aria-hidden', 'true');
		const tipNum = document.createElement('span');
		tipNum.textContent = num;
		tip.append(tipNum, name);
		const dot = document.createElement('span');
		dot.className = 'rail-dot';
		dot.setAttribute('aria-hidden', 'true');
		marker.append(tip, dot);
		marker.onclick = (e) => {
			if (e.detail) marker.blur();
			goTo(i);
		};
		rail.append(marker);
		railButtons.push(marker);
	}
	const row = document.createElement('div');
	row.className = 'entry';
	const select = document.createElement('button');
	const roman = document.createElement('span');
	roman.textContent = num;
	select.append(roman, name);
	select.setAttribute('aria-label', '切换至' + name);
	select.onclick = () => {
		dial.close();
		goTo(i);
	};

	entries.push(select);
	const link = document.createElement('a');
	link.href = destination(href);
	link.setAttribute('aria-label', '打开' + name);
	link.innerHTML =
		'<svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" aria-hidden="true"><path d="M3 13L13 3H5M13 3V11"/></svg>';
	row.append(select, link);
	dial.append(row);
});
const controller = new AbortController();
const {signal} = controller;
document.addEventListener('astro:before-swap', () => {
	controller.abort();
	clearTimeout(pending);
	cached.clear();
	delete window.TelystaArt;
}, {once:true});
if ('scrollRestoration' in history) history.scrollRestoration = 'manual';
window.addEventListener('scroll', followScroll, { signal, passive: true });
$('#menu').onclick = () => {
	$('#menu').setAttribute('aria-expanded', 'true');
	dial.showModal();
	entries[index].scrollIntoView({ block: 'nearest' });
};
$('dialog button').onclick = () => dial.close();
dial.onclose = () => $('#menu').setAttribute('aria-expanded', 'false');
dial.onclick = (event) => {
	if (event.target !== dial) return;
	const box = dial.getBoundingClientRect();
	if (event.clientX < box.left || event.clientX > box.right || event.clientY < box.top || event.clientY > box.bottom)
		dial.close();
};
choices.forEach(([id, name, en, dark, mid, bright]) => {
	const b = document.createElement('button');
	b.dataset.sky = id;
	b.innerHTML = '<span class="colour" aria-hidden="true"></span>' + name + '<small>' + en + '</small>';
	b.firstChild.style.background = 'linear-gradient(125deg,' + dark + ', ' + mid + ' 55%,' + bright + ')';
	b.onclick = () => pinSky(id);
	$('#pick-sky').append(b);
});

skyButton.onclick = () => setPanel(skyPanel.hidden);
$('#motion').onclick = () => {
	const paused = root.toggleAttribute('data-paused');
	$('#motion').setAttribute('aria-pressed', String(paused));
	$('#motion').textContent = paused ? '恢复动效' : '暂停动效';
	if (paused) settle();
};
function settle() {
	for (const node of stage.children) if (node !== active) node.remove();
	for (const a of document.getAnimations())
		if (a.playState === 'running' && a.effect?.getTiming().iterations === 1) a.finish();
}
reduce.addEventListener('change', () => {
	if (reduce.matches) settle();
}, {signal});
document.addEventListener('visibilitychange', () => root.toggleAttribute('data-sleep', document.hidden), {signal});
for (const name of ['focusin', 'pointerdown'])
	document.addEventListener(name, (e) => {
		if (!e.target.closest('.sky-picker')) setPanel(false);
	}, {signal});
window.addEventListener('hashchange', read, {signal});
document.addEventListener('keydown', (e) => {
	if (dial.open || e.altKey || e.metaKey || e.ctrlKey || e.isComposing) return;
	if (e.key === 'Escape' && !skyPanel.hidden) {
		setPanel(false);
		skyButton.focus();
	}
	if (/^[1-3]$/.test(e.key)) pinSky(choices[Number(e.key) - 1][0]);
	if (e.key === '0') pinSky(null);
	if (!skyPanel.hidden) return;
	const directions = {
		ArrowRight: 1,
		ArrowLeft: -1,
		ArrowDown: 1,
		ArrowUp: -1,
		PageDown: 1,
		PageUp: -1,
		Home: -pages.length,
		End: pages.length,
	};
	if (!Object.hasOwn(directions, e.key)) return;
	e.preventDefault();
	goTo(index + directions[e.key]);
}, {signal});
// Strictly one chapter per deliberate gesture: absorb continuous macOS trackpad
// inertia (16ms ticks) so one flick never skips multiple pages, while unlocking
// immediately after a real pause (>95ms), direction reversal, or a fresh flick once decayed.
let travel = 0,
	lastTick = -Infinity,
	lastTrigger = -Infinity,
	consumed = false,
	previousDelta = 0,
	envelope = 0;
$('main').addEventListener(
	'wheel',
	(event) => {
		if (
			event.ctrlKey ||
			event.metaKey ||
			event.altKey ||
			!skyPanel.hidden ||
			dial.open ||
			!event.cancelable ||
			Math.abs(event.deltaY) <= Math.abs(event.deltaX)
		)
			return;
		const delta = event.deltaY * (event.deltaMode === 1 ? 18 : event.deltaMode === 2 ? innerHeight : 1);
		const abs = Math.abs(delta);
		const now = performance.now();
		const gap = now - lastTick;
		const reversed = delta * previousDelta < 0;
		const sinceTrigger = now - lastTrigger;
		const paused = gap > 95;
		const flipped = reversed && sinceTrigger > 180;
		const reSwipe = consumed && sinceTrigger > 380 && envelope < 7 && abs >= 22;
		if (paused || flipped || reSwipe) {
			travel = 0;
			consumed = false;
			envelope = 0;
		}
		lastTick = now;
		previousDelta = delta;
		event.preventDefault();
		if (consumed) {
			envelope = envelope * 0.72 + abs * 0.28;
			return;
		}
		travel += delta;
		if (Math.abs(travel) < 32) return;
		goTo(index + Math.sign(travel), true, true);
		consumed = true;
		travel = 0;
		lastTrigger = now;
		envelope = abs;
	},
	{ passive: false },
);
let start,
	suppressTapUntil = 0;
stage.addEventListener(
	'click',
	(event) => {
		if (performance.now() < suppressTapUntil && event.detail) event.preventDefault();
	},
	true,
);
$('main').addEventListener('touchcancel', () => {
	start = null;
});
$('main').addEventListener(
	'touchstart',
	(e) => {
		start = e.touches.length === 1 && !e.target.closest('button,header,#rail') ? e.touches[0] : null;
	},
	{ passive: true },
);
$('main').addEventListener(
	'touchend',
	(e) => {
		if (!start) return;
		const dx = e.changedTouches[0].clientX - start.clientX,
			dy = e.changedTouches[0].clientY - start.clientY;
		start = null;
		if (Math.abs(dx) > 60 && Math.abs(dx) > Math.abs(dy) * 1.75) {
			goTo(index + (dx < 0 ? 1 : -1));
			suppressTapUntil = performance.now() + 400;
		}
	},
	{ passive: true },
);
read();
