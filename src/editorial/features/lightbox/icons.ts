const svgIcon = (d: string) =>
	`<svg width="22" height="22" viewBox="0 0 32 32" aria-hidden="true"><path d="${d}" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"/></svg>`;

export const ICONS = {
	download: svgIcon('M16 6v14m-5-5 5 5 5-5M8 23v3h16v-3'),
	zoomIn: svgIcon('M14.5 6.5a8 8 0 1 0 0 16 8 8 0 0 0 0-16ZM20.5 20.5 26 26M14.5 11.5v6M11.5 14.5h6'),
	zoomOut: svgIcon('M14.5 6.5a8 8 0 1 0 0 16 8 8 0 0 0 0-16ZM20.5 20.5 26 26M11.5 14.5h6'),
	close: svgIcon('m10 10 12 12M22 10 10 22'),
	prev: svgIcon('m19 9-7 7 7 7'),
	next: svgIcon('m13 9 7 7-7 7'),
};
