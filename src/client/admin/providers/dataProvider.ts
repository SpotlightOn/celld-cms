import simpleRestProvider from "ra-data-simple-rest";
import { fetchUtils, type CreateParams, type DataProvider, type UpdateParams } from "react-admin";

const httpClient = (url: string, options: fetchUtils.Options = {}) => {
  return fetchUtils.fetchJson(url, { ...options, credentials: "include" });
};

const base = simpleRestProvider("/api", httpClient);

function isFile(value: unknown): value is File {
  return typeof File !== "undefined" && value instanceof File;
}

export const dataProvider: DataProvider = {
  ...base,
  create: async (resource, params: CreateParams) => {
    if (resource === "media") {
      const rawFiles = params.data?.files ?? params.data?.file;
      const list = Array.isArray(rawFiles) ? rawFiles : [rawFiles];
      const files = list.map((f: any) => f?.rawFile ?? f).filter(isFile);
      if (files.length === 0) {
        throw new Error("No file selected");
      }
      const termIds = Array.isArray(params.data?.termIds) ? JSON.stringify(params.data.termIds) : undefined;
      const alt = params.data?.alt ? String(params.data.alt) : "";
      const caption = params.data?.caption ? String(params.data.caption) : "";
      const credit = params.data?.credit ? String(params.data.credit) : "";
      const focalX = params.data?.focalX ?? params.data?.focal_x;
      const focalY = params.data?.focalY ?? params.data?.focal_y;
      let last: any = null;
      for (const file of files) {
        const form = new FormData();
        form.append("file", file);
        if (alt) form.append("alt", alt);
        if (caption) form.append("caption", caption);
        if (credit) form.append("credit", credit);
        if (focalX !== undefined && focalX !== null && focalX !== "") form.append("focalX", String(focalX));
        if (focalY !== undefined && focalY !== null && focalY !== "") form.append("focalY", String(focalY));
        if (termIds) form.append("termIds", termIds);
        const res = await fetch("/api/media", { method: "POST", body: form, credentials: "include" });
        if (!res.ok) throw new Error(await res.text());
        last = await res.json();
      }
      return { data: last };
    }
    return base.create(resource, params);
  },
  update: async (resource, params: UpdateParams) => {
    if (resource === "settings") {
      const { entries, id: _id, ...rest } = (params.data ?? {}) as Record<string, unknown>;
      const payload: Record<string, string> = {};
      for (const [k, v] of Object.entries(rest)) {
        if (typeof v === "string") payload[k] = v;
      }
      if (Array.isArray(entries)) {
        for (const entry of entries) {
          const key = typeof (entry as any)?.key === "string" ? (entry as any).key.trim() : "";
          const value = typeof (entry as any)?.value === "string" ? (entry as any).value : "";
          if (key) payload[key] = value;
        }
      }
      const res = await fetch("/api/settings", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
        credentials: "include",
      });
      if (!res.ok) throw new Error(await res.text());
      const json = await res.json();
      const { siteName, ...extra } = (json ?? {}) as Record<string, string>;
      const list = Object.entries(extra).map(([key, value]) => ({ key, value: String(value ?? "") }));
      return { data: { id: "global", siteName, entries: list } } as any;
    }
    return base.update(resource, params);
  },
  getOne: async (resource, params) => {
    if (resource === "settings") {
      const res = await fetch("/api/settings", { credentials: "include" });
      if (!res.ok) throw new Error(await res.text());
      const json = (await res.json()) as Record<string, string>;
      const { siteName, ...extra } = json ?? {};
      const entries = Object.entries(extra).map(([key, value]) => ({ key, value: String(value ?? "") }));
      return { data: { id: "global", siteName, entries } } as any;
    }
    return base.getOne(resource, params);
  },
  getList: async (resource, params) => {
    if (resource === "settings") {
      const res = await fetch("/api/settings", { credentials: "include" });
      if (!res.ok) throw new Error(await res.text());
      const json = (await res.json()) as Record<string, string>;
      const { siteName, ...extra } = json ?? {};
      const entries = Object.entries(extra).map(([key, value]) => ({ key, value: String(value ?? "") }));
      return { data: [{ id: "global", siteName, entries }], total: 1 } as any;
    }
    return base.getList(resource, params);
  },
};
