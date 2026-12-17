import process from 'node:process';
import { readEbookCatalogFiles } from '../src/lib/ebooks/catalogFiles';
import { auditEbookMetadata } from '../src/lib/ebooks/metadataAudit';

const strict = process.argv.includes('--strict');
const showWarnings = process.argv.includes('--warnings');

const catalogs = readEbookCatalogFiles(process.cwd());
let publicBooks = 0;
const errors: Array<{ file: string; id: string; title: string; code: string; message: string }> = [];
const warnings: Array<{ file: string; id: string; title: string; code: string; message: string }> = [];

for (const catalog of catalogs) {
	const file = catalog.filePath.split('/').slice(-1)[0] ?? catalog.filePath;
	for (const book of catalog.books) {
		if (book.draft || book.privateStub || book.access === 'protected') continue;
		publicBooks++;
		for (const issue of auditEbookMetadata({
			id: String(book.id ?? ''),
			title: String(book.title ?? ''),
			authors: Array.isArray(book.authors) ? book.authors.map(String) : [],
			authorStatus: typeof book.authorStatus === 'string' ? book.authorStatus : undefined,
			publisher: typeof book.publisher === 'string' ? book.publisher : undefined,
			translator: typeof book.translator === 'string' ? book.translator : undefined,
			draft: Boolean(book.draft),
			privateStub: Boolean(book.privateStub),
			access: typeof book.access === 'string' ? book.access : undefined,
		})) {
			const record = { file, id: String(book.id), title: String(book.title), code: issue.code, message: issue.message };
			if (issue.severity === 'error') errors.push(record);
			else warnings.push(record);
		}
	}
}

console.log(`书目元数据质检完成：公开书目 ${publicBooks} 册，P0 硬污染 ${errors.length} 条，P1/P2 规范化提醒 ${warnings.length} 条。`);

if (errors.length > 0) {
	console.log('\n[P0 硬污染]');
	for (const item of errors) {
		console.log(`- ${item.file}#${item.id} (${item.code}): ${item.message}`);
	}
}

if (showWarnings && warnings.length > 0) {
	console.log('\n[P1/P2 规范化提醒]');
	for (const item of warnings) {
		console.log(`- ${item.file}#${item.id} (${item.code}): ${item.message}`);
	}
}

if (strict && errors.length > 0) {
	process.exitCode = 1;
}
