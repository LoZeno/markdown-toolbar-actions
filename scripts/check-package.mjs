import { execFileSync } from 'node:child_process';
import { error, log } from 'node:console';
import { readFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import process from 'node:process';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { runInNewContext } from 'node:vm';

const libraryDirectory = dirname(dirname(fileURLToPath(import.meta.url)));
const requiredFiles = [
  'LICENSE',
  'README.md',
  'package.json',
  'bundle/markdown-actions.js',
  'tests/cases.json',
  'dist/index.js',
  'dist/index.d.ts',
];
const sample = { text: 'Owes me 200', start: 5, end: 7 };
const expected = JSON.stringify({ text: 'Owes **me** 200', start: 7, end: 9 });

// `npm run` names its own script in npm_execpath; running it with Node needs no shell on Windows.
function packedFiles() {
  const npm = process.env.npm_execpath;
  if (!npm) throw new Error('Run this through `npm run package:check`.');
  const arguments_ = [npm, 'pack', '--dry-run', '--json', '--ignore-scripts'];
  const output = execFileSync(process.execPath, arguments_, {
    cwd: libraryDirectory,
    encoding: 'utf8',
  });
  return JSON.parse(output)[0].files.map((file) => file.path);
}

async function pressWithBuiltModule() {
  const library = await import(pathToFileURL(join(libraryDirectory, 'dist', 'index.js')).href);
  return JSON.stringify(library.press('bold', sample));
}

async function pressWithBundle() {
  const script = await readFile(join(libraryDirectory, 'bundle', 'markdown-actions.js'), 'utf8');
  const context = {};
  runInNewContext(`${script}\nthis.MarkdownActions = MarkdownActions;`, context);
  return JSON.stringify(context.MarkdownActions.press('bold', sample));
}

async function bundleHoldsOwnLicence() {
  const [script, licence] = await Promise.all([
    readFile(join(libraryDirectory, 'bundle', 'markdown-actions.js'), 'utf8'),
    readFile(join(libraryDirectory, 'LICENSE'), 'utf8'),
  ]);
  return script.includes(licence.trim());
}

const files = packedFiles();
const problems = [
  ...requiredFiles
    .filter((file) => !files.includes(file))
    .map((file) => `the package lacks ${file}`),
  ...files
    .filter((file) => file.startsWith('src/'))
    .map((file) => `the package holds source ${file}`),
];
if ((await pressWithBuiltModule()) !== expected)
  problems.push('dist/index.js does not press Bold as expected');
if ((await pressWithBundle()) !== expected)
  problems.push('the bundle does not press Bold as expected');
if (!(await bundleHoldsOwnLicence()))
  problems.push('the bundle lacks the full text of the library LICENSE');

if (problems.length > 0) {
  error(problems.join('\n'));
  process.exit(1);
}
log(`The package holds ${files.length} files, and both its module and its bundle press Bold.`);
