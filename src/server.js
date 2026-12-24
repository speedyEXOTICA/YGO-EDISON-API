import { createApp } from './app.js';
import { cacheDir, host, port, publicUrl } from './config.js';
import { openStore } from './store.js';

console.log('Lade Kartendaten …');
const store = await openStore(cacheDir);
createApp(store, { publicUrl }).listen(port, host, () => {
  console.log(`Edison-API läuft: http://${host}:${port}/api/v7/cardinfo.php?format=edison`);
});

// Sofort erneuern: docker kill -s HUP edison-api
process.on('SIGHUP', () => store.refresh({ force: true }));
