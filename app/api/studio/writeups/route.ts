import { auth, studioConfigured } from "@/auth";
import { getWriteup, type WriteupAttachment } from "@/lib/writeups";
import type { NextRequest } from "next/server";


export const runtime = "nodejs";
const repo = "naeim179/naeem_web";
const allowedExtensions = new Set(["png", "jpg", "jpeg", "webp", "pdf", "md", "txt", "py", "zip", "wav", "docx"]);
const maxFileSize = 2 * 1024 * 1024;

async function github(token: string, path: string, init: RequestInit = {}) {
  const response = await fetch(`https://api.github.com/repos/${repo}/${path}`, {
    ...init,
    headers: { Authorization: `Bearer ${token}`, Accept: "application/vnd.github+json", "X-GitHub-Api-Version": "2022-11-28", "Content-Type": "application/json", ...init.headers },
    cache: "no-store",
  });
  if (!response.ok) throw new Error(`GitHub ${response.status} at ${path}`);
  return response.json();
}
function textField(data: FormData, name: string, limit: number) {
  const value = data.get(name);
  if (typeof value !== "string") throw new Error(`Missing ${name}`);
  const result = value.trim();
  if (!result || result.length > limit) throw new Error(`Invalid ${name}`);
  return result;
}
function slugify(value: string) {
  return value.toLowerCase().normalize("NFKD").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 70);
}
type Change = { path: string; content: Buffer | null };
const catalogPath = "content/writeups/catalog.json";

async function snapshot(token: string, slug: string) {
  const base = await github(token, "git/ref/heads/main");
  const sha: string = base.object.sha;
  const [tree, catalogFile] = await Promise.all([
    github(token, `git/trees/${sha}?recursive=1`),
    github(token, `contents/${catalogPath}?ref=${sha}`),
  ]);
  if (tree.truncated) throw new Error("Could not load the complete file list.");
  const catalog: NonNullable<ReturnType<typeof getWriteup>>[] = JSON.parse(Buffer.from(catalogFile.content, "base64").toString("utf8"));
  const entry = catalog.find(item => item.slug === slug);
  if (!entry) throw new Error("Unknown writeup.");
  const prefix = `content/writeups/${slug}/`;
  const paths = (tree.tree as {path: string; type: string}[])
    .filter(item => item.type === "blob" && item.path.startsWith(prefix) && item.path !== entry.source)
    .map(item => item.path.slice(prefix.length));
  return { sha, tree: tree.sha as string, entry, catalog, paths, prefix };
}
function attachmentDetails(data: FormData, id: string, name: string): WriteupAttachment[] {
  if (!data.has(`show:${id}`)) return [];
  const order = Number(data.get(`order:${id}`));
  if (!Number.isInteger(order) || order < 1 || order > 9999) throw new Error("Enter a valid attachment order.");
  return [{ name, order, note: String(data.get(`note:${id}`) ?? "").trim().slice(0, 400) }];
}

