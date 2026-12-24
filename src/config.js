import { fileURLToPath } from 'node:url';

export const cacheDir = process.env.CACHE_DIR ?? fileURLToPath(new URL('../cache', import.meta.url));
export const port = Number(process.env.PORT ?? 3000);
export const host = process.env.HOST ?? '127.0.0.1';
export const publicUrl = process.env.PUBLIC_URL || undefined;
