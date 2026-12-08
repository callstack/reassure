/**
 * Check if array has duplicates.
 */
export function hasDuplicateValues<T>(elements: T[]) {
  return elements.length !== new Set(elements).size;
}

/**
 * Count elements by key, sorted by key.
 */
export function countBy<T>(elements: T[], getKey: (element: T) => string): Array<[string, number]> {
  const counts = new Map<string, number>();
  elements.forEach((element) => {
    const key = getKey(element);
    counts.set(key, (counts.get(key) ?? 0) + 1);
  });

  return [...counts].sort(([a], [b]) => a.localeCompare(b));
}
