import { describe, expect, it } from 'vitest';
import { releaseVersion } from './release-version.mjs';

describe('releaseVersion', () => {
  it.each([
    [['release:patch'], '1.4.8'],
    [['release:minor'], '1.5.0'],
    [['release:major'], '2.0.0'],
    [['bug', 'release:patch', 'release:minor'], '1.5.0'],
    [['release:patch', 'release:major', 'release:minor'], '2.0.0'],
    [['bug'], '1.4.7'],
    [[], '1.4.7'],
  ])('turns 1.4.7 with labels %j into %s', (labels, expected) => {
    expect(releaseVersion('1.4.7', labels)).toBe(expected);
  });

  it('refuses a version that is not major.minor.patch', () => {
    expect(() => releaseVersion('1.4.7-beta.1', ['release:patch'])).toThrow('1.4.7-beta.1');
  });
});
