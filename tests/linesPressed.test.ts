import { describe, expect, it, vi } from 'vitest';
import { pressedWherePossible } from '../src/linesPressed.js';
import type { Range } from '../src/markdownTree.js';

const linesOf = (count: number): readonly Range[] =>
  Array.from({ length: count }, (_, index) => ({ start: index, end: index + 1 }));

/** A press that works unless one of the lines that cannot be pressed is among them. */
const pressExcept = (wrong: readonly number[]) => (lines: readonly Range[]) =>
  lines.some(({ start }) => wrong.includes(start)) ? null : { text: '', start: 0, end: 0 };

const spentAtOnce = { textLength: 1000, mostCharacters: 1 };
const neverSpent = { textLength: 1, mostCharacters: 1_000_000 };

describe('a press that reads too much', () => {
  it('still leaves out only the line that fails among a few', () => {
    const pressed = pressedWherePossible(spentAtOnce, linesOf(8), pressExcept([3]), () => []);

    expect(pressed?.lines.map(({ start }) => start)).toEqual([0, 1, 2, 4, 5, 6, 7]);
  });

  it('gives up on many lines that nothing tells apart', () => {
    const pressAll = vi.fn(() => null);

    pressedWherePossible(spentAtOnce, linesOf(1000), pressAll, () => []);

    expect(pressAll.mock.calls.length).toBeLessThan(40);
  });

  it('leaves out more lines at a time when they fail one after the other', () => {
    const failingIn = vi.fn((lines: readonly Range[]) => lines.slice(0, 1));

    pressedWherePossible(spentAtOnce, linesOf(1000), () => null, failingIn);

    expect(failingIn.mock.calls.length).toBeLessThan(25);
  });
});

describe('a press that does not read too much', () => {
  it('leaves out only the lines that fail, however many there are', () => {
    const wrong = Array.from({ length: 100 }, (_, index) => index * 5);

    const pressed = pressedWherePossible(neverSpent, linesOf(500), pressExcept(wrong), (lines) =>
      lines.filter(({ start }) => wrong.includes(start)).slice(0, 1),
    );

    expect(pressed?.lines).toHaveLength(400);
  });
});
