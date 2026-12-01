"use client";
import { useState, type FormEvent } from "react";

type Entry = { slug: string; title: string; collection: string; format: string };
export default function EditExisting({ entries }: { entries: Entry[] }) {
  const [slug, setSlug] = useState("");
  const [body, setBody] = useState("");
  const [revision, setRevision] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [url, setUrl] = useState("");

  async function load(value: string) {
    setSlug(value); setRevision(""); setBody(""); setError(""); setUrl("");
    if (!value) return;
    setBusy(true);
    try {
      const response = await fetch("/api/studio/writeups?slug=" + encodeURIComponent(value));
      const data = await response.json();
      if (!response.ok) throw new Error(data.error);
      setBody(data.body); setRevision(data.revision);
    } catch (e) { setError(e instanceof Error ? e.message : "Could not load writeup."); }
    finally { setBusy(false); }
  }
  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    setBusy(true); setError(""); setUrl("");
    try {
      const response = await fetch("/api/studio/writeups", { method: "POST", body: data });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error);
      setUrl(result.url);
    } catch (e) { setError(e instanceof Error ? e.message : "Could not save draft."); }
    finally { setBusy(false); }
  }
  return <form className="studio-form" onSubmit={save}>
    <h2>Edit a published writeup</h2>
    <label>Writeup<select name="editSlug" value={slug} disabled={busy} onChange={e => {
      if (!revision || window.confirm("Switch writeups and discard any unsaved edits?")) void load(e.target.value);
    }}>
      <option value="">Select a writeup</option>
      {entries.map(e => <option key={e.slug} value={e.slug}>{e.collection} · {e.title}</option>)}
    </select></label>
    {revision && <>
      <input type="hidden" name="revision" value={revision} />
      <label>{entries.find(e => e.slug === slug)?.format === "html" ? "HTML source" : "Markdown source"}<textarea name="body" rows={20} required value={body} onChange={e => setBody(e.target.value)} /></label>
      <button className="studio-button" disabled={busy}>Create edit request</button>
    </>}
    {busy && <p role="status">Working…</p>}
    {error && <p role="alert">{error}</p>}
    {url && <a href={url} rel="noopener noreferrer" target="_blank">Review edit on GitHub</a>}
  </form>;
}
