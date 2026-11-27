/** Page size for admin lists. Change this single value to update the lists using it. */
export const ADMIN_PER_PAGE = 30;

/** Sizes offered in the rows-per-page selector, derived from the default. */
export const ADMIN_PER_PAGE_OPTIONS = [ADMIN_PER_PAGE, ADMIN_PER_PAGE * 2, ADMIN_PER_PAGE * 3];

/**
 * List params are persisted per resource. The page size is part of the key so
 * changing ADMIN_PER_PAGE invalidates params saved under the old default.
 */
export function adminListStoreKey(resource: string): string {
  return `${resource}.listParams.v${ADMIN_PER_PAGE}`;
}
