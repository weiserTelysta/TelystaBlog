export type ReactionKind = 'post' | 'ebook' | 'gallery' | 'resource';
type Reaction = { liked: boolean; count: number };

const storageKey = 'telysta.reaction.id';
const tokenFormat = /^[a-f0-9]{64}$/;
let ephemeralToken: string | undefined;

function browserToken() {
	try {
		const current = localStorage.getItem(storageKey);
		if (current && tokenFormat.test(current)) return current;
		const generated = makeToken();
		localStorage.setItem(storageKey, generated);
		return generated;
	} catch {
		return ephemeralToken ??= makeToken();
	}
}

function makeToken() {
	return Array.from(crypto.getRandomValues(new Uint8Array(32)), byte => byte.toString(16).padStart(2, '0')).join('');
}

export function bindReactionControl(control: HTMLElement, kind: ReactionKind, id: string, signal?: AbortSignal) {
	if (control.dataset.reactionBound) return control;
	control.dataset.reactionBound = 'true';
	const button = control.querySelector('button')!;
	const count = button.querySelector('span')!;
	const status = control.querySelector<HTMLElement>('[role="status"]')!;
	const endpoint = '/console/api/reactions?' + new URLSearchParams({ kind, id });
	const number = new Intl.NumberFormat('zh-CN');
	let state: Reaction | undefined;
	let pending = false;

	function keepStatusInViewport() {
		if (!status.textContent || !status.isConnected) return;
		status.style.translate = '';
		const { left, right } = status.getBoundingClientRect();
		const width = document.documentElement.clientWidth;
		const adjustment = Math.max(8 - left, Math.min(0, width - right - 8));
		if (adjustment) status.style.translate = `${adjustment}px`;
	}

	async function update(liked?: boolean, initial = false) {
		if (pending) return;
		pending = true;
		button.setAttribute('aria-busy', 'true');
		status.textContent = '';
		try {
			const headers = new Headers();
			const write = liked !== undefined;
			if (write) headers.set('Content-Type', 'application/json');
			if (write) headers.set('X-Telysta-Reaction', browserToken());
			else {
				let existing = ephemeralToken;
				try { existing = localStorage.getItem(storageKey) ?? existing; } catch { /* keep the current session token */ }
				if (existing && tokenFormat.test(existing)) headers.set('X-Telysta-Reaction', existing);
			}
			const response = await fetch(endpoint, {
				method: write ? 'PUT' : 'GET', headers, credentials: 'omit', signal,
				body: write ? JSON.stringify({ liked }) : undefined,
			});
			if (!response.ok) throw new Error(String(response.status));
			const result = await response.json() as Reaction;
			if (!Number.isSafeInteger(result.count) || result.count < 0 || typeof result.liked !== 'boolean') throw new Error('Invalid reaction');
			state = result;
			count.textContent = number.format(result.count);
			button.setAttribute('aria-pressed', String(result.liked));
			button.setAttribute('aria-label', `点赞，${number.format(result.count)} 次`);
		} catch (error) {
			if (signal?.aborted) return;
			if (!state) count.textContent = '—';
			button.setAttribute('aria-label', '重试读取点赞');
			// A background count lookup should never obscure the start of a post.
			if (initial && kind === 'post') return;
			status.textContent = '点赞暂时无法更新，请重试。';
			// A write may have made it to the server. The next click reconciles first.
			state = undefined;
			if (error instanceof Error && error.message === '429') status.textContent = '操作过于频繁，请稍后重试。';
			keepStatusInViewport();
		} finally {
			pending = false;
			button.removeAttribute('aria-busy');
		}
	}
	button.addEventListener('click', () => { void update(state ? !state.liked : undefined); }, { signal });
	window.addEventListener('resize', keepStatusInViewport, { signal, passive: true });
	void update(undefined, true);
	return control;
}

export function createReactionControl(kind: ReactionKind, id: string, signal?: AbortSignal) {
	const control = document.createElement('span');
	control.className = 'telysta-reaction';
	control.innerHTML = '<button type="button" class="telysta-reaction__button" aria-pressed="false" aria-label="点赞"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 20.5 4.8 13.6C.1 9.2 6 2.8 10.4 6.3L12 7.6l1.6-1.3c4.4-3.5 10.3 2.9 5.6 7.3Z"/></svg><span aria-hidden="true">·</span></button><span class="telysta-reaction__status" role="status"></span>';
	return bindReactionControl(control, kind, id, signal);
}
