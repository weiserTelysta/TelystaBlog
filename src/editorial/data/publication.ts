import { postHref } from '@site/lib/postLinks.mjs';

export const publicFrontend = true;

export function essayHref(id: string): string {
	return postHref(id);
}
