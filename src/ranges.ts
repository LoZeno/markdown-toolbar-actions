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

/** From the first start to the last end of a range and some others, which can be more than a function takes arguments. */
export function spanOf(range: Range, others: readonly Range[]): Range {
  return others.reduce(
    (span, { start, end }) => ({
      start: Math.min(span.start, start),
      end: Math.max(span.end, end),
    }),
    range,
  );
}

/** What is left of a range on both sides of another one. */
export function cut(range: Range, { start, end }: Range): readonly Range[] {
  return [
    { start: range.start, end: Math.min(range.end, start) },
    { start: Math.max(range.start, end), end: range.end },
  ].filter(isFilled);
}

/**
 * Finds the ranges that touch or overlap another one without looking at all of them, which takes seconds on a long text.
 * The ranges are in the order they start; one can lie inside another, so the search goes by the furthest end so far.
 */
export function finderOfThoseBeside<T extends Range>(
  ranges: readonly T[],
): (range: Range) => readonly T[] {
  let furthest = 0;
  const furthestEnds = ranges.map(({ end }) => {
    furthest = Math.max(furthest, end);
    return furthest;
  });
  const starts = ranges.map(({ start }) => start);
  return ({ start, end }) =>
    ranges.slice(firstFrom(furthestEnds, start), firstFrom(starts, end + 1));
}

/** The same without the ranges that only touch it. */
export function finderOfThoseOver<T extends Range>(
  ranges: readonly T[],
): (range: Range) => readonly T[] {
  const beside = finderOfThoseBeside(ranges);
  return (range) => beside(range).filter((one) => overlaps(one, range));
}

/** The index of the first of some numbers, in rising order, that is at least `least`. */
export function firstFrom(numbers: readonly number[], least: number): number {
  let low = 0;
  let high = numbers.length;
  while (low < high) {
    const middle = (low + high) >> 1;
    if ((numbers[middle] ?? 0) < least) {
      low = middle + 1;
    } else {
      high = middle;
    }
  }
  return low;
}

/** Whether two ranges overlap or stand right beside each other. */
export function touches(one: Range, other: Range): boolean {
  return one.start <= other.end && other.start <= one.end;
}
