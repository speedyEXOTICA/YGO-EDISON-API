import { cacheDir } from './config.js';
import { sync } from './upstream.js';

const { version, cards } = await sync(cacheDir);
console.log(`${cards.length} Karten gespeichert (Version ${version.database_version}).`);
