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
			const section = page.locator('#editor-panel-details');
			const before = await section.boundingBox();
			const trigger = page.getByRole('button', { name: '发布', exact: true });
			const dialog = page.getByRole('dialog', { name: '发布文章', exact: true });
			const codeInput = dialog.getByLabel('六位验证码');
			await trigger.focus();
			await trigger.press('Enter');
			await expect(dialog).toBeVisible();
			await expect(section).toBeVisible();
			expect(await section.boundingBox()).toEqual(before);
			await expect(page.getByRole('button', { name: '发送验证码' })).toBeDisabled();
			await page.getByRole('button', { name: '完成测试人机验证' }).click();
			await page.getByRole('button', { name: '发送验证码' }).click();
			await expect(codeInput).toBeFocused();
			const mail = await fixture.db.prepare('SELECT code FROM test_outbox').first();
			expect(mail?.code).toMatch(/^\d{6}$/);

			const firstVerification = Math.floor(Date.now() / 1000);
			await codeInput.fill(mail!.code);
			await codeInput.press('Enter');
			await expect(dialog.getByRole('button', { name: '发布第 1 版', exact: true })).toBeEnabled();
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

			await dialog.getByRole('button', { name: '发布第 1 版', exact: true }).click();
			await expect(dialog).not.toBeVisible();
			const progress = page.getByRole('button', { name: '第 1 版 · 已排队发布。', exact: true });
			await expect(progress).toBeVisible();
			expect(await section.boundingBox()).toEqual(before);
			await expect(trigger).toBeFocused();
			await progress.click();
			await expect(dialog).toBeVisible();
			await page.keyboard.press('Escape');
			await expect(dialog).not.toBeVisible();
			await expect(progress).toBeFocused();
			expect(await post(start(entries[1]), { revision: 1 })).toMatchObject({ status: 202 });
			expect((await fixture.db.prepare('SELECT count(*) AS count FROM post_publication_jobs').first())?.count).toBe(2);
			expect((await fixture.db.prepare('SELECT count(*) AS count FROM test_outbox').first())?.count).toBe(1);
			// Exercise a real new document through the isolated Console route, including its private upload.
			const created = await post('documents', {kind:'post', title:'配图演练'});
			expect(created.status).toBe(201);
			const {id} = created.body;
			await page.goto('https://telysta.com/telysta-console/');
			await page.getByRole('row').filter({hasText:'配图演练'}).getByRole('button',{name:'编辑'}).click();
			await page.getByLabel('摘要或介绍',{exact:true}).fill('仅供隔离测试使用的文章。');
			await page.getByRole('tab',{name:'正文',exact:true}).click();
			const markdown = page.getByLabel('正文（Markdown）',{exact:true});
			await markdown.fill('正文配图演练\n\n');
			await page.locator('.markdown-formatting input[type=file]').setInputFiles('public/favicon-32x32.png');
			await expect(markdown).toHaveValue(/blog_imgs/);
			await trigger.click();
			await dialog.getByRole('button',{name:'发布第 2 版',exact:true}).click();
			await expect(page.getByRole('button',{name:'第 2 版 · 已排队发布。',exact:true})).toBeVisible();
			const snapshot = await fixture.db.prepare('SELECT source,source_path FROM post_publication_snapshots WHERE document_id=?1').bind(id).first();
			expect(snapshot?.source_path).toMatch(/weiser-posts\/notes\/.*配图演练.md$/);
			expect(snapshot?.source).toContain('/blog_imgs/'+id.slice(5)+'/');
			expect(snapshot?.source).not.toContain('draft: true');
			expect((await fixture.db.prepare('SELECT count(*) AS count FROM post_publication_jobs WHERE document_id=?1').bind(id).first())?.count).toBe(1);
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

test('首页配置草稿独立于上线版本，验证后只排队一次', async ({page})=>{
	const fixture=await createPlatformFixture({publicationEnabled:true});
	const context=page.context();
	try{
		await page.setViewportSize({width:360,height:820});
		await fixture.startOwnerSession(context);
		await fixture.attach(context);
		fixture.useFixtureCookies(context);
		await page.goto('https://telysta.com/telysta-console/');
		await page.getByRole('button',{name:'打开导航'}).click();
		await page.getByRole('link',{name:'首页消息与导航'}).click();
		await page.getByRole('button',{name:'新增消息'}).click();
		await page.getByLabel('消息标题').fill('展览');
		await page.getByLabel('站内地址').fill('/gallery/');
		await page.getByRole('button',{name:'应用'}).click();
		await page.locator('[data-section="links"]').uncheck();
		await page.getByRole('button',{name:'保存草稿'}).click();
		await expect(page.getByText('草稿已保存',{exact:true})).toBeVisible();
		expect(await fixture.db.prepare('SELECT count(*) FROM display_jobs').first('count(*)')).toBe(0);
		const put=()=>page.evaluate(async()=> (await fetch('./api/management/site-display',{
			method:'PUT',headers:{'Content-Type':'application/json'},body:JSON.stringify({revision:1})
		})).status);
		expect(await put()).toBe(403);
		await fixture.db.exec("INSERT INTO publication_verifications(session_id,credential_version,challenge_id,sent_at,code_expires_at,verified_until) SELECT id,credential_version,id,0,0,unixepoch()+900 FROM sessions");
		await page.getByRole('button',{name:'重新读取'}).click();
		await expect(page.locator('[data-section="links"]')).not.toBeChecked();
		await page.getByRole('button',{name:'发布更改'}).click();
		await page.getByRole('button',{name:'确认发布'}).click();
		await expect(page.getByRole('dialog')).toHaveCount(0);
		await expect(page.getByRole('status').filter({hasText:'已排队'})).toBeVisible();
		expect(await put()).toBe(409);
		const queued=await fixture.db.prepare('SELECT source FROM display_jobs').first();
		expect(JSON.parse(queued!.source as string).announcements[0].href).toBe('/gallery/');
		expect(await fixture.db.prepare('SELECT live_revision FROM site_display').first('live_revision')).toBe(0);
		expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBe(360);
	}finally{
		await context.unrouteAll({behavior:'wait'});
		await fixture.mf.dispose();
	}
});
