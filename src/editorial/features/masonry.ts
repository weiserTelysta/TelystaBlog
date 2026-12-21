// Numeric coordinates are percentages of the grid's inline size (1cqw).
// Calculate every breakpoint from the same ordered sequence before first paint.
export function masonry(ratios: number[]) {
	const cards = ratios.map(() => [] as string[]);
	const grid: string[] = [];
	for (let count = 1; count <= 5; count++) {
		const gap = count <= 2 ? 1.7 : 0.95;
		const width = (100 - (count - 1) * gap) / count;
		const columns = Array<number>(count).fill(0);
		ratios.forEach((ratio, i) => {
			const y = Math.min(...columns);
			const column = columns.indexOf(y);
			cards[i].push(`--x${count}:${(column * (width+gap)).toFixed(4)}cqw;--y${count}:${y.toFixed(4)}cqw`);
			columns[column] += width / (ratio > 0 ? ratio : 1) + gap;
		});
		grid.push(`--w${count}:${width.toFixed(4)}cqw;--h${count}:${Math.max(0,Math.max(...columns)-gap).toFixed(4)}cqw`);
	}
	return { grid: grid.join(';'), cards: cards.map(values => values.join(';')) };
}
