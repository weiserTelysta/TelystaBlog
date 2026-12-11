import { createHash, randomBytes } from 'node:crypto';
import { expect, test } from '@playwright/test';
import { createPlatformFixture } from '../helpers/platform-fixture.mjs';

test('发布通行密钥签署指定草稿版本，签名只能消费一次', async ({ browserName, page }) => {
	test.skip(browserName !== 'chromium', 'Virtual WebAuthn requires Chromium CDP');
	const fixture = await createPlatformFixture({ publicationEnabled: true });
	try {
		const context = page.context();
		await fixture.startOwnerSession(context);
		await fixture.attach(context);
		const id = 'post_WEISER012345abcdef';
		const source = '---\nuuid: 012345abcdef\ntitle: Fixture\ntitleEn: Fixture\ndescription: Fixture\ndescriptionEn: Fixture\ncategory: notes\npublishedAt: 2026-11-16\ndraft: false\n---\n\n# Fixture\n';
		await fixture.db.prepare(`INSERT INTO documents(id,kind,title,source_path,source,updated_at,imported_at)
			VALUES(?1,'post','Fixture','src/content/weiser-posts/notes/fixture.md',?2,0,0)`).bind(id, source).run();
		const recovery = randomBytes(32).toString('hex');
		await fixture.db.prepare(`INSERT INTO publication_key_recovery(user_id,token_hash,expires_at)
			SELECT id,?1,?2 FROM users WHERE role='admin'`)
			.bind(createHash('sha256').update(recovery).digest('hex'), Math.floor(Date.now() / 1000) + 300).run();

		const cdp = await context.newCDPSession(page);
		await cdp.send('WebAuthn.enable');
		await cdp.send('WebAuthn.addVirtualAuthenticator', {
			options: {
				protocol: 'ctap2', transport: 'internal', hasResidentKey: true, hasUserVerification: true,
				automaticPresenceSimulation: true, isUserVerified: true,
			},
		});
		await page.goto('https://telysta.com/telysta-console/');
		await page.getByRole('button', { name: '编辑', exact: true }).click();
		await page.getByRole('tab', { name: '发布', exact: true }).click();
		await page.getByText('通行密钥', { exact: true }).click();
		await page.getByText('使用运维登记凭证', { exact: true }).click();
		await page.getByLabel('设备名称').fill('Fixture key');
		await page.getByLabel('一次性登记凭证').fill(recovery);
		await page.getByRole('button', { name: '登记通行密钥', exact: true }).click();
		await expect(page.locator('#notice')).toContainText('通行密钥已登记');
		expect((await fixture.db.prepare('SELECT count(*) AS count FROM post_publication_jobs').first())?.count).toBe(0);
		expect((await fixture.db.prepare('SELECT used_at FROM publication_key_recovery').first())?.used_at).toBeTruthy();

		const signed = page.waitForRequest(request => request.url().endsWith('/publication/start'));
		await page.getByRole('button', { name: '发布', exact: true }).click();
		const request = await signed;
		await expect(page.getByRole('status').filter({ hasText: '第 1 版 · 已排队发布' })).toBeVisible();
		const job = await fixture.db.prepare('SELECT document_id,revision,state FROM post_publication_jobs').first();
		expect(job).toMatchObject({ document_id: id, revision: 1, state: 'queued' });
		const status = await page.evaluate(async ({ url, payload }) => (await fetch(url, {
			method: 'POST', headers: { 'Content-Type': 'application/json' }, body: payload,
		})).status, { url: request.url(), payload: request.postData() });
		expect(status).toBe(409);
		expect((await fixture.db.prepare('SELECT count(*) AS count FROM post_publication_jobs').first())?.count).toBe(1);
	} finally {
		await page.context().unrouteAll({ behavior: 'wait' });
		await fixture.mf.dispose();
	}
});
