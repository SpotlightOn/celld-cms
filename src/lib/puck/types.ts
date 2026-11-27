export interface PuckComponent {
  type: string;
  props: Record<string, unknown> & { id?: string };
}

export interface PuckSlot {
  [zone: string]: PuckComponent[] | undefined;
}

export interface PuckData {
  root?: { props?: Record<string, unknown> };
  content?: PuckComponent[];
  zones?: Record<string, PuckComponent[]>;
}

export function parsePuckData(content: string | null | undefined): PuckData {
  if (!content) return { content: [], zones: {} };
  try {
    const parsed = JSON.parse(content) as PuckData;
    if (parsed && (Array.isArray(parsed.content) || parsed.zones || parsed.root)) {
      return { content: parsed.content ?? [], zones: parsed.zones ?? {}, root: parsed.root ?? { props: {} } };
    }
  } catch {
    // not JSON (legacy/empty)
  }
  return { content: [], zones: {} };
}
