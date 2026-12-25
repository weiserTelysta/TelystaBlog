const HAN_PATTERN = /\p{Script=Han}/u;
const ALLOWED_USERNAME_PATTERN = /^[\p{Script=Han}a-z0-9_-]+$/u;
const ASCII_USERNAME_PATTERN = /^[a-z][a-z0-9_-]{1,23}$/;
const UNSAFE_UNICODE_PATTERN = /[\p{Cc}\p{Cf}\s]/u;

export function normalizeUsername(value: string): string {
	return value.trim().normalize('NFC').replace(/[A-Z]/g, ch => ch.toLowerCase());
}

export function isValidUsername(normalized: string): boolean {
	if (!normalized || UNSAFE_UNICODE_PATTERN.test(normalized)) return false;
	const length = [...normalized].length;
	if (length < 1 || length > 24) return false;
	if (!ALLOWED_USERNAME_PATTERN.test(normalized)) return false;
	if (/^[_-]|[_-]$/.test(normalized)) return false;
	if (/^[0-9_-]+$/.test(normalized)) return false;
	if (HAN_PATTERN.test(normalized)) return true;
	return ASCII_USERNAME_PATTERN.test(normalized);
}
