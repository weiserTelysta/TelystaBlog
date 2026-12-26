import { ask, bind, button, el, field, icon, renderPagination, word } from './ui.js';
import { authError } from './auth-copy.js';

const CLC_CLASSES = [
	['', ['未指定大类', 'Unspecified']],
	['A', ['A · 马克思主义、列宁主义、毛泽东思想、邓小平理论', 'A · Marxism & Philosophy']],
	['B', ['B · 哲学、宗教', 'B · Philosophy & Religion']],
	['C', ['C · 社会科学总论', 'C · Social Sciences']],
	['D', ['D · 政治、法律', 'D · Politics & Law']],
	['E', ['E · 军事', 'E · Military']],
	['F', ['F · 经济', 'F · Economics']],
	['G', ['G · 文化、科学、教育、体育', 'G · Culture & Education']],
	['H', ['H · 语言、文字', 'H · Language & Linguistics']],
	['I', ['I · 文学', 'I · Literature']],
	['J', ['J · 艺术', 'J · Arts']],
	['K', ['K · 历史、地理', 'K · History & Geography']],
	['N', ['N · 自然科学总论', 'N · Natural Sciences']],
	['O', ['O · 数理科学和化学', 'O · Mathematics, Physics & Chemistry']],
	['P', ['P · 天文学、地球科学', 'P · Astronomy & Earth Sciences']],
	['Q', ['Q · 生物科学', 'Q · Biology']],
	['R', ['R · 医药、卫生', 'R · Medicine & Health']],
	['S', ['S · 农业科学', 'S · Agriculture']],
	['T', ['T · 工业技术', 'T · Industrial Technology']],
	['U', ['U · 交通运输', 'U · Transportation']],
	['V', ['V · 航空、航天', 'V · Aeronautics & Astronautics']],
	['X', ['X · 环境科学、安全科学', 'X · Environmental Science']],
	['Z', ['Z · 综合性图书', 'Z · General Works']],
];

const EBOOK_EXTENSIONS = new Set(['pdf', 'epub', 'mobi', 'azw3']);

async function computeSha256(file) {
	if (!crypto?.subtle) return '';
	const buffer = await file.arrayBuffer();
	const digest = await crypto.subtle.digest('SHA-256', buffer);
	return Array.from(new Uint8Array(digest), (byte) => byte.toString(16).padStart(2, '0')).join('');
}

function stripExtension(filename) {
	return filename.replace(/\.[^.]+$/, '').trim();
}

function buildSelect(options, value = '') {
	const select = el('select');
	for (const [val, label] of options) {
		const option = el('option', label);
		option.value = val;
		select.append(option);
	}
	select.value = value;
	return select;
}

