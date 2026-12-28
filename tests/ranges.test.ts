import { describe, expect, it } from 'vitest';
import { finderOfThoseBeside, finderOfThoseOver } from '../src/ranges.js';

const ranges = [
  { start: 0, end: 9 },
  { start: 2, end: 4 },
  { start: 6, end: 8 },
  { start: 12, end: 14 },
];

describe('the ranges beside another one', () => {
  it('are those that overlap it or touch it at its start or its end', () => {
    expect(finderOfThoseBeside(ranges)({ start: 9, end: 12 })).toEqual([
      { start: 0, end: 9 },
      { start: 2, end: 4 },
      { start: 6, end: 8 },
      { start: 12, end: 14 },
    ]);
  });
});

describe('the ranges over another one', () => {
  it('are those that overlap it, also when they hold others that do not', () => {
    expect(finderOfThoseOver(ranges)({ start: 4, end: 6 })).toEqual([{ start: 0, end: 9 }]);
  });
});
