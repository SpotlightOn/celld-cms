import { useState } from "react";
import type { Config, Data } from "@puckeditor/core";
import { createUsePuck, FieldLabel } from "@puckeditor/core";
import { useGetList, useGetMany, useRecordContext } from "react-admin";
import { heroBackground, heroBackgroundChoices } from "../../../lib/puck/colors";
import { MediaPicker } from "../components/MediaPicker";

const usePuck = createUsePuck();

function mediaField(label = "Image"): any {
  return {
    type: "custom",
    label,
    render: ({ value, onChange }: any) => (
      <FieldLabel label={label}>
        <MediaPicker value={value} onChange={onChange} mode="url" variant="field" />
      </FieldLabel>
    ),
  };
}

function CarouselEditor({ slides = [] }: { slides?: any[] }) {
  const items = Array.isArray(slides) ? slides : [];
  const [index, setIndex] = useState(0);
  const count = items.length;
  const current = count > 0 ? Math.min(index, count - 1) : 0;

  if (count === 0) {
    return <div className="pb-template pb-block">No slides</div>;
  }

  const go = (delta: number) => (e: any) => {
    e.preventDefault();
    e.stopPropagation();
    setIndex((i) => (i + delta + count) % count);
  };
  const slide = items[current] || {};
  const image = String(slide.image ?? "").trim();
  const heading = String(slide.heading ?? "").trim();
  const text = String(slide.text ?? "").trim();
  const buttonLabel = String(slide.buttonLabel ?? "").trim();

  return (
    <div className="pb-carousel pb-block" style={{ border: "1px solid var(--pb-border)", borderRadius: "var(--pb-radius)" }}>
      <div className="pb-carousel__viewport">
        <div className="pb-carousel__slides">
          <div className="pb-carousel__slide">
            {image ? (
              <img src={image} alt="" style={{ width: "100%", aspectRatio: "16 / 9", objectFit: "cover", display: "block" }} />
            ) : (
              <div className="pb-image-empty">No image</div>
            )}
            {(heading || text || buttonLabel) ? (
              <div style={{ display: "grid", gap: 8, padding: 16 }}>
                {heading ? <h3 style={{ margin: 0 }}>{heading}</h3> : null}
                {text ? <p style={{ margin: 0, whiteSpace: "pre-wrap" }}>{text}</p> : null}
                {buttonLabel ? <span className="pb-button">{buttonLabel}</span> : null}
              </div>
            ) : null}
          </div>
        </div>
      </div>
      {count > 1 ? (
        <div className="pb-carousel__controls">
          <button type="button" className="pb-carousel__nav" onClick={go(-1)} onPointerDown={(e) => e.stopPropagation()} aria-label="Previous slide">‹</button>
          <div className="pb-carousel__dots">
            {items.map((_, i) => (
              <button
                key={i}
                type="button"
                className={`pb-carousel__dot${i === current ? " pb-carousel__dot--active" : ""}`}
                onClick={(e) => { e.preventDefault(); e.stopPropagation(); setIndex(i); }}
                onPointerDown={(e) => e.stopPropagation()}
                aria-label={`Slide ${i + 1}`}
              />
            ))}
          </div>
          <button type="button" className="pb-carousel__nav" onClick={go(1)} onPointerDown={(e) => e.stopPropagation()} aria-label="Next slide">›</button>
        </div>
      ) : null}
    </div>
  );
}

function updateProps(data: Data, id: string, props: Record<string, unknown>): Data {
  const walk = (items: any[] = []): any[] =>
    items.map((item) => {
      if (!item) return item;
      const next = item.props?.id === id ? { ...item, props: { ...item.props, ...props } } : item;
      const slots: Record<string, unknown> = {};
      for (const [key, value] of Object.entries(next.props ?? {})) {
        if (Array.isArray(value)) slots[key] = walk(value as any[]);
      }
      return Object.keys(slots).length ? { ...next, props: { ...next.props, ...slots } } : next;
    });
  return { ...data, content: walk((data.content as any[]) || []) } as Data;
}

const placeholders = [
  { id: "p1", title: "Sample subpage", thumbnailId: null },
  { id: "p2", title: "Sample subpage", thumbnailId: null },
  { id: "p3", title: "Sample subpage", thumbnailId: null },
];

