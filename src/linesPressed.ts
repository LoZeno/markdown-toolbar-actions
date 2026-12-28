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

/** After this many rounds each one leaves out twice as many lines, since blaming them one by one takes a read for each. */
const patientRounds = 8;

/** How often the text is read at most to find lines that nothing tells apart from the others. */
const mostTries = 64;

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
  for (let round = 0; kept.length > few; round += 1) {
    const selection = pressAll(kept);
    if (selection !== null) {
      const pressed = { lines: kept, selection };
      const left = without(lines, kept);
      return left.length > few ? pressed : pressedInHalves(left, limited(pressAll), pressed);
    }
    const failing = failingIn(kept);
    const [worst] = failing;
    if (worst === undefined) {
      break;
    }
    const least = round < patientRounds ? 0 : 2 ** (round - patientRounds);
    const from = Math.max(0, Math.min(kept.indexOf(worst), kept.length - least));
    const beside = kept.slice(from, from + least);
    kept = without(kept, [...failing, ...beside]);
  }
  return pressedInHalves(kept, limited(pressAll), null);
}

function without<T>(lines: readonly T[], others: readonly T[]): readonly T[] {
  const left = new Set(others);
  return lines.filter((line) => !left.has(line));
}

/** The same press, which gives up on everything after its last try. */
function limited<T>(pressAll: PressAll<T>): PressAll<T> {
  let tries = 0;
  return (lines) => {
    tries += 1;
    return tries > mostTries ? null : pressAll(lines);
  };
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
