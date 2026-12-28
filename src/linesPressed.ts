import type { Range } from './markdownTree.js';
import type { TextSelection } from './textSelection.js';

/** The lines that could be pressed, and the text and selection that gives. */
interface PressedLines<T> {
  readonly lines: readonly T[];
  readonly selection: TextSelection;
}

type PressAll<T> = (lines: readonly T[]) => TextSelection | null;

/** How many lines are few enough to be tried apart from each other. */
const few = 8;

/**
 * Presses as many of the lines as give right marks together. Each try reads the whole text, so with many lines all that
 * read wrong are left out at once; a few are tried again, as a line can read wrong only because of the one beside it.
 */
export function pressedWherePossible<T extends Range>(
  lines: readonly T[],
  pressAll: PressAll<T>,
  failingIn: (lines: readonly T[]) => readonly T[],
): PressedLines<T> | null {
  let kept = lines;
  while (kept.length > few) {
    const selection = pressAll(kept);
    if (selection !== null) {
      const left = lines.filter((line) => !kept.includes(line));
      const pressed = { lines: kept, selection };
      return left.length > few ? pressed : pressedInHalves(left, pressAll, pressed);
    }
    const failing = failingIn(kept);
    if (failing.length === 0) {
      break;
    }
    kept = kept.filter((line) => !failing.includes(line));
  }
  return pressedInHalves(kept, pressAll, null);
}

/** Adds the lines to those pressed before, halving them to find the ones that do not give right marks. */
function pressedInHalves<T extends Range>(
  lines: readonly T[],
  pressAll: PressAll<T>,
  before: PressedLines<T> | null,
): PressedLines<T> | null {
  if (lines.length === 0) {
    return before;
  }
  const all = [...(before?.lines ?? []), ...lines].sort((one, other) => one.start - other.start);
  const selection = pressAll(all);
  if (selection !== null) {
    return { lines: all, selection };
  }
  if (lines.length === 1) {
    return before;
  }
  const half = Math.ceil(lines.length / 2);
  const first = pressedInHalves(lines.slice(0, half), pressAll, before);
  return pressedInHalves(lines.slice(half), pressAll, first);
}