function ChildPagesPreview({ title }: { title?: string }) {
  const record = useRecordContext();
  const pageId = record?.id;
  const enabled = pageId != null;
  const { data: children = [] } = useGetList(
    "pages",
    { pagination: { page: 1, perPage: 12 }, sort: { field: "weight", order: "ASC" }, filter: { parentId: pageId, published: true } },
    { enabled },
  );
  const ids = children.map((item: any) => item.thumbnailId).filter(Boolean);
  const { data: media = [] } = useGetMany("media", { ids }, { enabled: ids.length > 0 });
  const urls = new Map(media.map((item: any) => [item.id, item.url]));
  const items = children.length > 0 ? children : placeholders;

  return (
    <div className="pb-teaser pb-block">
      {String(title || "").trim() ? <h2 className="pb-teaser__title">{String(title).trim()}</h2> : null}
      <div className="pb-teaser__grid">
        {items.map((item: any) => {
          const url = item.thumbnailId ? urls.get(item.thumbnailId) : undefined;
          return (
            <div className="pb-teaser__card" key={String(item.id)}>
              {url ? (
                <img className="pb-teaser__card-image" src={url} alt="" />
              ) : (
                <div className="pb-teaser__card-image" style={{ display: "grid", placeItems: "center", color: "#9ca3af", fontSize: 24 }} aria-label="No image">▣</div>
              )}
              <span className="pb-teaser__card-title">{item.title}</span>
            </div>
          );
        })}
      </div>
      {children.length === 0 ? (
        <div style={{ color: "#6b7280", fontSize: 12 }}>No published subpages yet — showing placeholders.</div>
      ) : null}
    </div>
  );
}

function BlogArchivePreview({ title, perPage }: { title?: string; perPage?: number }) {
  const { data: posts = [] } = useGetList("posts", {
    pagination: { page: 1, perPage: Math.min(24, Math.max(1, Number(perPage) || 6)) },
    sort: { field: "createdAt", order: "DESC" },
    filter: { published: true },
  });
  const ids = posts.map((item: any) => item.thumbnailId).filter(Boolean);
  const { data: media = [] } = useGetMany("media", { ids }, { enabled: ids.length > 0 });
  const urls = new Map(media.map((item: any) => [item.id, item.url]));

  return (
    <div className="pb-posts pb-block">
      {String(title || "").trim() ? <h2 className="pb-posts__title">{String(title).trim()}</h2> : null}
      <div className="pb-posts__grid">
        {posts.map((post: any) => {
          const url = post.thumbnailId ? urls.get(post.thumbnailId) : undefined;
          return (
            <div className="pb-posts__card" key={String(post.id)}>
              {url ? <img className="pb-posts__card-image" src={url} alt="" /> : <div className="pb-posts__card-image" style={{ display: "grid", placeItems: "center", color: "#9ca3af", fontSize: 24 }} aria-label="No image">▣</div>}
              <span className="pb-posts__card-date">{(post.createdAt ?? "").toString().slice(0, 10)}</span>
              <span className="pb-posts__card-title">{post.title}</span>
            </div>
          );
        })}
      </div>
      <nav className="pagination" aria-label="Pagination">
        <span className="pagination__link pagination__link--current" aria-current="page">1</span>
        <a className="pagination__link" href="#" onClick={(e) => e.preventDefault()}>2</a>
        <a className="pagination__link" href="#" onClick={(e) => e.preventDefault()}>3</a>
        <a className="pagination__link" href="#" onClick={(e) => e.preventDefault()} rel="next" aria-label="Next page">›</a>
      </nav>
    </div>
  );
}

