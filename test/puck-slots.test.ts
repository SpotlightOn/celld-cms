import { env } from "cloudflare:test";
import { describe, expect, it } from "vitest";
import { migratePuckData } from "../src/lib/puck/migrate";
import { renderPuckContent } from "../src/lib/puck/render";

const legacy = {
  content: [
    { type: "Section", props: { id: "Section-1", padding: "48px", maxWidth: "1100px" } },
    { type: "Grid", props: { id: "Grid-1", columns: 2, gap: 16 } },
    { type: "Columns", props: { id: "Columns-1", columns: 2 } },
  ],
  zones: {
    "Section-1:content": [{ type: "Heading", props: { id: "Heading-1", text: "Hello", level: "2" } }],
    "Grid-1:items": [{ type: "Card", props: { id: "Card-1", title: "One", description: "First" } }],
    "Columns-1:column-1": [{ type: "Text", props: { id: "Text-1", text: "Left" } }],
  },
  root: { props: {} },
};

describe("Puck DropZone to slot migration", () => {
  it("moves legacy zones into inline slot props", () => {
    const migrated = migratePuckData(JSON.parse(JSON.stringify(legacy)));
    const section = migrated.content![0]!;
    const grid = migrated.content![1]!;
    const columns = migrated.content![2]!;
    expect((section.props.content as any[])[0]?.type).toBe("Heading");
    expect((grid.props.items as any[])[0]?.type).toBe("Card");
    expect((columns.props.column1 as any[])[0]?.type).toBe("Text");
    expect(migrated.zones).toBeUndefined();
  });

  it("leaves data without zones unchanged", () => {
    const data = { content: [{ type: "Hero", props: { id: "Hero-1", title: "Hi" } }], root: { props: {} } };
    expect(migratePuckData(JSON.parse(JSON.stringify(data)))).toEqual(data);
  });

  it("renders legacy content through slots", async () => {
    const { html } = await renderPuckContent(JSON.stringify(legacy), env, { responsiveImages: false });
    expect(html).toContain("Hello");
    expect(html).toContain("pb-card__title");
    expect(html).toContain("Left");
    expect(html).toContain('class="pb-grid pb-block"');
  });
});
