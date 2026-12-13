import settings from '../../../data/site-display.json' with { type: 'json' };
import { parseDisplay } from '../../../shared/contracts/siteDisplay';
const display = parseDisplay(settings);
if (!display || !Number.isSafeInteger(settings.revision) || settings.revision < 0)
	throw new Error('Invalid site display');
export const publishedDisplay = { revision: settings.revision, ...display };
