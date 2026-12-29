import { error, log } from 'node:console';
import { readFile, writeFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import process from 'node:process';
import { fileURLToPath } from 'node:url';
import { build } from 'esbuild';

const libraryDirectory = dirname(dirname(fileURLToPath(import.meta.url)));
const bundlePath = join(libraryDirectory, 'bundle', 'markdown-actions.js');
const banner =
  '// markdown-toolbar-actions, MIT licence. Built from src by `npm run bundle`; do not edit. It defines the global `MarkdownActions`.';
/** Safari before 16.4 refuses the whole script when a regular expression in it looks back. */
const lookbehind = /\(\?<[=!]/;
const packageDirectory = /^node_modules\/((?:@[^/]+\/)?[^/]+)\//;

async function bundle() {
  const result = await build({
    absWorkingDir: libraryDirectory,
    entryPoints: ['src/index.ts'],
    bundle: true,
    format: 'iife',
    globalName: 'MarkdownActions',
    platform: 'neutral',
    target: 'es2022',
    charset: 'utf8',
    legalComments: 'inline',
    banner: { js: banner },
    metafile: true,
    write: false,
  });
  return result.outputFiles[0].text + (await licences(result.metafile));
}

async function notice(name, licencePath) {
  const text = await readFile(licencePath, 'utf8');
  return `${name}\n\n${text.trim()}`;
}

/** The library's own licence, then that of every package the bundle includes, as their terms ask. */
async function licences(metafile) {
  const packages = [
    ...new Set(
      Object.keys(metafile.inputs).flatMap((input) => packageDirectory.exec(input)?.[1] ?? []),
    ),
  ].sort((one, another) => one.localeCompare(another, 'en'));
  const own = await notice('markdown-toolbar-actions', join(libraryDirectory, 'LICENSE'));
  const thirdParty = await Promise.all(
    packages.map((name) => notice(name, join(libraryDirectory, 'node_modules', name, 'LICENSE'))),
  );
  const sections = [own, ...thirdParty.map((text) => `Third-party licence: ${text}`)];
  return `/*\nLicences\n\n${sections.join('\n\n---\n\n').replaceAll('*/', '* /')}\n*/\n`;
}

const built = await bundle();
if (lookbehind.test(built)) {
  error(
    'A regular expression with a lookbehind keeps the bundle from loading in Safari before 16.4.',
  );
  process.exit(1);
}
if (process.argv.includes('--check')) {
  const committed = await readFile(bundlePath, 'utf8').catch(() => '');
  if (committed !== built) {
    error('bundle/markdown-actions.js does not match src. Run `npm run bundle` and commit it.');
    process.exit(1);
  }
  log('bundle/markdown-actions.js matches src.');
} else {
  await writeFile(bundlePath, built);
  log(`Wrote ${bundlePath}`);
}