export function openEbookUploadDialog(context, { onUploaded } = {}) {
	const dialog = el('dialog', '', 'console-confirm ebook-upload-dialog');
	const heading = el('h2', ['上传电子书至待入库队列', 'Upload ebook to ingest queue']);
	heading.id = 'ebook-upload-heading';
	dialog.setAttribute('aria-labelledby', heading.id);

	const form = el('form', '', 'ebook-upload-form');
	const dropzone = el('label', '', 'ebook-dropzone');
	const fileInput = el('input');
	fileInput.type = 'file';
	fileInput.accept = '.pdf,.epub,.mobi,.azw3';
	fileInput.required = true;
	const dropIcon = el('span', '', 'ebook-dropzone__icon');
	dropIcon.append(icon('upload'));
	const dropTitle = el('strong', ['选择或拖拽电子书文件', 'Choose or drop an ebook file']);
	const dropMeta = el('span', ['支持 PDF / EPUB / MOBI / AZW3，单个最大 90 MB，将自动计算 SHA-256 与固定 WEISER 书号。', 'Supports PDF / EPUB / MOBI / AZW3 up to 90 MB. Automatically computes SHA-256 & permanent WEISER ID.'], 'field-help');
	const fileBadge = el('div', '', 'ebook-file-summary');
	fileBadge.hidden = true;
	dropzone.append(fileInput, dropIcon, dropTitle, dropMeta, fileBadge);

	let selectedFile = null;
	let computedSha256 = '';
	let computedBookId = '';
	let computedFormat = '';
	let hashVersion = 0;

	const titleInput = el('input');
	titleInput.required = true;
	titleInput.maxLength = 300;
	bind(titleInput, ['例如：反杜林论', 'e.g. Anti-Dühring'], 'placeholder');

	const authorsInput = el('input');
	authorsInput.maxLength = 240;
	bind(authorsInput, ['多位作者用顿号「、」分隔', 'Separate multiple authors with 、'], 'placeholder');

	const clcClassSelect = buildSelect(CLC_CLASSES, '');
	const clcCodeInput = el('input');
	clcCodeInput.maxLength = 80;
	bind(clcCodeInput, ['例如：A1 / K27 中华人民共和国史', 'e.g. K27 History'], 'placeholder');

	const publisherInput = el('input');
	publisherInput.maxLength = 160;

	const yearInput = el('input');
	yearInput.maxLength = 20;
	bind(yearInput, ['例如：2021', 'e.g. 2021'], 'placeholder');

	const accessSelect = buildSelect([
		['public', ['公开书目（需正式用户权限阅览）', 'Public catalog (member read/download)']],
		['protected', ['受保护书目（不进公开目录，仅独立授权可见）', 'Protected (private stub, explicit grant only)']],
	], 'public');

	const descriptionInput = el('textarea');
	descriptionInput.rows = 2;
	descriptionInput.maxLength = 2000;
	bind(descriptionInput, ['简短介绍或编目备注（选填）', 'Short description or cataloging notes (optional)'], 'placeholder');

	const grid = el('div', '', 'ebook-upload-grid');
	const descField = field(['简介 / 编目备注', 'Description / notes'], descriptionInput);
	descField.classList.add('ebook-upload-grid__full');
	grid.append(
		field(['书名', 'Book title'], titleInput),
		field(['作者／编者', 'Authors / editors'], authorsInput),
		field(['中图法大类', 'CLC class'], clcClassSelect),
		field(['细类号与分类名', 'CLC subcode & name'], clcCodeInput),
		field(['出版社', 'Publisher'], publisherInput),
		field(['出版年份', 'Publication year'], yearInput),
		field(['访问范围', 'Access tier'], accessSelect),
		descField,
	);

	const status = el('p', '', 'field-help ebook-upload-status');
	status.setAttribute('role', 'status');

	const actions = el('div', '', 'dialog-actions');
	const cancel = button(['取消', 'Cancel'], () => dialog.close(), 'secondary');
	const submit = button(['上传并登记编目', 'Upload & catalog'], null, 'primary');
	submit.type = 'submit';
	actions.append(cancel, submit);

	async function inspectFile(file) {
		selectedFile = file || null;
		computedSha256 = '';
		computedBookId = '';
		computedFormat = '';
		if (!file) {
			fileBadge.hidden = true;
			return;
		}
		const ext = (file.name.split('.').pop() || '').toLowerCase();
		if (!EBOOK_EXTENSIONS.has(ext)) {
			selectedFile = null;
			fileInput.value = '';
			fileBadge.hidden = true;
			context.tell(['仅支持 PDF、EPUB、MOBI、AZW3 电子书文件。', 'Only PDF, EPUB, MOBI, and AZW3 files are supported.'], 'error');
			return;
		}
		if (file.size > 90 * 1048576) {
			selectedFile = null;
			fileInput.value = '';
			fileBadge.hidden = true;
			context.tell(['单个电子书不能超过 90 MB。', 'Files must be 90 MB or smaller.'], 'error');
			return;
		}
		computedFormat = ext.toUpperCase();
		if (!titleInput.value.trim()) titleInput.value = stripExtension(file.name);
		fileBadge.hidden = false;
		fileBadge.textContent = `${file.name} · ${(file.size / 1048576).toFixed(2)} MB · ${computedFormat} · 正在计算 SHA-256…`;
		const ticket = ++hashVersion;
		try {
			const digest = await computeSha256(file);
			if (ticket !== hashVersion || !dialog.isConnected) return;
			computedSha256 = digest;
			computedBookId = digest ? `WEISER${digest.slice(0, 12)}` : '';
			fileBadge.textContent = `${file.name} · ${(file.size / 1048576).toFixed(2)} MB · ${computedFormat}${computedBookId ? ` · 预分配书号 ${computedBookId}` : ''}`;
		} catch {
			if (ticket === hashVersion) {
				fileBadge.textContent = `${file.name} · ${(file.size / 1048576).toFixed(2)} MB · ${computedFormat}`;
			}
		}
	}

	fileInput.addEventListener('change', () => {
		void inspectFile(fileInput.files?.[0]);
	});
	dropzone.addEventListener('dragover', (event) => {
		event.preventDefault();
		dropzone.classList.add('is-dragover');
	});
	dropzone.addEventListener('dragleave', () => dropzone.classList.remove('is-dragover'));
	dropzone.addEventListener('drop', (event) => {
		event.preventDefault();
		dropzone.classList.remove('is-dragover');
		const dropped = event.dataTransfer?.files?.[0];
		if (!dropped) return;
		try {
			const dt = new DataTransfer();
			dt.items.add(dropped);
			fileInput.files = dt.files;
		} catch {}
		void inspectFile(dropped);
	});

	let busy = false;
	form.addEventListener('submit', async (event) => {
		event.preventDefault();
		if (busy || !selectedFile) return;
		if (!form.reportValidity()) return;
		busy = true;
		submit.disabled = cancel.disabled = true;
		bind(status, ['正在上传原文件至 R2 私有待入库区…', 'Uploading file to private R2 ingest staging…']);
		try {
			const fileBytes = await selectedFile.arrayBuffer();
			const uploaded = await context.api('uploads?filename=' + encodeURIComponent(selectedFile.name), {
				method: 'PUT',
				headers: {
					'Content-Type': selectedFile.type || 'application/octet-stream',
				},
				body: fileBytes,
			});
			bind(status, ['正在保存编目元数据…', 'Saving cataloging metadata…']);
			await context.api('uploads/' + encodeURIComponent(uploaded.id), {
				method: 'PATCH',
				body: JSON.stringify({
					metadata: {
						title: titleInput.value.trim(),
						authors: authorsInput.value
							.split(/[、,，]/)
							.map((v) => v.trim())
							.filter(Boolean),
						description: descriptionInput.value.trim(),
						clcClass: clcClassSelect.value || undefined,
						clcCode: clcCodeInput.value.trim() || undefined,
						publisher: publisherInput.value.trim() || undefined,
						publicationYear: yearInput.value.trim() || undefined,
						access: accessSelect.value,
						sha256: computedSha256 || undefined,
						bookId: computedBookId || undefined,
						format: computedFormat || undefined,
					},
				}),
			});
			dialog.close();
			context.tell(
				computedBookId
					? [`已上传至待入库队列（${computedBookId}）。`, `Uploaded to ingest queue (${computedBookId}).`]
					: ['电子书已上传至待入库队列。', 'Ebook uploaded to ingest queue.'],
				'success',
			);
			await onUploaded?.();
		} catch (error) {
			bind(status, authError(error));
		} finally {
			busy = false;
			submit.disabled = cancel.disabled = false;
		}
	});

	form.append(dropzone, grid, status, actions);
	dialog.append(heading, form);
	dialog.addEventListener('cancel', (event) => {
		if (busy) event.preventDefault();
	});
	dialog.addEventListener('close', () => dialog.remove());
	document.body.append(dialog);
	dialog.showModal();
}

