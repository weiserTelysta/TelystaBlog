import type { EditorialSeries } from './editorialContent';

export function seriesDetailPages(all: EditorialSeries[]) {
	return all.map((series) => ({
		series,
		relatedSeries: all.filter((other) => other.id !== series.id && other.category === series.category),
		otherSeries: all.filter((other) => other.id !== series.id).slice(0, 4),
	}));
}
