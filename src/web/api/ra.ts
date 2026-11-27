export function readRange(value: string | undefined): { offset: number; limit: number } {
  if (!value) return { offset: 0, limit: 25 };
  try {
    const [start, end] = JSON.parse(value) as [number, number];
    const offset = Number.isFinite(start) ? Math.max(0, Number(start)) : 0;
    const limit = Number.isFinite(end) ? Math.max(0, Number(end) - offset + 1) : 25;
    return { offset, limit: limit || 25 };
  } catch {
    return { offset: 0, limit: 25 };
  }
}

export function readSort(
  value: string | undefined,
  allowed?: string[],
  defaultField = "id",
): { field: string; order: "ASC" | "DESC" } {
  let field = defaultField;
  let order: "ASC" | "DESC" = "ASC";
  if (value) {
    try {
      const [f, o] = JSON.parse(value) as [string, string];
      if (typeof f === "string" && f) field = f;
      if (o === "ASC" || o === "DESC") order = o;
    } catch {}
  }
  if (allowed && !allowed.includes(field)) {
    field = allowed.includes(defaultField) ? defaultField : allowed[0] ?? defaultField;
  }
  return { field, order };
}

export function readFilter(value: string | undefined): Record<string, unknown> {
  if (!value) return {};
  try {
    const parsed = JSON.parse(value);
    return parsed && typeof parsed === "object" && !Array.isArray(parsed)
      ? (parsed as Record<string, unknown>)
      : {};
  } catch {
    return {};
  }
}

export function dataResponse<T>(
  data: T,
  opts?: { total?: number; offset?: number; resource?: string },
): Response {
  if (Array.isArray(data)) {
    const resource = opts?.resource ?? "data";
    const offset = opts?.offset ?? 0;
    const total = opts?.total ?? data.length;
    const start = offset;
    const end = data.length > 0 ? start + data.length - 1 : start;
    return Response.json(data, {
      headers: {
        "Content-Range": `${resource} ${start}-${end}/${total}`,
        "Access-Control-Expose-Headers": "Content-Range",
      },
    });
  }
  return Response.json(data);
}
