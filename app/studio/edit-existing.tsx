"use client";
import { useState, type FormEvent } from "react";

import type { Writeup } from "@/lib/writeups";

import { AttachmentDetails, NewAttachments } from "./attachment-fields";

type Entry = { slug: string; title: string; collection: string; format: string };
export default function EditExisting({ entries }: { entries: Entry[] }) {
  const [slug, setSlug] = useState("");
  const [body, setBody] = useState("");
  const [revision, setRevision] = useState("");
  const [details, setDetails] = useState<Writeup>();
  const [files, setFiles] = useState<string[]>([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [status, setStatus] = useState("");
  const [url, setUrl] = useState("");

  async function load(value: string) {
    setSlug(value); setRevision(""); setBody(""); setError(""); setUrl("");
    if (!value) return;
    setBusy(true);
    try {
      const response = await fetch("/api/studio/writeups?slug=" + encodeURIComponent(value));
      const data = await response.json();
      if (!response.ok) throw new Error(data.error);
      setDetails(data.details); setFiles(data.files); setBody(data.body); setRevision(data.revision);
    } catch (e) { setError(e instanceof Error ? e.message : "Could not load writeup."); }
    finally { setBusy(false); }
  }
  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    if ((event.nativeEvent as SubmitEvent).submitter?.getAttribute("value") === "delete") {
      if (!window.confirm("Permanently delete this writeup and all its dedicated files?")) return;
      data.set("action","delete"); data.set("confirm",slug);
    }
    setBusy(true); setError(""); setUrl("");
    try {
      const response = await fetch("/api/studio/writeups", { method: "POST", body: data });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error);
      if (data.get("action") === "delete") await load("");
      else await load(slug);
      setUrl(result.url);
      setStatus(result.deployment === "queued" ? "Saved to GitHub. Vercel queued the deployment." : "Saved to GitHub. Studio could not confirm a Vercel deployment.");
    } catch (e) { setError(e instanceof Error ? e.message : "Could not publish changes."); }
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
    {revision && details && <>
      <input type="hidden" name="revision" value={revision} />
      {(["title","collection","category","difficulty","date","points","solves","tags","skills"] as const).map(key =>
        <label key={key}>{key}<input name={key} type={key === "date" ? "date" : "text"} defaultValue={Array.isArray(details[key]) ? (details[key] as string[]).join(", ") : String(details[key] ?? "")} /></label>)}
      <label>Summary<textarea name="summary" defaultValue={details.summary} /></label>
      <label>{entries.find(e => e.slug === slug)?.format === "html" ? "HTML source" : "Markdown source"}<textarea name="body" rows={20} required value={body} onChange={e => setBody(e.target.value)} /></label>
      <fieldset><legend>Attachments</legend>
        {files.map((name, index) => <div key={name}><strong>{name}</strong>
          <AttachmentDetails id={name} position={index + 1} saved={details.attachments?.find(file => file.name === name)} />
          <label>Replace file<input type="file" name={"replace:" + name} /></label>
          <label><input type="checkbox" name="remove" value={name} /> Remove file</label>
        </div>)}
        <NewAttachments start={Math.max(files.length, ...(details.attachments ?? []).map(file => file.order)) + 1} />
      </fieldset>
      <button className="studio-button" disabled={busy}>Save and publish</button>
      <button className="studio-button secondary" value="delete" formNoValidate disabled={busy}>Delete writeup</button>
    </>}
    {busy && <p role="status">Working…</p>}
    {error && <p role="alert">{error}</p>}
    {url && <p role="status">{status} <a href={url} rel="noopener noreferrer" target="_blank">View commit</a></p>}
  </form>;
}
