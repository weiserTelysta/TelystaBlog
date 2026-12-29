export interface LightboxPlate {
	src: string;
	thumbSrc?: string;
	originalHref: string;
	originalFormat: string;
	width: number;
	height: number;
	alt: string;
}

export interface LightboxEntry {
	id: string;
	title: string;
	coverSrc: string;
	pixelArt?: boolean;
	plates: LightboxPlate[];
}

export interface SlideItem {
	src: string;
	msrc?: string;
	element?: HTMLElement;
	width: number;
	height: number;
	alt: string;
	title: string;
	originalHref: string;
	originalFormat: string;
	pixelArt?: boolean;
}
