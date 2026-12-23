export const archiveIds = { quintessence: 'quintessence' } as const;

export const archiveThreadTargets = {
	quintessence: { path: '/resources/quintessence/', title: '元素法典 · 背景与保存说明' },
	quintessence__1: { path: '/resources/quintessence/1/', title: '元素法典 · 第一卷' },
	'quintessence__1-5': { path: '/resources/quintessence/1-5/', title: '元素法典 · 第一点五卷' },
	quintessence__2: { path: '/resources/quintessence/2/', title: '元素法典 · 第二卷' },
	'quintessence__2-5': { path: '/resources/quintessence/2-5/', title: '元素法典 · 第二点五卷' },
} as const;

export type ArchiveThreadId = keyof typeof archiveThreadTargets;

export function archiveThreadId(archiveId: string, volumeId?: string) {
	return volumeId ? `${archiveId}__${volumeId}` : archiveId;
}

export function archiveHref(archiveId: string, volumeId?: string) {
	const index = `/resources/${archiveId}/`;
	return volumeId ? `${index}${volumeId}/` : index;
}

export function resourceThreadPath(threadId: string) {
	return (archiveThreadTargets as Record<string, { path: string }>)[threadId]?.path ?? null;
}
