import { useMemo, useState } from "react";
import {
  DndContext,
  DragOverlay,
  PointerSensor,
  closestCenter,
  useSensor,
  useSensors,
  type DragEndEvent,
  type DragMoveEvent,
  type DragOverEvent,
  type DragStartEvent,
} from "@dnd-kit/core";
import {
  SortableContext,
  arrayMove,
  useSortable,
  verticalListSortingStrategy,
} from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";

export type TreeFlatItem = {
  id: number;
  parentId: number | null;
  weight?: number;
  [key: string]: any;
};

export type TreeNode<T extends TreeFlatItem> = T & { children: TreeNode<T>[]; depth: number };

export type FlatProjection<T extends TreeFlatItem> = T & { depth: number };

const INDENT = 24;

function buildTree<T extends TreeFlatItem>(items: T[]): TreeNode<T>[] {
  const byId = new Map<number, TreeNode<T>>();
  for (const item of items) {
    byId.set(Number(item.id), { ...(item as any), id: Number(item.id), parentId: item.parentId == null ? null : Number(item.parentId), children: [], depth: 0 });
  }
  const roots: TreeNode<T>[] = [];
  for (const node of byId.values()) {
    const pid = node.parentId;
    if (pid != null && byId.has(pid) && pid !== node.id) {
      byId.get(pid)!.children.push(node);
    } else {
      roots.push(node);
    }
  }
  const sortNodes = (nodes: TreeNode<T>[], depth: number) => {
    nodes.sort((a, b) => Number(a.weight ?? 0) - Number(b.weight ?? 0) || Number(a.id) - Number(b.id));
    for (const n of nodes) {
      n.depth = depth;
      sortNodes(n.children, depth + 1);
    }
  };
  sortNodes(roots, 0);
  return roots;
}

export function flattenTree<T extends TreeFlatItem>(items: T[]): FlatProjection<T>[] {
  const roots = buildTree(items);
  const out: FlatProjection<T>[] = [];
  const walk = (nodes: TreeNode<T>[]) => {
    for (const n of nodes) {
      const { children, ...rest } = n as any;
      out.push(rest as FlatProjection<T>);
      walk(n.children);
    }
  };
  walk(roots);
  return out;
}

function getProjection<T extends TreeFlatItem>(
  items: FlatProjection<T>[],
  activeId: number,
  overId: number,
  dragDepth: number,
  indentationWidth: number,
): { depth: number; parentId: number | null } {
  const overIndex = items.findIndex((i) => i.id === overId);
  const activeIndex = items.findIndex((i) => i.id === activeId);
  const activeItem = items[activeIndex];
  const newItems = arrayMove(items, activeIndex, overIndex);
  const previousItem = newItems[overIndex - 1];
  const nextItem = newItems[overIndex + 1];
  const projectedDepth = (activeItem?.depth ?? 0) + dragDepth;
  const maxDepth = previousItem ? previousItem.depth + 1 : 0;
  const minDepth = nextItem ? nextItem.depth : 0;
  let depth = projectedDepth;
  if (depth > maxDepth) depth = maxDepth;
  if (depth < minDepth) depth = minDepth;
  if (depth < 0) depth = 0;

  let parentId: number | null = null;
  if (depth === 0) {
    parentId = null;
  } else if (depth === (previousItem?.depth ?? 0)) {
    parentId = previousItem?.parentId ?? null;
  } else if (depth > (previousItem?.depth ?? 0)) {
    parentId = previousItem?.id ?? null;
  } else {
    // find parent at depth-1 above
    for (let i = overIndex - 1; i >= 0; i--) {
      const it = newItems[i];
      if (it && it.depth === depth - 1) {
        parentId = it.id;
        break;
      }
      if (it && it.depth < depth - 1) {
        parentId = it.depth === 0 ? it.id : it.id;
        break;
      }
    }
  }
  // prevent making item its own descendant handled by caller; basic guard
  return { depth, parentId };
}

function isDescendant<T extends TreeFlatItem>(items: T[], parentId: number | null, childId: number): boolean {
  if (parentId == null) return false;
  if (parentId === childId) return true;
  const byId = new Map(items.map((i) => [Number(i.id), i]));
  let cur = byId.get(parentId);
  const seen = new Set<number>();
  while (cur) {
    if (cur.id === childId) return true;
    if (seen.has(cur.id)) return false;
    seen.add(cur.id);
    const pid = cur.parentId == null ? null : Number(cur.parentId);
    if (pid == null) return false;
    if (pid === childId) return true;
    cur = byId.get(pid);
  }
  return false;
}

export function computeReorder<T extends TreeFlatItem>(
  flat: FlatProjection<T>[],
  activeId: number,
  overId: number,
  dragDepth: number,
): { updates: { id: number; parentId: number | null; weight: number }[]; nextItems: T[] } | null {
  if (activeId === overId) return null;
  const activeIndex = flat.findIndex((i) => i.id === activeId);
  const overIndex = flat.findIndex((i) => i.id === overId);
  if (activeIndex < 0 || overIndex < 0) return null;
  const projected = getProjection(flat, activeId, overId, dragDepth, INDENT);
  const original = flat.map((i) => ({ id: i.id, parentId: i.parentId }));
  if (isDescendant(original as any, projected.parentId, activeId)) return null;

  const moved = arrayMove(flat, activeIndex, overIndex).map((item) =>
    item.id === activeId ? { ...item, parentId: projected.parentId, depth: projected.depth } : item,
  );

  // recompute weights per sibling group in new visual order
  const counters = new Map<string, number>();
  const nextFlat = moved.map((item) => {
    const key = item.parentId == null ? "root" : `p:${item.parentId}`;
    const w = (counters.get(key) ?? 0) * 10;
    counters.set(key, (counters.get(key) ?? 0) + 1);
    return { ...item, weight: w };
  });

  const byIdOrig = new Map(flat.map((i) => [i.id, i]));
  const updates: { id: number; parentId: number | null; weight: number }[] = [];
  const nextItems = nextFlat.map((item) => {
    const orig = byIdOrig.get(item.id)!;
    if (!orig || orig.parentId !== item.parentId || Number(orig.weight ?? 0) !== item.weight) {
      updates.push({ id: item.id, parentId: item.parentId, weight: item.weight });
    }
    const { depth: _d, ...rest } = item as any;
    return rest as T;
  });

  if (updates.length === 0) return null;
  return { updates, nextItems };
}

