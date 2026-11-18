import { existsSync } from 'node:fs';
import { rm } from 'node:fs/promises';
import path from 'node:path';

const rootDir = path.resolve(import.meta.dirname, '..');
const TARGETS = ['dist', '.astro', 'node_modules/.astro', 'node_modules/.vite'];

try {
  const removed = [];

  for (const rel of TARGETS) {
    const abs = path.join(rootDir, rel);
    if (!existsSync(abs)) continue;
    await rm(abs, { recursive: true, force: true });
    removed.push(rel);
  }

  if (removed.length > 0) {
    console.log(`[clean] Removed: ${removed.join(', ')}`);
  } else {
    console.log('[clean] Nothing to clean.');
  }
} catch (err) {
  console.error('[clean]', err instanceof Error ? err.message : err);
  process.exit(1);
}
