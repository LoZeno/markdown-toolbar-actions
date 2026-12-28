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

/** How many characters a press may read, all reads of the text together, before it leaves lines out untried. */
interface Limit {
  readonly textLength: number;
  readonly mostCharacters: number;
}

/** The reads that each search has free, however long the text is. */
const freeRounds = 8;
const freeTries = 32;

/**
 * Presses as many of the lines as give right marks together. Each try reads the whole text, so with many lines all that
 * read wrong are left out at once; a few are tried again, as a line can read wrong only because of the one beside it.
 */
export function pressedWherePossible<T extends Range>(
  limit: Limit,
  lines: readonly T[],
  pressAll: PressAll<T>,
  failingIn: (lines: readonly T[]) => readonly T[],
): PressedLines<T> | null {
  const isSpent = spending(limit, freeRounds);
  let kept = lines;
  let least = 0;
  while (kept.length > few) {
    const selection = pressAll(kept);
    if (selection !== null) {
      const pressed = { lines: kept, selection };
      const left = without(lines, kept);
      return left.length > few ? pressed : pressedInHalves(left, limited(limit, pressAll), pressed);
    }
    const failing = failingIn(kept);
    const [worst] = failing;
    if (worst === undefined) {
      break;
    }
    // Blaming the lines one by one takes a read for each, so in a long text each round leaves out twice as many.
    least = isSpent() ? Math.max(1, least * 2) : 0;
    const from = Math.max(0, Math.min(kept.indexOf(worst), kept.length - least));
    const beside = kept.slice(from, from + least);
    kept = without(kept, [...failing, ...beside]);
  }
  return pressedInHalves(kept, limited(limit, pressAll), null);
}

function without<T>(lines: readonly T[], others: readonly T[]): readonly T[] {
  const left = new Set(others);
  return lines.filter((line) => !left.has(line));
}

/** Counts the reads of the whole text, and tells whether they are more than a press should take. */
function spending({ textLength, mostCharacters }: Limit, freeReads: number): () => boolean {
  let reads = 0;
  return () => {
    reads += 1;
    return reads > freeReads && reads * textLength > mostCharacters;
  };
}

/** The same press, which gives up on everything once it has read too much. */
function limited<T>(limit: Limit, pressAll: PressAll<T>): PressAll<T> {
  const isSpent = spending(limit, freeTries);
  return (lines) => (isSpent() ? null : pressAll(lines));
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
