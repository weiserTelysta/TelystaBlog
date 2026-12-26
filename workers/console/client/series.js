import { authError } from './auth-copy.js';
import { ask, bind, button, buttonWithIcon, el, field, icon, locale } from './ui.js';

const labels = {
	id: ['固定链接编号', 'Permanent URL ID'],
	title: ['系列名称', 'Series name'],
	titleEn: ['英文名称', 'English name'],
	description: ['系列简介', 'Description'],
	descriptionEn: ['英文简介', 'English description'],
};
const name = (item) => (locale() === 'en' ? item.titleEn || item.title : item.title);

function coverSrc(item) {
	if (item?.cover) return item.cover;
	if (item?.artworkId) return './series-cover-previews/' + encodeURIComponent(item.artworkId) + '.webp';
	return '';
}

export async function renderSeries({ api, workspace, current, tell, dirty, navigate }) {
	let { series, categories, revision } = await api('series');
	if (!current()) return;

	const categoryName = (id) => {
		const cat = categories.find((c) => c.id === id);
		return cat ? name(cat) : id || '';
	};

	const shell = el('div', '', 'series-manager');
	const heading = el('div', '', 'workspace-heading');
	const headingActions = el('div', '', 'workspace-heading__actions');
	const articles = buttonWithIcon('file', ['分配文章', 'Assign articles'], () => navigate('post'), 'secondary');
	const create = buttonWithIcon(
		'plus',
		['新建系列', 'New series'],
		async () => {
			if (!(await discard())) return;
			show(null);
		},
		'primary',
	);
	headingActions.append(articles, create);
	heading.append(el('h1', ['文章系列', 'Article series']), headingActions);

	const studio = el('div', '', 'series-studio');
	const rail = el('aside', '', 'series-rail');
	const railHead = el('div', '', 'series-rail__head');
	const railCount = el('span', '', 'series-rail__count');
	railHead.append(el('span', ['已有系列', 'All series'], 'series-rail__title'), railCount);

	const railSearchWrap = el('div', '', 'series-rail__search');
	const searchBox = el('div', '', 'search-input-wrap');
	const searchGlyph = el('span', '', 'search-input-wrap__icon');
	searchGlyph.append(icon('search'));
	const searchInput = el('input', '', 'search-input');
	searchInput.type = 'search';
	bind(searchInput, ['筛选系列…', 'Filter series…'], 'placeholder');
	bind(searchInput, ['筛选系列', 'Filter series'], 'aria-label');
	searchBox.append(searchGlyph, searchInput);
	railSearchWrap.append(searchBox);

	const railList = el('ul', '', 'series-rail__list');
	rail.append(railHead, railSearchWrap, railList);

	const editor = el('div', '', 'series-detail');
	studio.append(rail, editor);
	shell.append(heading, studio);
	workspace.replaceChildren(shell);

	let selected = series[0]?.id || '',
		changed = false,
		saving = false,
		filterText = '';

	searchInput.addEventListener('input', () => {
		filterText = searchInput.value.trim().toLowerCase();
		updateRail();
	});

	function updateRail() {
		railSearchWrap.hidden = series.length <= 5;
		const filtered = filterText
			? series.filter((item) =>
				`${item.title || ''} ${item.titleEn || ''} ${item.id || ''} ${categoryName(item.category)}`
					.toLowerCase()
					.includes(filterText),
			)
			: series;
		railCount.textContent = filterText ? `${filtered.length}/${series.length}` : String(series.length);
		railList.replaceChildren();
		if (!filtered.length) {
			railList.append(
				el(
					'li',
					series.length ? ['没有匹配的系列。', 'No matching series.'] : ['暂无文章系列。', 'No series yet.'],
					'series-rail__empty',
				),
			);
			return;
		}
		for (const item of filtered) {
			const li = el('li');
			const btn = el('button', '', 'series-rail__item');
			btn.type = 'button';
			if (item.id === selected) btn.setAttribute('aria-current', 'true');
			const src = coverSrc(item);
			const thumb = el('span', '', 'series-rail__thumb');
			thumb.setAttribute('aria-hidden', 'true');
			if (src) {
				const img = document.createElement('img');
				img.src = src;
				img.alt = '';
				thumb.append(img);
			} else {
				thumb.append(icon('layers'));
			}
			const info = el('span', '', 'series-rail__info');
			info.append(
				el('span', () => name(item), 'series-rail__name'),
				el('span', () => categoryName(item.category), 'series-rail__meta'),
			);
			btn.append(thumb, info);
			btn.addEventListener('click', async () => {
				if (saving || item.id === selected) return;
				if (!(await discard())) return;
				show(item);
			});
			li.append(btn);
			railList.append(li);
		}
	}

	function discard() {
		return !changed || ask(['舍弃此系列尚未保存的修改？', 'Discard unsaved changes to this series?']);
	}

	function show(item) {
		selected = item?.id || '';
		changed = false;
		dirty(false);
		updateRail();

		const form = el('form', '', 'series-manager__form');
		const details = el('div', '', 'series-detail__card');
		const cardHead = el('div', '', 'series-detail__head');
		cardHead.append(
			el('h2', item ? () => name(item) : ['新建文章系列', 'Create new series']),
			el(
				'span',
				item ? ['编辑已有系列', 'Editing existing'] : ['新草稿', 'New draft'],
				item ? 'status-badge' : 'status-badge status-badge--warn',
			),
		);

		const fieldsGrid = el('div', '', 'series-fields-grid');
		const category = el('select');
		for (const value of categories) {
			const option = el('option', () => name(value));
			option.value = value.id;
			category.append(option);
		}
		category.value = item?.category || categories[0]?.id;
		category.disabled = Boolean(item);
		fieldsGrid.append(field(['所属分类', 'Category'], category));

		const controls = {};
		for (const [key, label] of Object.entries(labels)) {
			const input = el(key.startsWith('description') ? 'textarea' : 'input');
			input.required = true;
			input.maxLength = key.startsWith('description') ? 400 : key === 'id' ? 64 : 120;
			input.value = item?.[key] || '';
			if (key === 'id') {
				input.pattern = '[a-z0-9]+(?:-[a-z0-9]+)*';
				input.readOnly = Boolean(item);
			}
			if (input instanceof HTMLTextAreaElement) input.rows = 3;
			controls[key] = input;
			fieldsGrid.append(field(label, input));
		}

		const crop = cropEditor(item, tell);
		const footer = el('div', '', 'series-detail__footer');
		const save = buttonWithIcon('check', ['保存系列草稿', 'Save series draft'], null, 'primary');
		save.type = 'submit';
		const validity = el(
			'p',
			[
				'草稿保存在云端。将文章归入系列时，请在文章编辑的「分类与访问」中选择系列和顺序。',
				'Drafts save to the cloud. Assign articles under Classification & access in the post editor.',
			],
			'record-meta',
		);
		footer.append(save, validity);
		details.append(cardHead, fieldsGrid, crop.panel, footer);
		form.append(details);
		editor.replaceChildren(form);

		form.addEventListener('input', () => {
			changed = true;
			dirty(true);
		});
		form.addEventListener('submit', async (event) => {
			event.preventDefault();
			if (saving) return;
			saving = true;
			save.disabled = create.disabled = true;
			try {
				const input = Object.fromEntries(
					Object.entries(controls).map(([key, control]) => [key, control.value.trim()]),
				);
				const result = await api('series', {
					method: 'PATCH',
					body: JSON.stringify({
						...input,
						create: !item,
						category: category.value,
						revision,
						image: crop.image(),
					}),
				});
				if (!current()) return;
				({ series, revision } = result);
				selected = input.id;
				show(series.find((value) => value.id === selected));
				tell(['系列草稿已保存。', 'Series draft saved.'], 'success');
				editor.querySelector('button[type=submit]')?.focus();
			} catch (error) {
				if (current()) tell(authError(error), 'error');
			} finally {
				saving = false;
				save.disabled = create.disabled = false;
			}
		});
	}

	show(series.find((item) => item.id === selected) || null);
}