export async function GET(request: NextRequest) {
  if (!studioConfigured || (await auth())?.user?.id !== "130230895")
    return Response.json({ error: "Access denied." }, { status: 403 });
  const entry = getWriteup(request.nextUrl.searchParams.get("slug") || "");
  if (!entry) return Response.json({ error: "Unknown writeup." }, { status: 404 });
  try {
    const token = process.env.STUDIO_GITHUB_TOKEN!;
    const state = await snapshot(token, entry.slug);
    const file = await github(token, `contents/${state.entry.source}?ref=${state.sha}`);
    return Response.json({ body: Buffer.from(file.content, "base64").toString("utf8"), revision: state.sha, details: state.entry, files: state.paths }, { headers: { "Cache-Control": "private, no-store" } });
  } catch {
    return Response.json({ error: "Could not load the source from GitHub." }, { status: 502 });
  }
}
export async function POST(request: NextRequest) {
  if (!studioConfigured) return Response.json({ error: "Studio is not configured." }, { status: 404 });
  if (Number(request.headers.get("content-length") || 0) > 4 * 1024 * 1024)
    return Response.json({ error: "Upload exceeds the 4 MB request limit." }, { status: 413 });
  const identity = await auth();
  if (identity?.user?.id !== "130230895")
    return Response.json({ error: "Access denied." }, { status: 403 });
  if (request.headers.get("origin") !== request.nextUrl.origin)
    return Response.json({ error: "Invalid request origin." }, { status: 403 });
  try {
    const data = await request.formData();
    if (data.has("editSlug")) {
      const token = process.env.STUDIO_GITHUB_TOKEN!;
      const state = await snapshot(token, textField(data, "editSlug", 160));
      const {entry, catalog, prefix, paths, sha} = state;
      if (sha !== data.get("revision")) return Response.json({ error: "The repository changed. Reload before editing." }, { status: 409 });
      const changes: Change[] = [];
      const deleting = data.get("action") === "delete";
      if (deleting) {
        if (data.get("confirm") !== entry.slug) throw new Error("Confirm the selected writeup before deletion.");
        catalog.splice(catalog.indexOf(entry), 1);
        for (const name of paths) changes.push({ path: prefix + name, content: null });
        changes.push({ path: entry.source, content: null });
      } else {
        const optional = (key: string, max: number) => String(data.get(key) ?? "").trim().slice(0, max) || null;
        const numbers = (key: string) => {
          const value = optional(key, 20);
          if (value && !/^\d+$/.test(value)) throw new Error("Invalid " + key);
          return value;
        };
        const collection = textField(data, "collection", 90);
        if (collection !== entry.collection) {
          const id = catalog.find(item => item.collection === collection)?.collectionId || slugify(collection);
          if (!id) throw new Error("Invalid competition name.");
          entry.collectionId = id;
        }
        Object.assign(entry, {title: textField(data,"title",100), collection, category: textField(data,"category",50),
          summary: textField(data,"summary",1200), difficulty: optional("difficulty",40), date: optional("date",10),
          points: numbers("points"), solves: numbers("solves"),
          tags: (optional("tags",2000) || "").split(",").map(s => s.trim()).filter(Boolean),
          skills: (optional("skills",2000) || "").split(",").map(s => s.trim()).filter(Boolean)});
        if (entry.date && !/^\d{4}-\d{2}-\d{2}$/.test(entry.date)) throw new Error("Invalid date.");
        const body = textField(data, "body", 500000).replace(/\r\n/g,"\n");
        changes.push({path: entry.source, content: Buffer.from(body + "\n")});
        const removals = new Set(data.getAll("remove").map(String));
        const destinations = new Set<string>();
        const attachments = paths.filter(name => !removals.has(name)).flatMap(name => attachmentDetails(data, name, name));
        let uploadIndex = 0;
        let total = 0;
        for (const [key, file] of data) {
          if (!(file instanceof File) || !file.size) continue;
          const replace = key.startsWith("replace:");
          const name = replace ? key.slice(8) : file.name;
          if (replace ? !paths.includes(name) : key !== "attachments" || !/^[a-zA-Z0-9_-][a-zA-Z0-9._ -]{0,99}$/.test(name) || paths.includes(name) || !allowedExtensions.has(name.split(".").pop()?.toLowerCase() || ""))
            throw new Error("Invalid attachment name or destination. Use the replacement control for existing files.");
          if (prefix + name === entry.source || destinations.has(name) || removals.has(name)) throw new Error("Conflicting file changes.");
          if (!replace) attachments.push(...attachmentDetails(data, `new:${uploadIndex++}`, name));
          destinations.add(name);
          total += file.size;
          if (destinations.size > 5 || file.size > maxFileSize || total > 3 * 1024 * 1024) throw new Error("Upload limit exceeded.");
          changes.push({ path: prefix + name, content: Buffer.from(await file.arrayBuffer()) });
        }
        entry.attachments = attachments;
        for (const name of removals) {
          if (!paths.includes(name)) throw new Error("Unknown attachment.");
          changes.push({ path: prefix + name, content: null });
        }
      }
      changes.push({ path: catalogPath, content: Buffer.from(JSON.stringify(catalog, null, 2) + "\n") });
      const commit = await publish(token, sha, state.tree, changes, entry.title, deleting ? "Delete" : "Edit");
      return Response.json({ url: commit.html_url, revision: commit.sha, deployment: await triggerDeployment() });
    }
    const title = textField(data, "title", 100);
    const collection = textField(data, "collection", 90);
    const category = textField(data, "category", 30);
    const date = textField(data, "date", 10);
    const difficulty = textField(data, "difficulty", 15);
    const summary = textField(data, "summary", 400);
    const body = textField(data, "body", 100000);
    const pointsRaw = data.get("points");
    if (!["Web", "Reverse", "Crypto", "Pwn", "Machine", "Misc"].includes(category) ||
        !["Easy", "Medium", "Hard", "Insane"].includes(difficulty) ||
        !/^\d{4}-\d{2}-\d{2}$/.test(date) || Number.isNaN(Date.parse(date)) ||
        body.length < 80 || (typeof pointsRaw === "string" && pointsRaw !== "" && !/^\d{1,6}$/.test(pointsRaw)))
      throw new Error("Check the form fields and try again.");
    const collectionId = slugify(collection);
    const slug = `${collectionId}-${slugify(title)}`;
    if (!collectionId || !slugify(title)) throw new Error("Use a title and competition name with Latin letters or numbers.");
    const files = data.getAll("attachments").filter((entry): entry is File => entry instanceof File && entry.size > 0);
    if (files.length > 5) throw new Error("Attach no more than five files.");
    if (files.reduce((total, file) => total + file.size, 0) > 3 * 1024 * 1024)
      throw new Error("Attachments exceed the 3 MB total limit.");
    const names = new Set<string>();
    for (const file of files) {
      const name = file.name.replace(/[^a-zA-Z0-9._-]/g, "-").slice(0, 100);
      const extension = name.split(".").pop()?.toLowerCase();
      if (!name || !extension || !allowedExtensions.has(extension) || file.size > maxFileSize || names.has(name.toLowerCase()))
        throw new Error("An attachment has an unsupported type, duplicate name, or exceeds 2 MB.");
      names.add(name.toLowerCase());
    }
    const token = process.env.STUDIO_GITHUB_TOKEN!;
    const base = await github(token, "git/ref/heads/main");
    const baseSha = base.object.sha as string;
    const baseCommit = await github(token, `git/commits/${baseSha}`);
    const catalogFile = await github(token, `contents/content/writeups/catalog.json?ref=${baseSha}`);
    const catalog = JSON.parse(Buffer.from(catalogFile.content, "base64").toString("utf8")) as Record<string, unknown>[];
    if (catalog.some((entry) => entry.slug === slug)) throw new Error("This challenge already exists in the library.");
    const entry = {
      slug, title, collection, collectionId, category, difficulty, summary,
      tags: [], skills: [], date, points: typeof pointsRaw === "string" && pointsRaw ? pointsRaw : null,
      attachments: files.flatMap((file, index) => attachmentDetails(data, `new:${index}`, file.name.replace(/[^a-zA-Z0-9._-]/g, "-").slice(0, 100))),
      solves: null, source: `content/writeups/${slug}/README.md`, format: "markdown", archivePath: null,
      readingMinutes: Math.max(1, Math.ceil(body.split(/\s+/).length / 200)),
    };
    catalog.push(entry);
    const uploadFiles: { path: string; content: Buffer }[] = [
      { path: "content/writeups/catalog.json", content: Buffer.from(JSON.stringify(catalog, null, 2) + "\n") },
      { path: `content/writeups/${slug}/README.md`, content: Buffer.from(body + "\n") },
    ];
    for (const file of files) {
      const safeName = file.name.replace(/[^a-zA-Z0-9._-]/g, "-").slice(0, 100);
      uploadFiles.push({ path: `content/writeups/${slug}/${safeName}`, content: Buffer.from(await file.arrayBuffer()) });
    }
    const commit = await publish(token, baseSha, baseCommit.tree.sha, uploadFiles, title, "Add");
    return Response.json({ url: commit.html_url, revision: commit.sha, deployment: await triggerDeployment() });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Could not publish the change.";
    const safe = message.startsWith("GitHub ") ? "GitHub rejected the change. Reload the writeup and check repository write access." : message;
    return Response.json({ error: safe }, { status: 400 });
  }
}

