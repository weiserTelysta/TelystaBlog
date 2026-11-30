// Read-only Cloudflare aggregates. Keep generated snapshots outside the repository.
const args = new Map(process.argv.slice(2).map(argument => argument.split(/=(.*)/s, 2)));
const zone = process.env.TELYSTA_CF_ZONE_ID;
const account = process.env.TELYSTA_CF_ACCOUNT_ID;
const token = process.env.TELYSTA_CF_ANALYTICS_TOKEN;
const days = Number(args.get('--days') ?? 1);
const DAY = 86_400_000;
const UTC8 = 8 * 3_600_000;

if (
	!/^[a-f\d]{32}$/i.test(zone ?? '') || !/^[a-f\d]{32}$/i.test(account ?? '') ||
	!Number.isInteger(days) || days < 1 || days > 30
) {
	throw new Error('Set TELYSTA_CF_ZONE_ID and TELYSTA_CF_ACCOUNT_ID. --days must be an integer between 1 and 30.');
}

const end = args.has('--end') ? Date.parse(args.get('--end')) : Math.floor((Date.now() + UTC8) / DAY) * DAY - UTC8;
if (!Number.isFinite(end)) throw new Error('Use an ISO timestamp with a timezone for --end.');
const start = new Date(end - days * DAY).toISOString();
const stop = new Date(end).toISOString();
const windowFilter = `datetime_geq:"${start}", datetime_lt:"${stop}"`;
const endpoint = 'https://api.cloudflare.com/client/v4/graphql';
const zoneQuery = body => `{ viewer { zones(filter:{zoneTag:"${zone}"}) { ${body} } } }`;
const accountQuery = body => `{ viewer { accounts(filter:{accountTag:"${account}"}) { ${body} } } }`;

function edgeGroups(alias, dimensions, filter = '', limit = 40) {
	return `${alias}: httpRequestsAdaptiveGroups(limit:${limit},orderBy:[count_DESC],filter:{
		${windowFilter},requestSource:"eyeball"${filter}
	}) { count sum { edgeResponseBytes visits } dimensions { ${dimensions} } }`;
}

const queries = {
	http: zoneQuery([
		edgeGroups('byStatus', 'edgeResponseStatus'),
		edgeGroups('byHost', 'clientRequestHTTPHost', '', 100),
		edgeGroups('byCache', 'cacheStatus'),
		edgeGroups('pdf', 'edgeResponseStatus', ',clientRequestHTTPHost:"library-files.telysta.com",clientRequestPath_like:"/books/%.pdf"'),
		edgeGroups('security403429', 'securitySource edgeResponseStatus', ',edgeResponseStatus_in:[403,429]'),
	].join('\n')),
	verifiedBots: zoneQuery(edgeGroups('library', 'verifiedBotCategory', ',clientRequestHTTPHost:"library-files.telysta.com"')),
	origin: zoneQuery(`httpRequestsAdaptiveGroups(limit:1,filter:{
		${windowFilter},requestSource:"eyeball",clientRequestHTTPHost:"telysta.com",originResponseStatus_gt:0
	}) { count quantiles { originResponseDurationMsP50 originResponseDurationMsP95 originResponseDurationMsP99 } }`),
	r2: accountQuery(`operations: r2OperationsAdaptiveGroups(limit:100,filter:{${windowFilter}}) {
		sum { requests } dimensions { bucketName actionType responseStatusCode }
	} storage: r2StorageAdaptiveGroups(limit:10,filter:{${windowFilter}}) {
		max { payloadSize objectCount } dimensions { bucketName }
	} bandwidth: r2BandwidthUsageAdaptiveGroups(limit:10,filter:{${windowFilter}}) {
		sum { bytesDownload bytesUpload } dimensions { bucketName }
	}`),
	workers: accountQuery(`workersInvocationsAdaptive(limit:30,filter:{${windowFilter}}) {
		sum { requests errors } quantiles { cpuTimeP50 cpuTimeP95 cpuTimeP99 durationP95 } dimensions { scriptName }
	}`),
	d1: accountQuery(`d1AnalyticsAdaptiveGroups(limit:20,filter:{${windowFilter}}) {
		sum { rowsRead rowsWritten readQueries writeQueries } dimensions { databaseId }
	}`),
	durableObjects: accountQuery(`durableObjectsInvocationsAdaptiveGroups(limit:20,filter:{${windowFilter}}) {
		sum { requests errors wallTime } dimensions { scriptName }
	}`),
	browserTraffic: accountQuery(`rumPerformanceEventsAdaptiveGroups(limit:1,filter:{
		${windowFilter},requestHost:"telysta.com"
	}) { count sum { visits } }`),
	webVitals: accountQuery(`rumWebVitalsEventsAdaptiveGroups(limit:12,filter:{
		${windowFilter},requestHost:"telysta.com"
	}) { count quantiles {
		largestContentfulPaintP75 interactionToNextPaintP75 cumulativeLayoutShiftP75 timeToFirstByteP75
	} dimensions { deviceType bot } }`),
};

if (args.has('--print-plan')) {
	console.log(JSON.stringify({ start, stop, queries }, null, 2));
} else {
	if (!token) throw new Error('Set TELYSTA_CF_ANALYTICS_TOKEN in the environment.');
	const datasets = {};
	const errors = {};
	for (const [name, query] of Object.entries(queries)) {
		try {
			const response = await fetch(endpoint, {
				method: 'POST',
				headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
				body: JSON.stringify({ query }),
				signal: AbortSignal.timeout(25_000),
			});
			if (!response.ok) throw new Error(`HTTP ${response.status}`);
			const report = await response.json();
			const result = (report.data?.viewer?.zones ?? report.data?.viewer?.accounts)?.[0];
			if (report.errors?.length || !result) throw new Error('Dataset or requested fields unavailable. Check scope and retention.');
			datasets[name] = result;
		} catch (error) {
			errors[name] = error.message;
		}
	}
	console.log(JSON.stringify({ start, stop, datasets, errors }, null, 2));
	if (Object.keys(errors).length) process.exitCode = 1;
}
