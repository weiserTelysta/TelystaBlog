import { LINK_EXCHANGE_RESOURCE } from '../../../shared/contracts/linkExchange';

export function mountLinkExchange(root: HTMLElement | null) {
	if (!root) return;
	const form = root.querySelector<HTMLFormElement>('[data-link-request]');
	const requestStatus = root.querySelector<HTMLElement>('[data-link-request-status]');
	const submit = form?.querySelector<HTMLButtonElement>('[type="submit"]');
	let submitted = false;

	for (const trigger of root.querySelectorAll<HTMLButtonElement>('[data-open-link-dialog]')) {
		const dialog = root.ownerDocument.getElementById(trigger.dataset.openLinkDialog ?? '');
		if (!(dialog instanceof HTMLDialogElement) || typeof dialog.showModal !== 'function') continue;
		trigger.hidden = false;
		trigger.addEventListener('click', () => {
			if (dialog.open) return;
			if (dialog.id === 'link-exchange-form' && submitted && form && requestStatus) {
				form.hidden = false;
				requestStatus.textContent = '';
				submitted = false;
			}
			dialog.showModal();
			dialog.querySelector<HTMLElement>('h2')?.focus({ preventScroll: true });
		});
		dialog.addEventListener('close', () => trigger.focus({ preventScroll: true }));
	}

	const copyStatus = root.querySelector<HTMLElement>('[data-link-copy-status]');
	for (const row of root.querySelectorAll<HTMLButtonElement>('[data-copy-link-field]')) {
		row.addEventListener('click', async () => {
			const copied = await copyField(row.dataset.copyLinkField ?? '');
			if (copyStatus) copyStatus.textContent = copied ? `已复制${row.dataset.copyLinkLabel}` : '复制失败，请重试。';
		});
	}

	if (!form || !requestStatus || !submit) return;
	let previousPayload = '';
	let draftId = '';
	form.addEventListener('submit', async (event) => {
		event.preventDefault();
		if (submit.disabled) return;
		const fields = Object.fromEntries(new FormData(form));
		const payload = JSON.stringify(fields);
		if (payload !== previousPayload) {
			previousPayload = payload;
			draftId = crypto.randomUUID();
		}
		submit.disabled = true;
		requestStatus.textContent = '正在提交…';
		try {
			const response = await fetch(`/console/api/${LINK_EXCHANGE_RESOURCE}`, {
				method: 'POST',
				credentials: 'omit',
				headers: { 'Content-Type': 'application/json' },
				body: JSON.stringify({ id: draftId, ...fields }),
				signal: AbortSignal.timeout(15000),
			});
			const data = await response.json().catch(() => null);
			if (!response.ok || data?.submitted !== true) {
				requestStatus.textContent = data?.error || '暂时无法提交，请稍后重试。';
				if (typeof data?.field === 'string') {
					const input = form.elements.namedItem(data.field);
					if (input instanceof HTMLElement) input.focus();
				}
				return;
			}
			submitted = true;
			previousPayload = '';
			form.reset();
			form.hidden = true;
			requestStatus.textContent = '已收到你的友链申请。';
			if (form.closest('dialog')?.open) requestStatus.focus();
		} catch {
			requestStatus.textContent = '暂时无法提交，请稍后重试。';
		} finally {
			submit.disabled = false;
		}
	});
}

async function copyField(value: string): Promise<boolean> {
	try {
		await navigator.clipboard.writeText(value);
		return true;
	} catch {
		// Keep the fallback within the modal so it can receive focus.
		const active = document.activeElement;
		const area = document.createElement('textarea');
		area.value = value;
		area.readOnly = true;
		area.style.cssText = 'position:fixed;inset:0 auto auto 0;opacity:0;';
		(active?.closest('dialog') ?? document.body).append(area);
		area.select();
		try { return document.execCommand('copy'); }
		catch { return false; }
		finally {
			area.remove();
			if (active instanceof HTMLElement) active.focus({ preventScroll: true });
		}
	}
}