export const puckConfig: Config = {
  categories: {
    typography: { title: "Typography", components: ["Heading", "Text", "RichText"] },
    layout: { title: "Layout", components: ["Section", "Columns", "Flex", "Grid", "Space"] },
    content: { title: "Content", components: ["Hero", "Card", "FeatureGrid", "FeatureSplit", "Logos", "Stats", "CTA", "ChildPages", "BlogArchive"] },
    actions: { title: "Actions", components: ["Button", "Form"] },
    media: { title: "Media", components: ["Image", "Carousel"] },
    other: { title: "Other", components: ["Spacer", "Template", "Teaser", "ContactForm"] },
  },
  components: {
    Heading: {
      fields: {
        text: { type: "text", label: "Text" },
        level: {
          type: "select",
          label: "Level",
          options: [
            { label: "H1", value: "1" },
            { label: "H2", value: "2" },
            { label: "H3", value: "3" },
            { label: "H4", value: "4" },
            { label: "H5", value: "5" },
            { label: "H6", value: "6" },
          ],
        },
      },
      defaultProps: { text: "Heading", level: "2" },
      render: ({ text, level, id }: any) => {
        const appStateData = usePuck((s) => s.appState.data);
        const dispatch = usePuck((s) => s.dispatch);
        const Tag = (`h${Number(level) || 2}`) as any;
        return (
          <Tag
            className="pb-heading pb-block"
            contentEditable
            suppressContentEditableWarning
            style={{ outline: "none", minHeight: "1em", cursor: "text" }}
            onPointerDown={(e: any) => e.stopPropagation()}
            onKeyDown={(e: any) => e.stopPropagation()}
            onBlur={(e: any) => {
              const next = e.currentTarget.innerText ?? "";
              if (id && next !== (text ?? "")) {
                dispatch({ type: "setData", data: updateProps(appStateData, id, { text: next }) });
              }
            }}
          >
            {text}
          </Tag>
        );
      },
    },
    Text: {
      fields: {
        text: { type: "textarea", label: "Text" },
      },
      defaultProps: { text: "Text" },
      render: ({ text, id }: any) => {
        const appStateData = usePuck((s) => s.appState.data);
        const dispatch = usePuck((s) => s.dispatch);
        return (
          <p
            className="pb-text pb-block"
            contentEditable
            suppressContentEditableWarning
            style={{ outline: "none", minHeight: "1em", cursor: "text" }}
            onPointerDown={(e: any) => e.stopPropagation()}
            onKeyDown={(e: any) => e.stopPropagation()}
            onBlur={(e: any) => {
              const next = e.currentTarget.innerText ?? "";
              if (id && next !== (text ?? "")) {
                dispatch({ type: "setData", data: updateProps(appStateData, id, { text: next }) });
              }
            }}
          >
            {text}
          </p>
        );
      },
    },
    RichText: {
      fields: {
        content: { type: "textarea", label: "Content (HTML)" },
      },
      defaultProps: { content: "<p>Rich text</p>" },
      render: ({ content }) => <div className="pb-richtext prose pb-block" dangerouslySetInnerHTML={{ __html: content || "" }} />,
    },
    Button: {
      fields: {
        label: { type: "text", label: "Label", contentEditable: true } as any,
        href: { type: "text", label: "URL" },
      },
      defaultProps: { label: "Button", href: "#" },
      render: ({ label, href }) => (
        <a className="pb-button pb-block" href={href || "#"} onClick={(e) => e.preventDefault()}>
          {label}
        </a>
      ),
    },
    Image: {
      fields: {
        src: mediaField("Image"),
        alt: { type: "text", label: "Alt text" },
        caption: { type: "text", label: "Caption" },
        credit: { type: "text", label: "Credit" },
      },
      defaultProps: { src: "", alt: "", caption: "", credit: "" },
      render: ({ src, alt, caption, credit }) => {
        if (!src) return <div className="pb-image-empty pb-block">No image</div>;
        const cap = String(caption || "").trim();
        const cred = String(credit || "").trim();
        if (!cap && !cred) return <img className="pb-image pb-block" src={src} alt={alt || ""} />;
        return (
          <figure className="pb-image-figure pb-block">
            <img className="pb-image" src={src} alt={alt || ""} />
            <figcaption className="pb-figcaption">
              {cap ? <span className="pb-figcaption-text">{cap}</span> : null}
              {cred ? <span className="pb-figcaption-credit">{cred}</span> : null}
            </figcaption>
          </figure>
        );
      },
    },
    Card: {
      fields: {
        title: { type: "text", label: "Title", contentEditable: true } as any,
        description: { type: "textarea", label: "Description", contentEditable: true } as any,
        variant: {
          type: "select",
          label: "Style",
          options: [
            { label: "Light", value: "light" },
            { label: "Dark", value: "dark" },
          ],
        },
      },
      defaultProps: { title: "Title", description: "Description", variant: "light" },
      render: ({ title, description, variant }) => {
        const dark = String(variant) === "dark";
        return (
          <div className={`pb-card pb-block${dark ? " pb-card--dark" : ""}`}>
            <div className="pb-card__title">{title}</div>
            <div className="pb-card__description">{description}</div>
          </div>
        );
      },
    },
    Section: {
      fields: {
        padding: {
          type: "select",
          label: "Padding",
          options: [
            { label: "None", value: "0px" },
            { label: "S", value: "24px" },
            { label: "M", value: "48px" },
            { label: "L", value: "80px" },
          ],
        },
        maxWidth: {
          type: "select",
          label: "Max width",
          options: [
            { label: "Full", value: "none" },
            { label: "Narrow", value: "720px" },
            { label: "Default", value: "1100px" },
            { label: "Wide", value: "1400px" },
          ],
        },
        content: { type: "slot" },
      },
      defaultProps: { padding: "48px", maxWidth: "1100px", content: [] },
      render: ({ padding, maxWidth, content: Content }) => (
        <section
          className="pb-section pb-block"
          style={
            {
              "--pb-section-padding": padding || "48px",
              "--pb-section-max": maxWidth && maxWidth !== "none" ? maxWidth : "none",
            } as React.CSSProperties
          }
        >
          <Content />
        </section>
      ),
    },
    Columns: {
      fields: {
        columns: {
          type: "select",
          label: "Columns",
          options: [
            { label: "2", value: 2 },
            { label: "3", value: 3 },
          ],
        },
        column1: { type: "slot" },
        column2: { type: "slot" },
        column3: { type: "slot" },
      },
      defaultProps: { columns: 2, column1: [], column2: [], column3: [] },
      render: ({ columns, column1: C1, column2: C2, column3: C3 }) => {
        const count = Number(columns) === 3 ? 3 : 2;
        const slots = [C1, C2, C3];
        return (
          <div className="pb-columns pb-block" data-columns={count}>
            <div className="pb-columns__grid" style={{ "--pb-columns": count } as React.CSSProperties}>
              {slots.slice(0, count).map((Slot, i) => (
                <div className="pb-columns__col" key={i}>
                  <Slot />
                </div>
              ))}
            </div>
          </div>
        );
      },
    },
    Flex: {
      fields: {
        direction: { type: "radio", label: "Direction", options: [{ label: "Row", value: "row" }, { label: "Column", value: "column" }] },
        gap: { type: "number", label: "Gap (px)", min: 0 },
        wrap: { type: "radio", label: "Wrap", options: [{ label: "Wrap", value: "wrap" }, { label: "No wrap", value: "nowrap" }] },
        items: { type: "slot" },
      },
      defaultProps: { direction: "row", gap: 16, wrap: "wrap", items: [] },
      render: ({ direction, gap, wrap, items: Items }) => (
        <Items
          className="pb-flex pb-block"
          style={
            {
              "--pb-flex-direction": direction || "row",
              "--pb-flex-wrap": wrap || "wrap",
              gap: Number(gap) || 0,
              minHeight: 40,
            } as React.CSSProperties
          }
        />
      ),
    },
    Grid: {
      fields: {
        columns: { type: "number", label: "Columns", min: 1, max: 6 },
        gap: { type: "number", label: "Gap (px)", min: 0 },
        items: { type: "slot" },
      },
      defaultProps: { columns: 3, gap: 16, items: [] },
      render: ({ columns, gap, items: Items }) => (
        <Items
          className="pb-grid pb-block"
          style={
            {
              "--pb-grid-cols": Math.max(1, Number(columns) || 3),
              gap: Number(gap) || 0,
              minHeight: 40,
            } as React.CSSProperties
          }
        />
      ),
    },
    Space: {
      fields: {
        size: { type: "select", label: "Size", options: [{ label: "8px", value: "8px" }, { label: "16px", value: "16px" }, { label: "24px", value: "24px" }, { label: "32px", value: "32px" }, { label: "48px", value: "48px" }, { label: "64px", value: "64px" }] },
      },
      defaultProps: { size: "24px" },
      render: ({ size }) => <div className="pb-space pb-block" style={{ height: size || "24px" }} />,
    },
    Spacer: {
      fields: { size: { type: "number", label: "Height (px)", min: 0, max: 400 } },
      defaultProps: { size: 24 },
      render: ({ size }) => <div className="pb-spacer pb-block" style={{ height: Number(size) || 0 }} />,
    },
    Hero: {
      fields: {
        title: { type: "text", label: "Title", contentEditable: true } as any,
        description: { type: "textarea", label: "Description", contentEditable: true } as any,
        align: { type: "radio", label: "Align", options: [{ label: "Left", value: "left" }, { label: "Center", value: "center" }] },
        backgroundColor: { type: "select", label: "Background color", options: heroBackgroundChoices },
        backgroundImage: mediaField("Background image"),
      },
      defaultProps: { title: "Hero title", description: "Description", align: "center", backgroundColor: "none", backgroundImage: "" },
      render: ({ title, description, align, backgroundColor, backgroundImage }) => {
        const image = String(backgroundImage || "").trim();
        const palette = heroBackground(backgroundColor);
        return (
          <section
            className="pb-hero pb-block"
            style={
              {
                "--pb-hero-bg": image
                  ? `linear-gradient(rgba(0,0,0,0.45), rgba(0,0,0,0.45)), url(${image}) center / cover no-repeat`
                  : palette.background || undefined,
                "--pb-hero-fg": image ? "#ffffff" : palette.color || undefined,
                "--pb-hero-align": align || "center",
              } as React.CSSProperties
            }
          >
            <h1 className="pb-hero__title">{title}</h1>
            <p className="pb-hero__description">{description}</p>
          </section>
        );
      },
    },
    FeatureGrid: {
      label: "Feature Grid",
      fields: {
        title: { type: "text", label: "Title" },
        items: {
          type: "array",
          label: "Features",
          arrayFields: {
            title: { type: "text", label: "Title" },
            description: { type: "textarea", label: "Description" },
          },
          defaultItemProps: { title: "Feature", description: "Description" },
          getItemSummary: (item: any, i?: number) => item?.title || `Feature ${(i ?? 0) + 1}`,
        },
      },
      defaultProps: { title: "Features", items: [{ title: "Feature", description: "Description" }] },
      render: ({ title, items = [] }) => (
        <section className="pb-features pb-block">
          {title ? <h2 className="pb-features__title">{title}</h2> : null}
          <div className="pb-features__grid">
            {(Array.isArray(items) ? items : []).map((it: any, i: number) => (
              <div className="pb-features__item" key={i}>
                <div className="pb-features__item-title">{it.title}</div>
                <div className="pb-features__item-text">{it.description}</div>
              </div>
            ))}
          </div>
        </section>
      ),
    },
    FeatureSplit: {
      label: "Feature Split",
      fields: {
        title: { type: "text", label: "Title" },
        description: { type: "textarea", label: "Description" },
        image: mediaField("Image"),
      },
      defaultProps: { title: "Feature", description: "Description", image: "" },
      render: ({ title, description, image }) => (
        <section className="pb-split pb-block">
          <div className="pb-split__text">
            <h2 className="pb-split__title">{title}</h2>
            <p className="pb-split__description">{description}</p>
          </div>
          <div className="pb-split__media">
            {image ? <img className="pb-split__image" src={image} alt="" /> : <div className="pb-image-empty">No image</div>}
          </div>
        </section>
      ),
    },
    Logos: {
      fields: {
        items: {
          type: "array",
          label: "Logos",
          arrayFields: {
            alt: { type: "text", label: "Alt text" },
            imageUrl: mediaField("Image"),
          },
          defaultItemProps: { alt: "Logo", imageUrl: "" },
          getItemSummary: (item: any, i?: number) => item?.alt || `Logo ${(i ?? 0) + 1}`,
        },
      },
      defaultProps: { items: [] },
      render: ({ items = [] }) => (
        <div className="pb-logos pb-block">
          {(Array.isArray(items) ? items : []).map((l: any, i: number) => (l?.imageUrl ? <img className="pb-logos__item" key={i} src={l.imageUrl} alt={l.alt || ""} /> : null))}
        </div>
      ),
    },
    Stats: {
      fields: {
        items: {
          type: "array",
          label: "Stats",
          arrayFields: {
            value: { type: "text", label: "Value" },
            label: { type: "text", label: "Label" },
          },
          defaultItemProps: { value: "100%", label: "Label" },
          getItemSummary: (item: any, i?: number) => item?.label || `Stat ${(i ?? 0) + 1}`,
        },
      },
      defaultProps: { items: [{ value: "100%", label: "Label" }] },
      render: ({ items = [] }) => (
        <div className="pb-stats pb-block">
          {(Array.isArray(items) ? items : []).map((it: any, i: number) => (
            <div className="pb-stats__item" key={i}>
              <div className="pb-stats__value">{it.value}</div>
              <div className="pb-stats__label">{it.label}</div>
            </div>
          ))}
        </div>
      ),
    },
    CTA: {
      label: "CTA",
      fields: {
        title: { type: "text", label: "Title", contentEditable: true } as any,
        description: { type: "textarea", label: "Description", contentEditable: true } as any,
        buttonLabel: { type: "text", label: "Button label" },
        buttonHref: { type: "text", label: "Button link" },
      },
      defaultProps: { title: "Ready?", description: "Join us.", buttonLabel: "Get started", buttonHref: "#" },
      render: ({ title, description, buttonLabel, buttonHref }) => (
        <section className="pb-cta pb-block">
          <h2 className="pb-cta__title">{title}</h2>
          <p className="pb-cta__description">{description}</p>
          {buttonLabel ? <a className="pb-button pb-cta__action" href={buttonHref || "#"} onClick={(e) => e.preventDefault()}>{buttonLabel}</a> : null}
        </section>
      ),
    },
    Carousel: {
      fields: {
        slides: {
          type: "array",
          label: "Slides",
          arrayFields: {
            image: mediaField("Image"),
            heading: { type: "text", label: "Heading" },
            text: { type: "textarea", label: "Text" },
            buttonLabel: { type: "text", label: "Button label" },
            buttonHref: { type: "text", label: "Button link" },
          },
          defaultItemProps: { image: "", heading: "Slide", text: "", buttonLabel: "", buttonHref: "" },
          getItemSummary: (item: any, i?: number) => item?.heading || `Slide ${(i ?? 0) + 1}`,
        },
      },
      defaultProps: { slides: [{ image: "", heading: "Slide 1", text: "", buttonLabel: "", buttonHref: "" }] },
      render: ({ slides = [] }) => <CarouselEditor slides={slides} />,
    },
    Template: {
      fields: { content: { type: "slot" } },
      defaultProps: { content: [] },
      render: ({ content: Content }) => (
        <div className="pb-template pb-block">
          <Content />
        </div>
      ),
    },
    Teaser: {
      fields: {
        title: { type: "text", label: "Title" },
        count: { type: "number", label: "Number of pages", min: 1, max: 12 },
      },
      defaultProps: { title: "Latest pages", count: 3 },
      render: ({ title, count }) => (
        <div className="pb-teaser pb-block">
          {title ? <h2 className="pb-teaser__title">{title}</h2> : null}
          <div className="pb-teaser__grid">
            {Array.from({ length: Math.min(Number(count) || 3, 6) }, (_, i) => (
              <div className="pb-teaser__card" key={i}>
                <div className="pb-teaser__card-image" style={{ display: "grid", placeItems: "center", color: "#9ca3af", fontSize: 24 }} aria-label="No image">▣</div>
                <span className="pb-teaser__card-title">Page {i + 1}</span>
              </div>
            ))}
          </div>
        </div>
      ),
    },
    ChildPages: {
      fields: {
        title: { type: "text", label: "Title" },
      },
      defaultProps: { title: "" },
      render: ({ title }) => <ChildPagesPreview title={String(title ?? "")} />,
    },
    BlogArchive: {
      fields: {
        title: { type: "text", label: "Title" },
        perPage: { type: "number", label: "Posts per page", min: 1, max: 24 },
      },
      defaultProps: { title: "Latest posts", perPage: 6 },
      render: ({ title, perPage }) => <BlogArchivePreview title={String(title ?? "")} perPage={Number(perPage) || 6} />,
    },
    ContactForm: {
      fields: {
        title: { type: "text", label: "Title" },
        text: { type: "textarea", label: "Text above form" },
      },
      defaultProps: {
        title: "",
        text: "Write to the operator of this site; the message goes out by mail.",
      },
      render: ({ title, text }) => (
        <div className="pb-contact pb-block">
          {String(title || "").trim() ? <h2 className="pb-contact__title">{String(title).trim()}</h2> : null}
          <p className="pb-contact__text">
            {String(text || "").trim() || "Write to the operator of this site; the message goes out by mail."}
          </p>
          <label style={{ display: "grid", gap: 4, fontSize: 14 }}>
            <span>Name</span>
            <input disabled style={{ padding: "8px 10px", border: "1px solid #d0d7de", borderRadius: 6, background: "#f9fafb" }} />
          </label>
          <label style={{ display: "grid", gap: 4, fontSize: 14 }}>
            <span>Email</span>
            <input disabled style={{ padding: "8px 10px", border: "1px solid #d0d7de", borderRadius: 6, background: "#f9fafb" }} />
          </label>
          <label style={{ display: "grid", gap: 4, fontSize: 14 }}>
            <span>Message</span>
            <textarea disabled rows={5} style={{ padding: "8px 10px", border: "1px solid #d0d7de", borderRadius: 6, background: "#f9fafb", resize: "vertical" }} />
          </label>
          <div style={{ fontSize: 12, color: "#6b7280", border: "1px dashed #d0d7de", borderRadius: 6, padding: "8px 10px", background: "#f9fafb" }}>
            Turnstile verification (shown on published page)
          </div>
          <div><span className="pb-button">Send</span></div>
        </div>
      ),
    },
    Form: {
      fields: {
        submitLabel: { type: "text", label: "Submit button label" },
        fields: {
          type: "array",
          label: "Fields",
          arrayFields: {
            label: { type: "text", label: "Label" },
            name: { type: "text", label: "Field name" },
            type: {
              type: "select",
              label: "Type",
              options: [
                { label: "Text", value: "text" },
                { label: "Email", value: "email" },
                { label: "Textarea", value: "textarea" },
                { label: "Number", value: "number" },
                { label: "Phone", value: "tel" },
                { label: "URL", value: "url" },
                { label: "Date", value: "date" },
                { label: "Checkbox", value: "checkbox" },
                { label: "Select", value: "select" },
              ],
            },
            required: { type: "radio", label: "Required", options: [{ label: "Yes", value: true }, { label: "No", value: false }] },
            placeholder: { type: "text", label: "Placeholder" },
            options: { type: "text", label: "Options (comma-separated, for select)" },
          },
          defaultItemProps: { label: "Field", name: "field", type: "text", required: false, placeholder: "", options: "" },
          getItemSummary: (item: any, i?: number) => item?.label || item?.name || `Field ${(i ?? 0) + 1}`,
        },
      },
      defaultProps: {
        submitLabel: "Submit",
        fields: [
          { label: "Name", name: "name", type: "text", required: true, placeholder: "", options: "" },
          { label: "Email", name: "email", type: "email", required: true, placeholder: "", options: "" },
          { label: "Message", name: "message", type: "textarea", required: true, placeholder: "", options: "" },
        ],
      },
      render: ({ fields = [], submitLabel }) => (
        <div className="pb-form pb-block">
          <div className="pb-card__title">Form ({Array.isArray(fields) ? fields.length : 0} fields)</div>
          <div style={{ display: "grid", gap: 6 }}>
            {(Array.isArray(fields) ? fields : []).map((f: any, i: number) => (
              <div className="pb-stats__label" key={i}>
                {(f?.label || f?.name || `Field ${i + 1}`)} ({f?.type || "text"}{f?.required ? ", required" : ""})
              </div>
            ))}
          </div>
          <div><span className="pb-button">{submitLabel || "Submit"}</span></div>
        </div>
      ),
    },
  },
};