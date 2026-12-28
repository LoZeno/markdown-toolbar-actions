import type { TextSelection } from './textSelection.js';

/** Whether a position stands between the two halves of a character such as an emoji. */
export function isInsideCharacter(text: string, position: number): boolean {
  return (text.codePointAt(position - 1) ?? 0) > 0xffff;
}

/** The selection with the whole of each character it holds a half of; a caret inside a character goes past it. */
export function withWholeCharacters({ text, start, end }: TextSelection): TextSelection {
  const isMovedBack = start < end && isInsideCharacter(text, start);
  const past = (position: number) => position + (isInsideCharacter(text, position) ? 1 : 0);
  return { text, start: isMovedBack ? start - 1 : past(start), end: past(end) };
}
