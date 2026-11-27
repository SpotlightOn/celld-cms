import { useEffect, useState } from "react";
import { BooleanInput, SaveButton, SimpleForm, TextInput, Title, Toolbar, useNotify } from "react-admin";
import { MediaPicker } from "./components/MediaPicker";

type ProfileRecord = {
  id?: string;
  name?: string;
  email?: string;
  role?: string;
  emailVerified?: boolean;
  image?: string | null;
  createdAt?: string | number | Date | null;
  [key: string]: unknown;
};

const Section = ({ title, children }: { title: string; children: React.ReactNode }) => (
  <section style={{ marginBottom: 24 }}>
    <h2 style={{ margin: "0 0 12px", fontSize: 16, fontWeight: 600 }}>{title}</h2>
    {children}
  </section>
);

export function ProfilePage() {
  const notify = useNotify();
  const [record, setRecord] = useState<ProfileRecord | null>(null);
  const [image, setImage] = useState<string>("");
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const res = await fetch("/api/profile", { credentials: "include" });
        if (!res.ok) throw new Error();
        const data = (await res.json()) as ProfileRecord;
        if (!cancelled) {
          setRecord(data);
          setImage(typeof data.image === "string" ? data.image : "");
        }
      } catch {
        if (!cancelled) notify("Could not load profile", { type: "error" });
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [notify]);

  const save = async (values: any) => {
    const name = String(values?.name ?? record?.name ?? "").trim();
    if (!name) {
      notify("Name is required", { type: "warning" });
      throw new Error("Name is required");
    }
    try {
      const res = await fetch("/api/profile", {
        method: "PUT",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name, image: image || null }),
      });
      const data = (await res.json().catch(() => ({}))) as any;
      if (!res.ok) throw new Error(data?.error || "Save failed");
      setRecord(data);
      setImage(typeof data.image === "string" ? data.image : "");
      notify("Profile updated");
    } catch (e: any) {
      notify(e?.message || "Could not update profile", { type: "error" });
      throw e;
    }
  };

  useEffect(() => {
    document.title = "Profile | Admin";
  }, []);

  return (
    <div style={{ padding: 16, maxWidth: 720 }}>
      <Title title="Profile" />
      <h1 style={{ margin: "0 0 16px", fontSize: 24 }}>Profile</h1>
      {loading ? (
        <div>Loading…</div>
      ) : (
        <SimpleForm
          record={record ?? undefined}
          onSubmit={save}
          toolbar={
            <Toolbar sx={{ justifyContent: "flex-start", px: 0 }}>
              <SaveButton alwaysEnable />
            </Toolbar>
          }
        >
          <Section title="Account">
            <TextInput source="name" label="Name" fullWidth />
            <TextInput source="email" label="Email" fullWidth disabled />
            <TextInput source="role" label="Role" fullWidth disabled />
          </Section>
          <Section title="Profile image">
            <MediaPicker
              value={image}
              onChange={setImage}
              mode="url"
              variant="thumbnail"
              label="Image"
              placeholder="Set profile image"
            />
          </Section>
          <Section title="Details">
            <TextInput source="id" label="User ID" fullWidth disabled />
            <BooleanInput source="emailVerified" label="Email verified" disabled />
          </Section>
        </SimpleForm>
      )}
    </div>
  );
}
