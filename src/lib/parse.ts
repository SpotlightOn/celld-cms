/** Small parsing helpers shared across domains and APIs. */

export function parseId(value: string | number | null | undefined): number | null {
  const id = typeof value === "number" ? value : Number(value);
  return Number.isSafeInteger(id) ? id : null;
}