function cropEditor(item, tell) {
	const panel = el('div', '', 'series-cover-bar');
	const media = el('div', '', 'series-cover-bar__media');
	const preview = el('img');
	preview.alt = '';
	const src = coverSrc(item);
	if (src) preview.src = src;
	else preview.hidden = true;
	const canvas = el('canvas');
	canvas.width = 352;
	canvas.height = 440;
	canvas.hidden = true;
	canvas.setAttribute('role', 'img');
	canvas.setAttribute('aria-label', locale() === 'en' ? 'Cropped cover preview' : '裁剪后的封面预览');
	media.append(preview, canvas);

	const context = canvas.getContext('2d', { alpha: false });
	const controlsWrap = el('div', '', 'series-cover-bar__controls');
	const pickerWrap = el('div', '', 'file-picker');
	const trigger = el('label', '', 'file-picker__trigger');
	const input = el('input', '', 'file-picker__input');
	input.type = 'file';
	input.accept = 'image/jpeg,image/png,image/webp';
	trigger.append(icon('upload'), el('span', ['选取封面图片', 'Choose cover image']), input);
	const fileName = el('span', ['未选择新图片', 'No new file chosen'], 'file-picker__name');
	pickerWrap.append(trigger, fileName);

	const adjust = el('fieldset', '', 'series-crop__sliders');
	adjust.hidden = true;
	adjust.append(el('legend', ['裁剪构图', 'Cover framing']));
	const slider = (label, min, max, value) => {
		const control = el('input');
		control.type = 'range';
		Object.assign(control, { min, max, value });
		adjust.append(field(label, control));
		return control;
	};
	const zoom = slider(['缩放', 'Zoom'], 100, 250, 100);
	const x = slider(['左右取景', 'Horizontal position'], 0, 100, 50);
	const y = slider(['上下取景', 'Vertical position'], 0, 100, 50);
	let source;
	let loading = 0;
	function draw() {
		if (!source || !context) return;
		const { naturalWidth: w, naturalHeight: h } = source;
		const scale = (Math.max(canvas.width / w, canvas.height / h) * Number(zoom.value)) / 100;
		const width = canvas.width / scale,
			height = canvas.height / scale;
		context.fillStyle = '#0b0f17';
		context.fillRect(0, 0, canvas.width, canvas.height);
		context.drawImage(
			source,
			((w - width) * Number(x.value)) / 100,
			((h - height) * Number(y.value)) / 100,
			width,
			height,
			0,
			0,
			canvas.width,
			canvas.height,
		);
	}
	input.addEventListener('change', async () => {
		const version = ++loading,
			file = input.files[0];
		if (!file) return;
		try {
			if (
				file.size > 16 * 1024 * 1024 ||
				!context ||
				!['image/jpeg', 'image/png', 'image/webp'].includes(file.type)
			)
				throw new Error();
			const reader = new FileReader();
			const image = new Image();
			image.src = await new Promise((resolve, reject) => {
				reader.onload = () => resolve(reader.result);
				reader.onerror = reject;
				reader.readAsDataURL(file);
			});
			await image.decode();
			if (loading !== version) return;
			source = image;
			fileName.textContent = file.name;
			zoom.value = '100';
			x.value = y.value = '50';
			canvas.hidden = adjust.hidden = false;
			preview.hidden = true;
			draw();
		} catch {
			if (loading === version)
				tell(['无法打开图片，请选择 16 MB 以内的 JPEG、PNG 或 WebP。', 'Choose a JPEG, PNG, or WebP up to 16 MB.'], 'error');
		}
	});
	adjust.addEventListener('input', draw);
	controlsWrap.append(
		pickerWrap,
		el(
			'p',
			[
				'封面比例为 4∶5。保存时自动压缩上传公开缩略图，原图留在本地。',
				'4:5 aspect ratio. Saving uploads a compressed public thumbnail; the original stays on your device.',
			],
			'record-meta',
		),
		adjust,
	);
	panel.append(media, controlsWrap);
	return {
		panel,
		image() {
			if (!source) return undefined;
			for (const quality of [0.84, 0.72, 0.56]) {
				const data = canvas.toDataURL('image/webp', quality);
				if (data.startsWith('data:image/webp;base64,') && data.length <= 87407) return data;
			}
			throw new Error(
				locale() === 'en'
					? 'Could not create a WebP cover under 64 KB.'
					: '无法生成 64 KB 以内的 WebP 封面。',
			);
		},
	};
}
