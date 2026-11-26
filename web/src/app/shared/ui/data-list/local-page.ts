/** Slices an in-memory list for endpoints that return everything at once. */
export function slicePage<T>(
  items: readonly T[],
  pageIndex: number,
  pageSize: number,
): readonly T[] {
  const start = pageIndex * pageSize;
  return items.slice(start, start + pageSize);
}
