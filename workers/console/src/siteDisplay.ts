import { defaultDisplay, displaySource, parseDisplay } from '../../../shared/contracts/siteDisplay';
import { nowSeconds, tokenHash } from './auth';
import { body, HttpError, json } from './http';
import type { User } from './permissions';
import {
	livePublicationGrant,
	publicationEnabled,
	publicationGrant,
	publicationOwner,
	publicationSessionArgs,
	requirePublicationOrigin,
	verificationRequired,
} from './publicationVerification';

export async function manageDisplay(request: Request, env: ConsoleEnv, user: User) {
	const session = await publicationOwner(request, env, user);
	const enabled = publicationEnabled(env);
	const db = env.DB;
	const state = await db
		.prepare('SELECT * FROM site_display WHERE id=1')
		.first<{ revision: number; payload: string | null; live_hash: string; live_revision: number }>();
	if (!state) throw new HttpError(503, '尚未初始化。');
	if (request.method === 'GET') {
		const job = await db
			.prepare(
				'SELECT revision,state,error_code,pr_number,merged_sha FROM display_jobs ORDER BY revision DESC LIMIT 1',
			)
			.first();
		return json({
			revision: state.revision,
			display: state.payload ? JSON.parse(state.payload) : defaultDisplay,
			liveRevision: state.live_revision,
			job,
			enabled,
			verifiedUntil: enabled ? await publicationGrant(env, session) : null,
			siteKey: enabled ? env.TURNSTILE_PUBLICATION_SITE_KEY : null,
		});
	}
	requirePublicationOrigin(request, env);
	const input = await body(request, 16384);
	const conflict = () => new HttpError(409, '版本已改变或任务仍在执行。', 'VERSION_CONFLICT');
	if (input.revision !== state.revision) throw conflict();
	const now = nowSeconds();
	const saving = request.method === 'PATCH';
	let mutation: D1PreparedStatement;
	if (saving) {
		const display = parseDisplay(input.display);
		if (!display) throw new HttpError(400, '请检查消息与导航。');
		mutation = db
			.prepare('UPDATE site_display SET revision=revision+1,payload=?1 WHERE id=1 AND revision=?2')
			.bind(JSON.stringify(display), state.revision);
	} else if (request.method === 'PUT') {
		if (!enabled) throw new HttpError(503, '网页发布暂未开启。', 'PUBLICATION_PAUSED');
		if (!(await publicationGrant(env, session))) throw verificationRequired();
		const display = state.payload && parseDisplay(JSON.parse(state.payload));
		if (!display || state.live_revision >= state.revision) throw conflict();
		const source = displaySource(state.revision, display);
		mutation = db
			.prepare(
				`INSERT INTO display_jobs(revision,source,source_hash,base_hash,updated_at)
   SELECT revision,?8,?9,live_hash,?5 FROM site_display WHERE id=1 AND revision=?7 AND live_revision<revision
    AND NOT EXISTS(SELECT 1 FROM display_jobs WHERE state IN ('queued','checking','deploying'))
    AND ${livePublicationGrant}
   ON CONFLICT(revision) DO UPDATE SET state=CASE WHEN merged_sha IS NOT NULL THEN 'deploying'
    WHEN pr_number IS NOT NULL THEN 'checking' ELSE 'queued' END,updated_at=?5,attempts=0,error_code=NULL,next_attempt_at=0
    WHERE state='failed'`,
			)
			.bind(...publicationSessionArgs(session, now), state.revision, source, await tokenHash(source));
	} else throw new HttpError(405, '方法不支持。');
	const [result] = await db.batch([
		mutation,
		db
			.prepare(
				`INSERT INTO audit_events(id,actor_id,action,target_id,created_at)
   SELECT ?1,?2,?3,?4,?5 WHERE changes()=1`,
			)
			.bind(
				crypto.randomUUID(),
				user.id,
				saving ? 'display.save' : 'display.publish',
				String(state.revision + Number(saving)),
				now,
			),
	]);
	if (!result.meta.changes) throw conflict();
	return json(
		saving
			? { revision: state.revision + 1, display: parseDisplay(input.display) }
			: { job: { revision: state.revision, state: 'queued' } },
		saving ? 200 : 202,
	);
}
