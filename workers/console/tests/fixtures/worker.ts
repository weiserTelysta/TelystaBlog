import worker from '../../src/index';
export { AuthService } from '../../src/index';

export default {
	fetch(request: Request, env: ConsoleEnv & { FIXED_TEST_TIME?: number }, ctx: ExecutionContext) {
		const fixtureTime = env.FIXED_TEST_TIME;
		// Each test starts a separate Worker isolate. Keep that fixture's
		// account-rate window fixed without changing the production clock.
		if (typeof fixtureTime === 'number') Date.now = () => fixtureTime;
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
