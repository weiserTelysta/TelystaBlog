import { expect, test } from '@playwright/test';

test('/blog/category/[category]/ 支持 SSR 预筛选、重置与前进后退历史同步', async ({ page }) => {
	await page.goto('/blog/category/reading/');
	await expect(page).toHaveTitle(/书籍与媒介/);
	const description = await page.locator('meta[name="description"]').getAttribute('content');
	expect(description).toBeTruthy();
	expect(description).not.toContain('分类手记与随笔目录');

	const items = page.locator('[data-essay-item]:not([hidden])');
	const readingCount = await items.count();
	expect(readingCount).toBeGreaterThan(0);
	const clearBtn = page.locator('[data-essay-clear]');
	await expect(clearBtn).toBeVisible();
	await expect(page.locator('[data-essay-current]')).toHaveText('书籍与媒介');

	// Resetting shows all essays and records ?category=all so reload and Back/Forward stay consistent.
	await clearBtn.click();
	await expect(page).toHaveURL(/\/blog\/category\/reading\/\?category=all$/);
	const allCount = await items.count();
	expect(allCount).toBeGreaterThan(readingCount);
	await expect(clearBtn).toBeHidden();

	await page.reload();
	await expect(page).toHaveURL(/\/blog\/category\/reading\/\?category=all$/);
	await expect(items).toHaveCount(allCount);

	await page.evaluate(() => window.history.back());
	await expect(page).toHaveURL(/\/blog\/category\/reading\/$/);
	await expect(items).toHaveCount(readingCount);
	await expect(clearBtn).toBeVisible();

	await page.evaluate(() => window.history.forward());
	await expect(page).toHaveURL(/\/blog\/category\/reading\/\?category=all$/);
	await expect(items).toHaveCount(allCount);
});

test('/links/ 友链申请隐藏防自动填充蜜罐，合法提交与 429 上限反馈均正常', async ({ page }) => {
	const receivedBodies: Record<string, unknown>[] = [];
	let failQuota = false;
	await page.route('**/console/api/link-exchange', async route => {
		receivedBodies.push(route.request().postDataJSON());
		if (failQuota) {
			return route.fulfill({
				status: 429,
				json: { error: '今日友链申请已达上限，请明天再试或通过邮箱联系。' },
			});
		}
		return route.fulfill({ status: 201, json: { submitted: true } });
	});

	await page.goto('/links/');
	await page.getByRole('button', { name: '交换友情链接' }).click();
	const dialog = page.locator('#link-exchange-form');
	await expect(dialog).toBeVisible();

	const honeypotLabel = dialog.locator('.link-request__hp');
	await expect(honeypotLabel).toHaveAttribute('aria-hidden', 'true');
	const honeypotInput = dialog.locator('input[name="contact_fax_ext"]');
	await expect(honeypotInput).toHaveAttribute('tabindex', '-1');
	await expect(honeypotInput).toHaveAttribute('autocomplete', 'one-time-code');
	await expect(dialog.locator('input[name="website"]')).toHaveCount(0);

	const emailInput = dialog.locator('input[name="email"]');
	await expect(emailInput).toHaveAttribute('required', '');
	await dialog.locator('input[name="siteName"]').fill('独立小站');
	await dialog.locator('input[name="siteUrl"]').fill('https://friend.example');
	await emailInput.fill('friend@example.com');
	await dialog.locator('textarea[name="description"]').fill('记录技术与读书笔记。');

	// First test 429 daily quota error feedback keeps form visible and inputs intact.
	failQuota = true;
	await dialog.getByRole('button', { name: '提交申请' }).click();
	await expect(dialog.locator('[data-link-request-status]')).toContainText('今日友链申请已达上限');
	await expect(dialog.locator('[data-link-request]')).toBeVisible();
	expect(receivedBodies.at(-1)?.email).toBe('friend@example.com');
	expect(receivedBodies.at(-1)?.contact_fax_ext).toBe('');

	// Retry once quota is available -> succeeds and hides form.
	failQuota = false;
	await dialog.getByRole('button', { name: '提交申请' }).click();
	await expect(dialog.locator('[data-link-request-status]')).toContainText('已收到你的友链申请');
	await expect(dialog.locator('[data-link-request]')).toBeHidden();
});
