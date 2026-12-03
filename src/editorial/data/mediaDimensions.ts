import dimensions from './media-dimensions.json';

export function getMediaDimensions(collection: keyof typeof dimensions, key: string) {
	const entries: Partial<Record<string, number[]>> = dimensions[collection];
	const [width, height] = entries[key] ?? [];
	return { width, height };
}
