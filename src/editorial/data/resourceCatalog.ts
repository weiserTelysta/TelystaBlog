export interface ResourceCover {
	src: string;
	width: number;
	height: number;
	position?: string;
}

export interface ResourceLinkItem {
	title: string;
	description?: string;
	href: string;
	badge?: string;
}

export interface ResourceSectionBlock {
	id: string;
	title: string;
	paragraphs?: string[];
	items?: ResourceLinkItem[];
}

export type ResourceSourceEntry =
	| { title: string; href: string }
	| { prefix: string; links: Array<{ title: string; href: string }> };

export type ResourceDetailContent =
	| {
			kind: 'codex';
			volumes: Array<{
				id: string;
				title: string;
				description: string;
				downloadHref?: string;
				sourceHref?: string;
				translationHref?: string;
				translationLabel?: string;
			}>;
			notes: Array<{ id: string; title: string; paragraphs: string[] }>;
			sources: ResourceSourceEntry[];
	  }
	| {
			kind: 'collection';
			sections: ResourceSectionBlock[];
			sources?: ResourceSourceEntry[];
	  };

export interface ResourceCatalogItem {
	slug: string;
	title: string;
	subtitle?: string;
	description: string;
	year: string;
	dateLabel?: string;
	format?: string;
	cover?: ResourceCover;
	category: string;
	series?: string;
	tags: string[];
	updatedAt: string;
	detailContent: ResourceDetailContent;
}

export function getResourceMetadata(resource: ResourceCatalogItem) {
	return [resource.category, resource.dateLabel ?? `${resource.year} 年`, resource.format].filter(Boolean).join(' · ');
}
