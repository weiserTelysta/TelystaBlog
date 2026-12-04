import { test, expect } from '@playwright/test';
import { createPlatformFixture } from '../helpers/platform-fixture.mjs';

test('登录状态接口缓慢时品牌和加载状态先出现，表单凭据不进入查询字符串', async ({ page }) => {
 const fixture = await createPlatformFixture();
 let resume!: () => void;
 const pending = new Promise<void>(resolve => { resume = resolve; });
 try {
  await fixture.attach(page.context());
  await page.context().route('https://telysta.com/console/api/auth/session', async route => {
   await pending;
   await route.fallback();
  });
  await page.goto('https://telysta.com/console/', { waitUntil: 'domcontentloaded' });
  await expect(page.locator('#loading')).toBeVisible();
  await expect(page.getByRole('link', { name: 'Telysta', exact: true })).toBeVisible();
  await expect(page.locator('html')).toHaveCSS('color-scheme', 'light');
  resume();
  await expect(page.getByRole('heading', { name: '登录', exact: true })).toBeVisible();
  await expect(page.locator('#login-form')).toHaveAttribute('method', 'post');
 } finally { resume(); await fixture.mf.dispose(); }
});

test('Console 返回页面缓存时关闭导航并保留表单可用性', async ({ page }) => {
 const fixture = await createPlatformFixture();
 try {
  await fixture.attach(page.context());
  fixture.useFixtureCookies(page.context());
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.setViewportSize({ width: 390, height: 900 });
  await fixture.login(page, 'reader@example.com');
  const trigger = page.getByRole('button', { name: '打开导航', exact: true });
  await trigger.click();
  const drawer = page.getByRole('dialog', { name: '账户导航' });
  await expect(drawer).toBeVisible();
  await expect(drawer).toHaveCSS('animation-name', 'none');
  await page.evaluate(() => {
   window.dispatchEvent(new PageTransitionEvent('pagehide', { persisted: true }));
   window.dispatchEvent(new PageTransitionEvent('pageshow', { persisted: true }));
  });
  await expect(drawer).not.toBeVisible();
  await expect(trigger).toHaveAttribute('aria-expanded', 'false');
  await page.getByLabel('昵称', { exact: true }).fill('返回后的昵称');
  await expect(page.getByLabel('昵称', { exact: true })).toHaveValue('返回后的昵称');
 } finally {
  await page.context().unrouteAll({ behavior: 'wait' });
  await fixture.mf.dispose();
 }
});

for (const width of [390, 1440]) test(`画廊直接进入筛选与作品，页面名称保留语义：${width}px`, async ({ page }, testInfo) => {
 await page.setViewportSize({ width, height: 900 });
 await page.emulateMedia({ reducedMotion: 'reduce' });
 await page.goto('/gallery/');
 const title = page.getByRole('heading', { name: '画廊', exact: true });
 await expect(title).toHaveCount(1);
 expect(await title.evaluate(node => node.getBoundingClientRect().height)).toBe(1);
 await expect(page.locator('.resource-hero__eyebrow')).toHaveCount(0);
 const filters = page.locator('.resource-filters');
 await expect(filters).toBeVisible();
 await expect(page.locator('.resource-card').first()).toBeInViewport();
 await expect(page.locator('.resource-card').first()).toHaveCSS('opacity', '1');
 await page.locator('.resource-card img').first().evaluate((image: HTMLImageElement) => image.decode());
 expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
 await page.screenshot({ path: testInfo.outputPath(`gallery-content-${width}.png`) });
});
