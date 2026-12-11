const scriptUrl = 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit';
let loading;

export function loadTurnstile() {
	if (window.turnstile?.render) return Promise.resolve(window.turnstile);
	if (!loading) {
		loading = new Promise((resolve, reject) => {
			const script = document.createElement('script');
			const fail = () => {
				clearTimeout(timeout);
				script.remove();
				reject(Object.assign(new Error('Turnstile unavailable'), { code: 'PUBLICATION_TURNSTILE_UNAVAILABLE' }));
			};
			const timeout = setTimeout(fail, 15000);
			script.src = scriptUrl;
			script.addEventListener('error', fail, { once: true });
			script.addEventListener('load', () => {
				if (!window.turnstile?.render) return fail();
				// The SDK rejects ready() for scripts loaded dynamically.
				clearTimeout(timeout);
				resolve(window.turnstile);
			}, { once: true });
			document.head.append(script);
		}).catch(error => {
			loading = undefined;
			throw error;
		});
	}
	return loading;
}
