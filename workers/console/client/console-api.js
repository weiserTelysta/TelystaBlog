import { ensureSiteSession } from '../../../shared/sessionClient';

export function createConsoleApi({ session, expired }) {
	return async (path, options = {}) => {
		const requestSession = session();
		const headers = new Headers(options.headers);
		if (options.body && !headers.has('Content-Type')) headers.set('Content-Type', 'application/json');
		const send = async () => {
			const response = await fetch('./api/' + path, {
				credentials: 'same-origin',
				cache: 'no-store',
				...options,
				headers,
			});
			const data = response.status === 204 ? {} : await response.json().catch(() => null);
			return { response, data };
		};
		let { response, data } = await send();
		if (response.ok && path === 'auth/session' && data?.refreshAvailable) {
			data = { ...data, ...await ensureSiteSession() };
		} else if (response.status === 401 && data?.code === 'SESSION_REQUIRED' && requestSession) {
			const current = await ensureSiteSession();
			options.signal?.throwIfAborted();
			if (current.user?.id === requestSession.id && session() === requestSession) {
				({ response, data } = await send());
			}
		}
		if (response.ok && data && typeof data === 'object') return data;

		const error = new Error(data?.error || '操作暂时不可用。');
		error.code = data?.code || (response.ok ? 'HTTP_503' : 'HTTP_' + response.status);
		error.field = data?.field;
		error.status = response.status;

		if (response.status === 401 && requestSession && session() === requestSession && !path.startsWith('auth/')) {
			expired();
		}
		throw error;
	};
}
