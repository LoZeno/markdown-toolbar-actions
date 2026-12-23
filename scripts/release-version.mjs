import { log } from 'node:console';
import process from 'node:process';
import { pathToFileURL } from 'node:url';

const bumps = ['major', 'minor', 'patch'];

/**
 * The version a pull request should carry, from the version on its base branch and its labels.
 * `release:major` beats `release:minor`, which beats `release:patch`. With none of them the base version is kept.
 * @param {string} baseVersion A plain `major.minor.patch` version, such as `0.1.1`.
 * @param {readonly string[]} labels The pull request's label names.
 * @returns {string}
 */
export function releaseVersion(baseVersion, labels) {
  const match = /^(\d+)\.(\d+)\.(\d+)$/.exec(baseVersion);
  if (!match) throw new Error(`${baseVersion} is not a major.minor.patch version.`);
  const [major, minor, patch] = match.slice(1).map(Number);
  const bump = bumps.find((name) => labels.includes(`release:${name}`));
  if (bump === 'major') return `${major + 1}.0.0`;
  if (bump === 'minor') return `${major}.${minor + 1}.0`;
  if (bump === 'patch') return `${major}.${minor}.${patch + 1}`;
  return baseVersion;
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  const [baseVersion = '', labelsJson = '[]'] = process.argv.slice(2);
  log(releaseVersion(baseVersion, JSON.parse(labelsJson)));
}
