import { expect, test } from '@playwright/test';

test('手记按月独立排版，筛选后不留空月份', async ({page}) => {
	await page.goto('/essays/');
	const groups = page.locator('[data-month-group]:visible');
	const months = await groups.evaluateAll(nodes => nodes.map(node => node.getAttribute('data-month-group')!));
	expect(months.length).toBeGreaterThan(1);
	expect(months).toEqual([...new Set(months)].sort().reverse());
	for (const width of [1320, 390]) {
		await page.setViewportSize({width, height:830});
		const columns = width > 760 ? 2 : 1;
		const layout = await groups.evaluateAll(nodes => nodes.map(node => ({
			key:node.getAttribute('data-month-group'),
			items:[...node.querySelectorAll('li:not([hidden])')].map(item => {
				const {x,y} = item.getBoundingClientRect();
				return {x,y,date:item.querySelector('time')!.dateTime};
			}),
		})));
		for (const {key,items} of layout) {
			expect(items.length).toBeGreaterThan(0);
			items.forEach(({x,y,date},index) => {
				expect(date.slice(0,7)).toBe(key);
				if (index % columns) {
					expect(x).toBeGreaterThan(items[0].x);
					expect(y).toBe(items[index-1].y);
				} else {
					expect(x).toBe(items[0].x);
					if (index) expect(y).toBeGreaterThan(items[index-1].y);
				}
			});
		}
	}
	const search = page.locator('#essays-search-input');
	await search.fill('《文心》阅读笔记');
	await expect(groups).toHaveCount(1);
	await expect(groups).toHaveAttribute('data-month-group','2026-12');
	await search.fill('no-such-essay-987654321');
	await expect(groups).toHaveCount(0);
	await expect(page.locator('[data-year-group]:visible')).toHaveCount(0);
	await page.locator('[data-essay-reset]').click();
	await expect(groups).toHaveCount(months.length);
});
