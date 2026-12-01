"use client";

import { useState } from "react";
import type { WriteupAttachment } from "@/lib/writeups";

export function AttachmentDetails({ id, position, saved }: { id: string; position: number; saved?: WriteupAttachment }) {
  return <>
    <label><input type="checkbox" name={`show:${id}`} defaultChecked={Boolean(saved) || id.startsWith("new:")} /> Show in attachments</label>
    <label>Note above file<textarea name={`note:${id}`} maxLength={400} rows={2} defaultValue={saved?.note} /></label>
    <label>Display order<input name={`order:${id}`} type="number" min={1} max={9999} defaultValue={saved?.order ?? position} /></label>
  </>;
}

export function NewAttachments({ start = 1 }: { start?: number }) {
  const [files, setFiles] = useState<File[]>([]);
  return <>
    <label>Add files<input name="attachments" type="file" multiple onChange={event => setFiles(Array.from(event.currentTarget.files ?? []))} /></label>
    <small>Up to five uploads, 2 MB per file and 3 MB combined.</small>
    {files.map((file, index) => <fieldset key={`${index}:${file.name}`}>
      <legend>{file.name}</legend>
      <AttachmentDetails id={`new:${index}`} position={start + index} />
    </fieldset>)}
  </>;
}