async function publish(token: string, baseSha: string, baseTree: string, uploadFiles: Change[], title: string, action: "Add" | "Edit" | "Delete") {
    const treeItems = [];
    for (const file of uploadFiles) {
      if (file.content === null) { treeItems.push({ path: file.path, mode: "100644", type: "blob", sha: null }); continue; }
      const blob = await github(token, "git/blobs", { method: "POST", body: JSON.stringify({ content: file.content.toString("base64"), encoding: "base64" }) });
      treeItems.push({ path: file.path, mode: "100644", type: "blob", sha: blob.sha });
    }
    const tree = await github(token, "git/trees", { method: "POST", body: JSON.stringify({ base_tree: baseTree, tree: treeItems }) });
    const commit = await github(token, "git/commits", { method: "POST", body: JSON.stringify({ message: `${action} ${title} writeup`, tree: tree.sha, parents: [baseSha] }) });
    await github(token, "git/refs/heads/main", { method: "PATCH", body: JSON.stringify({ sha: commit.sha, force: false }) });
    return commit;
}

async function triggerDeployment() {
  const hook = process.env.STUDIO_DEPLOY_HOOK;
  if (!hook) return "unconfigured";
  try {
    const endpoint = new URL(hook);
    if (endpoint.origin !== "https://api.vercel.com" || !endpoint.pathname.startsWith("/v1/integrations/deploy/"))
      return "failed";
    const response = await fetch(endpoint, { method: "POST", redirect: "error", signal: AbortSignal.timeout(8000) });
    return response.ok ? "queued" : "failed";
  } catch {
    return "failed";
  }
}
