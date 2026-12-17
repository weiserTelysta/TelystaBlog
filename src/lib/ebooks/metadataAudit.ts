export interface MetadataAuditIssue {
	severity: 'error' | 'warning';
	code: string;
	field: 'title' | 'authors' | 'publisher';
	message: string;
}

export interface AuditableEbook {
	id: string;
	title: string;
	authors: readonly string[];
	authorStatus?: string;
	publisher?: string;
	translator?: string;
	draft?: boolean;
	privateStub?: boolean;
	access?: string;
}

const HARD_AUTHOR_PLACEHOLDER = /^(?:administrator|admin|user|owner|unknown|未知作者|未填写|无名|etc\.?|等|\d+)$/i;
const HARD_AUTHOR_SITE_OR_FILE = /\.(?:pdf|epub|mobi|azw3)\b|(?:sobooks|epubw|z-?lib)(?:\.\w+)?|https?:\/\/|\bwww\./i;
const HARD_AUTHOR_SERIES_OR_PROMO = /(?:出品$|名著典藏$|必读丛书$|必读之书$|经典畅销版|全球独家|名著名译丛书$|作家榜(?:推荐|经典文库)?$|读客·|甲骨文系列$|理想国译丛$|双语译林|果麦经典$|古典文学大字本$|中国文学鉴赏辞典大系$|作品系列$|Dover Books on Music$)/i;

const HARD_TITLE_WATERMARK_OR_FILE = /\.(?:pdf|epub|mobi|azw3)\b|(?:sobooks|epubw|z-?lib)(?:\.\w+)?|_扫描版_|_\d{7,}$|\(\d{10,13}\)/i;
const HARD_TITLE_MARKETING = /豆瓣评分|豆瓣高分|豆瓣\d+(?:\.\d+)?分?|畅销\d+年|原版原意终于恢复|附赠[^）)]*(?:测评|《)|首次独家发售|数字版套装首次集结|激赏力荐|联袂推荐|神准预测|在榜\d+年|出品！|绝版神书|必读之书|超值[^）)】]*套装|一字未改|独家授权|改变马云一生|新晋男神|投资者的圣经|最通俗好读|问世\d+周年完整纪念版|员工都在看|重新定义成功的思维模式|说透人生大智慧|想过什么样的人生|赞叹推荐|翘首以盼|集结数年思考之精华|写实白描书|读王尔德吧|六百年经典|风行全美\d+年|跟好莱坞编剧教父学习|时隔二十年再创经典|探索俄罗斯民族的建构|通过《资本论》的阅读|通过对《资本论》的阅读|闻道而解经|参透知行合一|解经！|从个人经历切入/i;

const HARD_PUBLISHER_CORRUPT = /^[：:]|^cj\d+_\d+$/i;

const WARN_AUTHOR_UNSPLIT = /[;；\/|]|(?:\s|^)etc\.?$|著[，,；;]|译$/i;
const WARN_TITLE_TRAILING_META = /\s\([^()]{8,}\)$|\s【[^】]{12,}】$/;

export function auditEbookMetadata(book: AuditableEbook): MetadataAuditIssue[] {
	if (book.draft || book.privateStub || book.access === 'protected') return [];
	const issues: MetadataAuditIssue[] = [];

	for (const author of book.authors) {
		const trimmed = author.trim();
		if (HARD_AUTHOR_PLACEHOLDER.test(trimmed)) {
			issues.push({
				severity: 'error',
				code: 'ebook-author-placeholder',
				field: 'authors',
				message: `作者字段包含无效占位词「${trimmed}」。`,
			});
		} else if (HARD_AUTHOR_SITE_OR_FILE.test(trimmed)) {
			issues.push({
				severity: 'error',
				code: 'ebook-author-watermark',
				field: 'authors',
				message: `作者字段混入文件名或站点水印「${trimmed}」。`,
			});
		} else if (HARD_AUTHOR_SERIES_OR_PROMO.test(trimmed)) {
			issues.push({
				severity: 'error',
				code: 'ebook-author-series-promo',
				field: 'authors',
				message: `作者字段误填为丛书名、出品方或营销文案「${trimmed}」。`,
			});
		} else if (trimmed === '作者待核对') {
			issues.push({
				severity: 'warning',
				code: 'ebook-author-unreviewed',
				field: 'authors',
				message: '作者尚为「作者待核对」。',
			});
		} else if (WARN_AUTHOR_UNSPLIT.test(trimmed)) {
			issues.push({
				severity: 'warning',
				code: 'ebook-author-unsplit',
				field: 'authors',
				message: `作者字段疑似未拆分合著或混入译者「${trimmed}」。`,
			});
		}
	}

	if (HARD_TITLE_WATERMARK_OR_FILE.test(book.title)) {
		issues.push({
			severity: 'error',
			code: 'ebook-title-watermark',
			field: 'title',
			message: `书名混入文件后缀、站点水印或编号「${book.title}」。`,
		});
	} else if (HARD_TITLE_MARKETING.test(book.title)) {
		issues.push({
			severity: 'error',
			code: 'ebook-title-marketing',
			field: 'title',
			message: `书名混入电商营销或推荐腰封文案「${book.title}」。`,
		});
	} else if (WARN_TITLE_TRAILING_META.test(book.title) || book.title.length >= 42) {
		issues.push({
			severity: 'warning',
			code: 'ebook-title-verbose',
			field: 'title',
			message: `书名较长或尾部附带冗余括号说明（${book.title.length} 字）。`,
		});
	}

	if (book.publisher && HARD_PUBLISHER_CORRUPT.test(book.publisher.trim())) {
		issues.push({
			severity: 'error',
			code: 'ebook-publisher-corrupt',
			field: 'publisher',
			message: `出版社字段格式异常「${book.publisher}」。`,
		});
	}

	return issues;
}
