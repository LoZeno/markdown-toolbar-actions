import type { Range } from './markdownTree.js';

export function isFilled({ start, end }: Range): boolean {
  return start < end;
}

export function overlaps(one: Range, other: Range): boolean {
  return one.start < other.end && other.start < one.end;
}

export function contains(outer: Range, inner: Range): boolean {
  return outer.start <= inner.start && inner.end <= outer.end;
}

export function overlapOf(one: Range, other: Range): Range {
  return { start: Math.max(one.start, other.start), end: Math.min(one.end, other.end) };
}

/** What is left of a range on both sides of another one. */
export function cut(range: Range, { start, end }: Range): readonly Range[] {
  return [
    { start: range.start, end: Math.min(range.end, start) },
    { start: Math.max(range.start, end), end: range.end },
  ].filter(isFilled);
}

/** Finds those of the ranges, sorted by their start, that overlap a range, without looking at all of them each time. */
export function overlapFinder<T extends Range>(ranges: readonly T[]): (range: Range) => T[] {
  let furthest = 0;
  const ends = ranges.map(({ end }) => (furthest = Math.max(furthest, end)));
  return (range) => {
    let low = 0;
    let high = ranges.length;
    while (low < high) {
      const middle = (low + high) >> 1;
      if ((ranges[middle]?.start ?? 0) < range.end) {
        low = middle + 1;
      } else {
        high = middle;
      }
    }
    let first = low;
    while ((ends[first - 1] ?? -Infinity) > range.start) {
      first -= 1;
    }
    return ranges.slice(first, low).filter((one) => overlaps(one, range));
  };
}
