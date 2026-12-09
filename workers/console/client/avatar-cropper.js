import Cropper from 'cropperjs';
import { button, el, icon, locale } from './ui.js';

const MAX_SOURCE_BYTES = 10 * 1024 * 1024;
const MAX_UPLOAD_BYTES = 2 * 1024 * 1024;
const OUTPUT_SIZE = 256;

const copy = {
	zh: {
		title: '裁切个人头像',
		hint: '拖动图片调整位置，滚轮或下方按钮可缩放。输出为 256×256，上传后自动覆盖旧头像。',
		preview: '预览',
		zoomIn: '放大',
		zoomOut: '缩小',
		rotate: '旋转 90°',
		reset: '重置',
		cancel: '取消',
		save: '裁切并上传',
		uploading: '正在上传…',
		tooLarge: '原图不能超过 10 MB，请换一张较小的图片。',
		invalidType: '请选择 PNG、JPEG 或 WebP 格式的图片。',
		exportFailed: '图片裁切失败，请重试。'
	},
	en: {
		title: 'Crop avatar',
		hint: 'Drag to frame and zoom to adjust. Exported at 256×256 and replaces your previous avatar.',
		preview: 'Preview',
		zoomIn: 'Zoom in',
		zoomOut: 'Zoom out',
		rotate: 'Rotate 90°',
		reset: 'Reset',
		cancel: 'Cancel',
		save: 'Crop and upload',
		uploading: 'Uploading…',
		tooLarge: 'Source image must be under 10 MB.',
		invalidType: 'Choose a PNG, JPEG or WebP image.',
		exportFailed: 'Could not crop this image. Try another file.'
	}
};

function canvasToBlob(canvas, type, quality) {
	return new Promise((resolve) => canvas.toBlob(resolve, type, quality));
}

export async function openAvatarCropper(file, { onUpload }) {
	const t = copy[locale()] || copy.zh;
	if (!file) return null;
	if (file.size > MAX_SOURCE_BYTES) throw new Error(t.tooLarge);
	const allowedTypes = new Set(['image/png', 'image/jpeg', 'image/webp']);
	if (file.type && !allowedTypes.has(file.type)) {
		throw new Error(t.invalidType);
	}

	const objectUrl = URL.createObjectURL(file);
	const dialog = el('dialog', '', 'avatar-crop-dialog');
	dialog.setAttribute('aria-label', t.title);

	const head = el('div', '', 'avatar-crop-head');
	const title = el('h2', t.title);
	const closeBtn = button('', () => finish(null), 'icon-button');
	closeBtn.append(icon('close'));
	closeBtn.setAttribute('aria-label', t.cancel);
	head.append(title, closeBtn);

	const hint = el('p', t.hint, 'field-help avatar-crop-hint');
	const status = el('p', '', 'field-error avatar-crop-error');
	status.setAttribute('role', 'alert');

	const body = el('div', '', 'avatar-crop-body');
	const stage = el('div', '', 'avatar-crop-stage');
	const img = document.createElement('img');
	img.src = objectUrl;
	img.alt = '';
	stage.append(img);

	const aside = el('div', '', 'avatar-crop-aside');
	const previewBox = el('div', '', 'avatar-crop-preview');
	const previewLabel = el('span', t.preview, 'field-help');
	aside.append(previewBox, previewLabel);
	body.append(stage, aside);

	const tools = el('div', '', 'avatar-crop-tools');
	let cropper = null;
	const zoomInBtn = button(t.zoomIn, () => cropper?.zoom(0.15));
	const zoomOutBtn = button(t.zoomOut, () => cropper?.zoom(-0.15));
	const rotateBtn = button(t.rotate, () => cropper?.rotate(90));
	const resetBtn = button(t.reset, () => cropper?.reset());
	tools.append(zoomInBtn, zoomOutBtn, rotateBtn, resetBtn);

	const actions = el('div', '', 'avatar-crop-actions');
	const cancelBtn = button(t.cancel, () => finish(null));
	const saveBtn = button(t.save, () => void submit(), 'primary');
	actions.append(cancelBtn, saveBtn);

	dialog.append(head, hint, body, tools, status, actions);
	document.body.append(dialog);

	let settled = false;
	let resolvePromise;
	const promise = new Promise((resolve) => {
		resolvePromise = resolve;
	});

	function cleanup() {
		if (cropper) {
			cropper.destroy();
			cropper = null;
		}
		URL.revokeObjectURL(objectUrl);
		if (dialog.open) dialog.close();
		dialog.remove();
	}

	function finish(value) {
		if (settled) return;
		settled = true;
		cleanup();
		resolvePromise(value);
	}

	dialog.addEventListener('cancel', (event) => {
		event.preventDefault();
		if (!saveBtn.disabled) finish(null);
	});
	dialog.addEventListener('click', (event) => {
		if (saveBtn.disabled) return;
		const rect = dialog.getBoundingClientRect();
		if (
			event.target === dialog &&
			(event.clientX < rect.left ||
				event.clientX > rect.right ||
				event.clientY < rect.top ||
				event.clientY > rect.bottom)
		) {
			finish(null);
		}
	});

	async function submit() {
		if (!cropper || saveBtn.disabled) return;
		status.textContent = '';
		saveBtn.disabled = true;
		cancelBtn.disabled = true;
		closeBtn.disabled = true;
		saveBtn.textContent = t.uploading;
		try {
			const canvas = cropper.getCroppedCanvas({
				width: OUTPUT_SIZE,
				height: OUTPUT_SIZE,
				imageSmoothingEnabled: true,
				imageSmoothingQuality: 'high'
			});
			if (!canvas) throw new Error(t.exportFailed);
			let blob = await canvasToBlob(canvas, 'image/webp', 0.86);
			if (!blob || blob.type !== 'image/webp') {
				blob = await canvasToBlob(canvas, 'image/jpeg', 0.88);
			}
			if (!blob || blob.size < 16) throw new Error(t.exportFailed);
			if (blob.size > MAX_UPLOAD_BYTES) {
				blob = await canvasToBlob(canvas, 'image/jpeg', 0.72);
			}
			if (!blob || blob.size > MAX_UPLOAD_BYTES) throw new Error(t.exportFailed);
			const result = await onUpload(blob);
			finish(result);
		} catch (error) {
			status.textContent = error?.message || t.exportFailed;
			saveBtn.disabled = false;
			cancelBtn.disabled = false;
			closeBtn.disabled = false;
			saveBtn.textContent = t.save;
		}
	}

	dialog.showModal();
	img.addEventListener(
		'load',
		() => {
			if (settled) return;
			cropper = new Cropper(img, {
				aspectRatio: 1,
				viewMode: 1,
				dragMode: 'move',
				autoCropArea: 0.88,
				checkOrientation: false,
				checkCrossOrigin: false,
				restore: false,
				guides: true,
				center: true,
				highlight: false,
				background: false,
				cropBoxMovable: true,
				cropBoxResizable: true,
				toggleDragModeOnDblclick: false,
				preview: previewBox
			});
		},
		{ once: true }
	);
	img.addEventListener(
		'error',
		() => {
			status.textContent = t.invalidType;
			saveBtn.disabled = true;
		},
		{ once: true }
	);

	return promise;
}
