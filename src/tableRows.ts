const delimiterRow = /^[ \t\r:|-]+$/;
const delimiter = /^:?-+:?$/;

/** Whether a line is the row such as `| --- |` that makes the line above it the header of a table. */
export function isBelowHeader(row: string, above: string): boolean {
  if (!delimiterRow.test(row)) {
    return false;
  }
  const cells = cellsIn(row);
  return cells.length === cellsIn(above).length && cells.every((cell) => delimiter.test(cell));
}

/** The words between the pipes of a row, without the empty ends outside its first and last pipe. */
function cellsIn(row: string): readonly string[] {
  const cells = row
    .replaceAll(/\\./g, '..')
    .split('|')
    .map((cell) => cell.trim());
  const from = cells.length > 1 && cells[0] === '' ? 1 : 0;
  const to = cells.length > 1 && cells.at(-1) === '' ? -1 : cells.length;
  return cells.slice(from, to);
}
