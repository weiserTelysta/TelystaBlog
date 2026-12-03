import { postHref } from '@site/lib/postLinks.mjs';

export const publicFrontend = import.meta.env.PUBLIC_TELYSTA_DESIGN_LAB !== true;

export function essayHref(id: string): string {
	return publicFrontend ? postHref(id) : `/essays/${id}`;
}