function openEditMetadataDialog(context, record, metadata, onSaved) {
	const dialog = el('dialog', '', 'console-confirm ebook-upload-dialog');
	const heading = el('h2', ['编辑待入库编目资料', 'Edit queued ebook metadata']);
	heading.id = 'ebook-edit-heading';
	dialog.setAttribute('aria-labelledby', heading.id);

	const form = el('form', '', 'ebook-upload-form');
	const titleInput = el('input');
	titleInput.required = true;
	titleInput.maxLength = 300;
	titleInput.value = metadata.title || stripExtension(record.filename);

	const authorsInput = el('input');
	authorsInput.maxLength = 240;
	authorsInput.value = (metadata.authors || []).join('、');

	const clcClassSelect = buildSelect(CLC_CLASSES, metadata.clcClass || '');
	const clcCodeInput = el('input');
	clcCodeInput.maxLength = 80;
	clcCodeInput.value = metadata.clcCode || '';

	const publisherInput = el('input');
	publisherInput.maxLength = 160;
	publisherInput.value = metadata.publisher || '';

	const yearInput = el('input');
	yearInput.maxLength = 20;
	yearInput.value = metadata.publicationYear || '';

	const accessSelect = buildSelect([
		['public', ['公开书目', 'Public catalog']],
		['protected', ['受保护书目', 'Protected']],
	], metadata.access === 'protected' ? 'protected' : 'public');

	const descriptionInput = el('textarea');
	descriptionInput.rows = 3;
	descriptionInput.maxLength = 2000;
	descriptionInput.value = metadata.description || '';

	const grid = el('div', '', 'ebook-upload-grid');
	const descField = field(['简介 / 编目备注', 'Description / notes'], descriptionInput);
	descField.classList.add('ebook-upload-grid__full');
	grid.append(
		field(['书名', 'Book title'], titleInput),
		field(['作者／编者', 'Authors / editors'], authorsInput),
		field(['中图法大类', 'CLC class'], clcClassSelect),
		field(['细类号与分类名', 'CLC subcode & name'], clcCodeInput),
		field(['出版社', 'Publisher'], publisherInput),
		field(['出版年份', 'Publication year'], yearInput),
		field(['访问范围', 'Access tier'], accessSelect),
		descField,
	);

	const actions = el('div', '', 'dialog-actions');
	const cancel = button(['取消', 'Cancel'], () => dialog.close(), 'secondary');
	const save = button(['保存编目', 'Save metadata'], null, 'primary');
	save.type = 'submit';
	actions.append(cancel, save);

	form.addEventListener('submit', async (event) => {
		event.preventDefault();
		if (!form.reportValidity()) return;
		save.disabled = cancel.disabled = true;
		try {
			await context.api('uploads/' + encodeURIComponent(record.id), {
				method: 'PATCH',
				body: JSON.stringify({
					metadata: {
						title: titleInput.value.trim(),
						authors: authorsInput.value
							.split(/[、,，]/)
							.map((v) => v.trim())
							.filter(Boolean),
						description: descriptionInput.value.trim(),
						clcClass: clcClassSelect.value || undefined,
						clcCode: clcCodeInput.value.trim() || undefined,
						publisher: publisherInput.value.trim() || undefined,
						publicationYear: yearInput.value.trim() || undefined,
						access: accessSelect.value,
						sha256: metadata.sha256 || undefined,
						bookId: metadata.bookId || undefined,
						format: metadata.format || undefined,
					},
				}),
			});
			dialog.close();
			context.tell(['编目信息已更新。', 'Catalog metadata updated.'], 'success');
			await onSaved?.();
		} catch (error) {
			context.tell(authError(error), 'error');
		} finally {
			save.disabled = cancel.disabled = false;
		}
	});

	form.append(grid, actions);
	dialog.append(heading, form);
	dialog.addEventListener('close', () => dialog.remove());
	document.body.append(dialog);
	dialog.showModal();
}

