export const SESSION_COOKIE = '__Host-telysta-session';
export const REFRESH_COOKIE = '__Host-telysta-refresh';
export const LIBRARY_SESSION_COOKIE = '__Secure-telysta-library';

export function readSessionCookie(headers: string | null, name: string): string | null {
	const values = headers?.split(';').map(value => value.trim()).filter(value => value.startsWith(name + '='));
	if (values?.length !== 1) return null;
	const token = values[0].slice(name.length + 1);
	return /^[a-f0-9]{64}$/.test(token) ? token : null;
}
