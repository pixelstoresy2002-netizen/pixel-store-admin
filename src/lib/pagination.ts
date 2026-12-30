export const managementPageSize = 7;
export const selectorPageSize = 5;

/** Keep a route back to earlier pages even when the result set shrinks. */
export function paginationState(page: number, totalPages: number) {
  const lastPage = Math.max(1, totalPages);
  return { lastPage, show: page > 1 || totalPages > 1, canPrevious: page > 1, canNext: page < totalPages };
}