export async function renderLibraryQueue(container, context, { onCountChange } = {}) {
	container.replaceChildren(el('p', ['正在读取待入库队列…', 'Loading ingest queue…'], 'loading-state'));
	const records = await context.api('uploads');
	if (!context.current()) return;
	onCountChange?.(records.length);

	const states = {
		pending: ['待核验', 'Pending'],
		approved: ['已核验', 'Approved'],
		rejected: ['已退回', 'Returned'],
	};
	let page = 1;
	const pageSize = 10;

	function renderQueuePage() {
		const list = el('ul', '', 'records library-queue-list');
		const slice = records.slice((page - 1) * pageSize, page * pageSize);
		for (const record of slice) {
			const row = el('li');
			let metadata = {};
			try {
				metadata = JSON.parse(record.metadata || '{}');
			} catch {}
			const copy = el('div', '', 'library-queue-item__info');
			const head = el('div', '', 'user-row-head');
			head.append(el('span', metadata.title || record.filename, 'record-title'));
			if (metadata.bookId) head.append(el('span', metadata.bookId, 'status-badge'));
			if (metadata.access === 'protected') {
				head.append(el('span', ['受保护', 'Protected'], 'status-badge status-badge--warn'));
			}
			const stateBadge = el(
				'span',
				states[record.review_state] || states.pending,
				record.review_state === 'approved'
					? 'status-badge status-badge--ok'
					: record.review_state === 'rejected'
						? 'status-badge status-badge--danger'
						: 'status-badge',
			);
			head.append(stateBadge);

			const parts = [
				`${(record.bytes / 1048576).toFixed(1)} MB`,
				metadata.format || (record.filename.split('.').pop() || '').toUpperCase(),
			];
			if (metadata.authors?.length) parts.push(metadata.authors.join('、'));
			if (metadata.clcCode || metadata.clcClass) parts.push(`中图 ${metadata.clcCode || metadata.clcClass}`);
			if (metadata.publisher) parts.push(metadata.publisher);
			copy.append(head, el('span', parts.filter(Boolean).join(' · '), 'record-meta'));

			const controls = el('div', '', 'record-actions');
			const download = el('a', '', 'button-link');
			download.href = './api/uploads/' + record.id + '/content';
			download.append(icon('download'), el('span', ['下载原文件', 'Download']));
			controls.append(download);

			if (record.owner_id === context.user.id || context.user.role === 'admin') {
				controls.append(
					button(
						['编辑编目', 'Edit'],
						() => openEditMetadataDialog(context, record, metadata, () => renderLibraryQueue(container, context, { onCountChange })),
						'secondary',
					),
				);
			}
			if (context.user.role === 'admin' || (context.user.role === 'superuser' && record.owner_id !== context.user.id)) {
				const nextState = record.review_state === 'approved' ? 'rejected' : 'approved';
				const label = nextState === 'approved' ? ['标记通过', 'Approve'] : ['退回', 'Return'];
				controls.append(
					button(
						label,
						async () => {
							const self = record.owner_id === context.user.id;
							const ok = await ask(
								self
									? ['确认自审此待入库电子书？通过后不会直接公开，仍需合并进正式书目与网关。', 'Confirm self-review? Approval stages the book for catalog ingest without publishing immediately.']
									: ['确认更新核验状态？', 'Update verification status?'],
							);
							if (!ok) return;
							try {
								await context.api('uploads/' + record.id, {
									method: 'PATCH',
									body: JSON.stringify({ review: nextState, overrideSelfReview: self }),
								});
								context.tell(['状态已更新。', 'Status updated.'], 'success');
								await renderLibraryQueue(container, context, { onCountChange });
							} catch (error) {
								context.tell(authError(error), 'error');
							}
						},
						nextState === 'rejected' ? 'danger-button' : 'secondary',
					),
				);
			}
			row.append(copy, controls);
			list.append(row);
		}
		if (!records.length) {
			list.append(
				el('li', ['待入库队列为空。点击右上角「上传电子书」即可直传 R2 并自动分配 WEISER 书号。', 'Ingest queue is empty. Click "Upload ebook" above to upload to R2 and pre-assign a WEISER ID.'], 'empty'),
			);
		}
		const pager = records.length > pageSize
			? renderPagination({
					page,
					total: records.length,
					pageSize,
					pageSizeOptions: [],
					ariaLabel: ['待入库队列分页', 'Ingest queue pagination'],
					onChange: (next) => {
						page = next;
						renderQueuePage();
					},
				})
			: null;
		container.replaceChildren(...(pager ? [list, pager] : [list]));
	}
	renderQueuePage();
}
