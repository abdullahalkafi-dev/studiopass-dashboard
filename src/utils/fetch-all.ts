const PAGE_SIZE = 100;
const MAX_ROWS = 20_000;

/**
 * Loads every page of a list, for downloads that must hold the same rows as the filtered table.
 * `cut` is true when the list is longer than a download may be.
 */
export async function fetchAllRows<T>(
  load: (page: number, limit: number) => Promise<{ data?: T[]; meta?: { totalPage?: number } }>,
): Promise<{ rows: T[]; cut: boolean }> {
  const rows: T[] = [];
  let pages = 1;
  for (let page = 1; page <= pages; page++) {
    const res = await load(page, PAGE_SIZE);
    rows.push(...(res.data ?? []));
    pages = res.meta?.totalPage ?? 1;
    if (rows.length >= MAX_ROWS && page < pages) return { rows, cut: true };
  }
  return { rows, cut: false };
}

/** The rows only, for short lists such as staff or stations. */
export async function allPages<T>(load: Parameters<typeof fetchAllRows<T>>[0]): Promise<T[]> {
  return (await fetchAllRows<T>(load)).rows;
}
