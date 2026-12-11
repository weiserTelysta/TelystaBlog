import worker from '../../src/index';
import { syncGitPostBatch } from '../../src/postGitSync';
export { AuthService } from '../../src/index';

export default {
	async fetch(request: Request, env: ConsoleEnv & { FIXED_TEST_TIME?: number }, ctx: ExecutionContext) {
		const fixtureTime = env.FIXED_TEST_TIME;
		// Each test starts a separate Worker isolate. Keep that fixture's
		// account-rate window fixed without changing the production clock.
		if (typeof fixtureTime === 'number') Date.now = () => fixtureTime;
		if (new URL(request.url).pathname === '/console/__test/git-tick' && request.method === 'POST') {
			const { commitSha, articles, paths } = await request.json() as {
				commitSha: string; paths: string[]; articles: { path: string; documentId: string }[];
			};
			const git = {
				listArticles: async () => ({ commitSha, paths, full: false }),
				getArticleByPath: async (path: string) => articles.find(article => article.path === path) ?? null,
				getArticle: async (id: string) => articles.find(article => article.documentId === id) ?? null,
			};
			await syncGitPostBatch({ ...env, PUBLISHER: git as unknown as ConsoleEnv['PUBLISHER'] });
			return new Response(null, { status: 204 });
		}
		if (request.headers.get('X-Test-R2-Failure') === '1') {
			env = {
				...env,
				LIBRARY_BUCKET: {
					...env.LIBRARY_BUCKET,
					put: async () => { throw new Error('Fixture R2 failure'); },
				},
			};
		}
		return worker.fetch(request, env, ctx);
	},
};
