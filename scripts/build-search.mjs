import { spawnSync } from 'node:child_process';
import { existsSync } from 'node:fs';
import { readdir, readFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const rootDir = path.resolve(import.meta.dirname, '..');
const distDir = path.join(rootDir, 'dist');
const PAGEFIND_BODY_ATTR_RE = /<[^>]*\bdata-pagefind-body(?=[\s>/=])/;

async function hasPagefindBody(dir) {
  const entries = await readdir(dir, { withFileTypes: true });
  const htmlFiles = [];
  const subdirs = [];

  for (const entry of entries) {
    const fullPath = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      subdirs.push(fullPath);
    } else if (entry.isFile() && entry.name.endsWith('.html')) {
      htmlFiles.push(fullPath);
    }
  }

  if (htmlFiles.length > 0) {
    const controller = new AbortController();
    const results = await Promise.all(
      htmlFiles.map(async (filePath) => {
        if (controller.signal.aborted) return false;
        try {
          const html = await readFile(filePath, { encoding: 'utf-8', signal: controller.signal });
          if (PAGEFIND_BODY_ATTR_RE.test(html)) {
            controller.abort();
            return true;
          }
          return false;
        } catch (err) {
          if (err instanceof Error && err.name === 'AbortError') return false;
          throw err;
        }
      }),
    );
    if (results.some(Boolean)) return true;
  }

  for (const subdir of subdirs) {
    if (await hasPagefindBody(subdir)) {
      return true;
    }
  }

  return false;
}

async function resolvePagefindBin() {
  const pagefindEntry = fileURLToPath(import.meta.resolve('pagefind'));
  let dir = path.dirname(pagefindEntry);
  while (true) {
    const pkgPath = path.join(dir, 'package.json');
    if (existsSync(pkgPath)) {
      const pkg = JSON.parse(await readFile(pkgPath, 'utf-8'));
      const binEntry = typeof pkg.bin === 'string' ? pkg.bin : pkg.bin?.pagefind;
      if (typeof binEntry === 'string') {
        const resolved = path.resolve(dir, binEntry);
        if (existsSync(resolved)) {
          return resolved;
        }
      }
      break;
    }
    const parent = path.dirname(dir);
    if (parent === dir) break;
    dir = parent;
  }
  throw new Error('Pagefind CLI binary could not be resolved from pagefind/package.json');
}

try {
  if (!existsSync(distDir)) {
    console.log('[build-search] dist/ does not exist. Skipping Pagefind indexing.');
    process.exit(0);
  }

  const foundIndexable = await hasPagefindBody(distDir);
  if (!foundIndexable) {
    console.log(
      '[build-search] No pages with data-pagefind-body found in dist/. Skipping Pagefind indexing.',
    );
    process.exit(0);
  }

  const pagefindBin = await resolvePagefindBin();
  const result = spawnSync(process.execPath, [pagefindBin, '--site', distDir], {
    stdio: 'inherit',
  });

  if (result.error) {
    throw result.error;
  }
  if (result.signal) {
    throw new Error(`Pagefind terminated by signal ${result.signal}`);
  }

  process.exit(result.status ?? 1);
} catch (err) {
  console.error('[build-search]', err instanceof Error ? err.message : err);
  process.exit(1);
}
