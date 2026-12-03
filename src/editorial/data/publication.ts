import { postHref } from '@site/lib/postLinks.mjs';

export const publicFrontend = process.env.TELYSTA_PUBLIC_FRONTEND === '1';

export function essayHref(id: string): string {
	return publicFrontend ? postHref(id) : `/essays/${id}`;
}
