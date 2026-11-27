import type { PuckComponent, PuckData } from "./types";

/** Legacy DropZone names per component, mapped to the slot prop that replaced them. */
const slotNames: Record<string, Record<string, string>> = {
  Section: { content: "content" },
  Columns: { "column-1": "column1", "column-2": "column2", "column-3": "column3" },
  Flex: { items: "items" },
  Grid: { items: "items" },
  Template: { content: "content" },
};

function migrateItems(
  items: PuckComponent[] | undefined,
  zones: Record<string, PuckComponent[]>,
): PuckComponent[] {
  return (items ?? []).map((item) => {
    const props = { ...(item.props ?? {}) } as Record<string, unknown>;
    const id = String(props.id ?? "");
    const mapping = slotNames[item.type] ?? {};

    for (const [zone, slot] of Object.entries(mapping)) {
      const legacy = zones[`${id}:${zone}`];
      if (legacy) props[slot] = legacy;
      const value = props[slot];
      if (Array.isArray(value)) props[slot] = migrateItems(value as PuckComponent[], zones);
    }

    return { ...item, props } as PuckComponent;
  });
}

/** Moves legacy DropZone `zones` into inline slot props. New data passes through unchanged. */
export function migratePuckData(data: PuckData): PuckData {
  if (!data.zones || Object.keys(data.zones).length === 0) return data;
  const { zones: _zones, ...rest } = data;
  return { ...rest, content: migrateItems(data.content ?? [], data.zones) };
}
