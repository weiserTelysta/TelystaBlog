import { expect, test } from '@playwright/test';
import { createPlatformFixture } from '../helpers/platform-fixture.mjs';

for (const width of [390, 1440]) {
	test(`发稿验证在 ${width}px 保持同一会话 15 分钟，邮件验证码只可使用一次`, async ({ page }) => {
		const fixture = await createPlatformFixture({ publicationEnabled: true });
		try {
			await page.setViewportSize({ width, height: 900 });
			await page.emulateMedia({ reducedMotion: 'reduce' });
			const context = page.context();
			await fixture.startOwnerSession(context);
			await fixture.attach(context);
			await context.route('https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit', route => route.fulfill({
				contentType: 'text/javascript',
				body: `let currentWidget; window.turnstile = {
					ready: callback => callback(),
					render(element, options) {
						const control = document.createElement('button');
						control.type = 'button';
						control.textContent = '完成测试人机验证';
						control.onclick = () => options.callback('fixture-challenge');
						element.replaceChildren(control);
						currentWidget = control;
						return 'fixture-widget';
					},
					reset() {},
					remove() { currentWidget?.remove(); }
				};`,
			}));
			const entries = ['012345abcdef', '123456abcdef', '234567abcdef'];
			for (const [index, uuid] of entries.entries()) {
				const source = `---\nuuid: ${uuid}\ntitle: Fixture ${index}\ntitleEn: Fixture ${index}\ndescription: Fixture\ndescriptionEn: Fixture\ncategory: notes\npublishedAt: 2026-11-16\ndraft: false\n---\n\n# Fixture\n`;
				await fixture.db.prepare(`INSERT INTO documents(id,kind,title,source_path,source,updated_at,imported_at)
					VALUES(?1,'post',?2,?3,?4,0,0)`)
					.bind('post_WEISER' + uuid, 'Fixture ' + index, 'src/content/weiser-posts/notes/fixture-' + index + '.md', source).run();
			}
			const start = (uuid: string) => `documents/post_WEISER${uuid}/publication/start`;
			const post = (path: string, data: Record<string, unknown>) => page.evaluate(async ({ path, data }) => {
				const result = await fetch('/telysta-console/api/' + path, {
					method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(data),
				});
				return { status: result.status, body: await result.json() };
			}, { path, data });

			await page.goto('https://telysta.com/telysta-console/');
			await expect(page.getByText('Fixture 0', { exact: true })).toBeVisible();
			expect(await post(start(entries[0]), { revision: 1 })).toMatchObject({
				status: 403, body: { code: 'PUBLICATION_VERIFICATION_REQUIRED' },
			});
			for (const token of ['invalid', 'fixture-wrong-host', 'fixture-wrong-action']) {
				expect(await post('publication/verification/send', { token })).toMatchObject({
					status: 403, body: { code: 'PUBLICATION_TURNSTILE' },
				});
			}
			expect((await fixture.db.prepare('SELECT count(*) AS count FROM test_outbox').first())?.count).toBe(0);

			await page.getByRole('row').filter({ hasText: 'Fixture 0' }).getByRole('button', { name: '编辑' }).click();
			await page.getByRole('tab', { name: '发布', exact: true }).click();
			const publish = page.getByRole('button', { name: '发布', exact: true });
			const codeInput = page.getByRole('tabpanel', { name: '发布' }).getByLabel('六位验证码');
			await publish.focus();
			await publish.press('Enter');
			await expect(page.getByRole('button', { name: '发送验证码' })).toBeDisabled();
			await page.getByRole('button', { name: '完成测试人机验证' }).click();
			await page.getByRole('button', { name: '发送验证码' }).click();
			await expect(codeInput).toBeFocused();
			const mail = await fixture.db.prepare('SELECT code FROM test_outbox').first();
			expect(mail?.code).toMatch(/^\d{6}$/);

			const firstVerification = Math.floor(Date.now() / 1000);
			await codeInput.fill(mail!.code);
			await codeInput.press('Enter');
			await expect(page.locator('#notice')).toContainText('验证通过');
			const gate = await fixture.db.prepare('SELECT digest,verified_until FROM publication_verifications')
				.first();
			expect(gate?.digest).toBeNull();
			expect(gate?.verified_until).toBeGreaterThanOrEqual(firstVerification + 900);
			expect(gate?.verified_until).toBeLessThanOrEqual(Math.floor(Date.now() / 1000) + 900);
			expect(await post('publication/verification/confirm', { code: mail!.code })).toMatchObject({
				status: 401, body: { code: 'CODE_INVALID' },
			});
			expect((await fixture.db.prepare('SELECT count(*) AS count FROM post_publication_jobs').first())?.count).toBe(0);


			const otherSession: Response = await fixture.mf.dispatchFetch('https://telysta.com/telysta-console/api/auth/login', {
				method: 'POST', headers: { Origin: 'https://telysta.com', 'Content-Type': 'application/json' },
				body: JSON.stringify({ identifier: 'fixture_owner', password: 'Browser fixture owner passphrase 2026!' }),
			});
			expect(otherSession.ok).toBe(true);
			const otherCookies = otherSession.headers.getSetCookie().map(value => value.split(';')[0]).join('; ');
			const otherPublication = await fixture.mf.dispatchFetch('https://telysta.com/telysta-console/api/' + start(entries[0]), {
				method: 'POST', headers: { Origin: 'https://telysta.com', 'Content-Type': 'application/json', Cookie: otherCookies },
				body: JSON.stringify({ revision: 1 }),
			});
			expect(otherPublication.status).toBe(403);
			expect(await otherPublication.json()).toMatchObject({ code: 'PUBLICATION_VERIFICATION_REQUIRED' });

			await publish.click();
			await page.getByRole('dialog').getByRole('button', { name: '继续' }).click();
			await expect(page.getByRole('status').filter({ hasText: '第 1 版 · 已排队发布' })).toBeVisible();
			expect(await post(start(entries[1]), { revision: 1 })).toMatchObject({ status: 202 });
			expect((await fixture.db.prepare('SELECT count(*) AS count FROM post_publication_jobs').first())?.count).toBe(2);
			expect((await fixture.db.prepare('SELECT count(*) AS count FROM test_outbox').first())?.count).toBe(1);
			await fixture.db.prepare('UPDATE publication_verifications SET verified_until=0').run();
			expect(await post(start(entries[2]), { revision: 1 })).toMatchObject({
				status: 403, body: { code: 'PUBLICATION_VERIFICATION_REQUIRED' },
			});
		} finally {
			await page.context().unrouteAll({ behavior: 'wait' });
			await fixture.mf.dispose();
		}
	});
}
