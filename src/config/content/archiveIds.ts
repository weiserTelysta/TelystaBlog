export const archiveIds = { quintessence: 'quintessence' } as const;

export function archiveHref(archiveId: string, volumeId?: string) {
	const index = `/resources/${archiveId}/`;
	return volumeId ? `${index}${volumeId}/` : index;
}
