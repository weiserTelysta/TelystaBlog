import assert from 'node:assert/strict';
import test from 'node:test';
import { Window } from 'happy-dom';
import { acquireModalEnvironment, ownsModalEnvironment } from '../shared/browser/modalEnvironment';

test('only the top modal owns focus and page isolation, with exact restoration', async () => {
	const window = new Window();
	try {
		const { body } = window.document;
		body.style.overflow = 'clip';
		const page = window.document.createElement('main');
		page.setAttribute('aria-hidden', 'false');
		const first = window.document.createElement('div');
		const second = window.document.createElement('div');
		body.append(page, first, second);
		const releaseFirst = acquireModalEnvironment(first as unknown as HTMLElement);
		assert.equal(page.inert, true);
		assert.equal(second.inert, true);
		const releaseSecond = acquireModalEnvironment(second as unknown as HTMLElement);
		assert.equal(ownsModalEnvironment(first as unknown as HTMLElement), false);
		assert.equal(ownsModalEnvironment(second as unknown as HTMLElement), true);
		assert.equal(first.inert, true);
		assert.equal(second.inert, false);
		releaseFirst();
		assert.equal(body.style.overflow, 'hidden');
		assert.equal(page.inert, true);
		releaseSecond();
		releaseSecond();
		assert.equal(first.inert, false);
		assert.equal(page.inert, false);
		assert.equal(page.getAttribute('aria-hidden'), 'false');
		assert.equal(body.style.overflow, 'clip');
	} finally {
		await window.close();
	}
});