function SortableRow({
  id,
  depth,
  children,
}: {
  id: number;
  depth: number;
  children: React.ReactNode;
}) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({ id });
  const style: React.CSSProperties = {
    transform: CSS.Transform.toString(transform),
    transition,
    opacity: isDragging ? 0.4 : 1,
    paddingLeft: 8 + depth * INDENT,
    display: "flex",
    alignItems: "center",
    gap: 8,
    borderTop: "1px solid #e5e7eb",
    background: "#fff",
    minHeight: 40,
  };
  return (
    <div ref={setNodeRef} style={style} {...attributes}>
      <button
        type="button"
        {...listeners}
        style={{
          cursor: "grab",
          border: "1px solid #d1d5db",
          background: "#f9fafb",
          borderRadius: 4,
          width: 24,
          height: 24,
          lineHeight: "22px",
          padding: 0,
          flex: "0 0 auto",
        }}
        aria-label="Drag"
        title="Drag to reorder"
      >
        ⋮⋮
      </button>
      <div style={{ flex: 1, minWidth: 0 }}>{children}</div>
    </div>
  );
}

export function SortableTree<T extends TreeFlatItem>({
  items,
  renderLabel,
  onReorder,
  onRowClick,
  emptyText = "No items.",
  disabled = false,
}: {
  items: T[];
  renderLabel: (item: FlatProjection<T>) => React.ReactNode;
  onReorder: (updates: { id: number; parentId: number | null; weight: number }[], nextItems: T[]) => Promise<void> | void;
  onRowClick?: (item: FlatProjection<T>) => void;
  emptyText?: string;
  disabled?: boolean;
}) {
  const sensors = useSensors(useSensor(PointerSensor, { activationConstraint: { distance: 6 } }));
  const [activeId, setActiveId] = useState<number | null>(null);
  const [overId, setOverId] = useState<number | null>(null);
  const [offsetLeft, setOffsetLeft] = useState(0);

  const flat = useMemo(() => flattenTree(items), [items]);

  const projectedDepth = useMemo(() => {
    if (activeId == null || overId == null) return 0;
    return getProjection(flat, activeId, overId, Math.round(offsetLeft / INDENT), INDENT).depth;
  }, [activeId, overId, offsetLeft, flat]);

  const onDragStart = (e: DragStartEvent) => setActiveId(Number(e.active.id));
  const onDragMove = (e: DragMoveEvent) => setOffsetLeft(e.delta.x);
  const onDragOver = (e: DragOverEvent) => setOverId(e.over ? Number(e.over.id) : null);
  const onDragCancel = () => {
    setActiveId(null);
    setOverId(null);
    setOffsetLeft(0);
  };
  const onDragEnd = async (e: DragEndEvent) => {
    const { active, over } = e;
    const a = activeId;
    const o = over ? Number(over.id) : null;
    const depthDelta = Math.round(offsetLeft / INDENT);
    setActiveId(null);
    setOverId(null);
    setOffsetLeft(0);
    if (disabled || a == null || o == null) return;
    const result = computeReorder(flat, a, o, depthDelta);
    if (result && result.updates.length) {
      await onReorder(result.updates, result.nextItems);
    }
  };

  if (flat.length === 0) {
    return <div style={{ fontSize: 13, color: "#6b7280" }}>{emptyText}</div>;
  }

  const activeItem = activeId != null ? flat.find((i) => i.id === activeId) : null;

  return (
    <DndContext
      sensors={sensors}
      collisionDetection={closestCenter}
      onDragStart={onDragStart}
      onDragMove={onDragMove}
      onDragOver={onDragOver}
      onDragEnd={onDragEnd}
      onDragCancel={onDragCancel}
    >
      <SortableContext items={flat.map((i) => i.id)} strategy={verticalListSortingStrategy}>
        <div style={{ border: "1px solid #e5e7eb", borderRadius: 6, overflow: "hidden" }}>
          {flat.map((item) => {
            const depth = item.id === activeId ? projectedDepth : item.depth;
            return (
              <SortableRow key={item.id} id={item.id} depth={depth}>
                <div
                  role={onRowClick ? "button" : undefined}
                  tabIndex={onRowClick ? 0 : undefined}
                  onClick={() => onRowClick?.(item)}
                  onKeyDown={(e) => {
                    if (onRowClick && (e.key === "Enter" || e.key === " ")) onRowClick(item);
                  }}
                  style={{ cursor: onRowClick ? "pointer" : "default", padding: "8px 4px", minWidth: 0 }}
                >
                  {renderLabel(item)}
                </div>
              </SortableRow>
            );
          })}
        </div>
      </SortableContext>
      <DragOverlay>
        {activeItem ? (
          <div style={{ padding: "8px 12px", background: "#fff", border: "1px solid #d1d5db", borderRadius: 6, boxShadow: "0 4px 12px rgba(0,0,0,0.12)" }}>
            {renderLabel(activeItem)}
          </div>
        ) : null}
      </DragOverlay>
    </DndContext>
  );
}
