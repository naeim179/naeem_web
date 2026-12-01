import { existsSync } from "node:fs";
import { cp, mkdir, rm, readFile, writeFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { dirname } from "node:path";
const archive = new URL("../public/archive/", import.meta.url);
await rm(archive, { recursive: true, force: true });
await mkdir(archive, { recursive: true });
await cp(new URL("../legacy/ctf-portfolio/", import.meta.url), archive, {
  recursive: true,
});
await writeFile(
  new URL("index.html", archive),
  '<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Back to Naim’s portfolio</title><meta http-equiv="refresh" content="0;url=/"><p><a href="/">Return to the portfolio</a></p></html>',
);
console.log(`Prepared legacy archive in ${fileURLToPath(archive)}`);

// Markdown writeup folders are the only editable asset source for new casefiles.
const writeupFiles = new URL("../public/writeup-files/", import.meta.url);
await rm(writeupFiles, { recursive: true, force: true });
await mkdir(writeupFiles, { recursive: true });
const catalog = JSON.parse(
  await readFile(
    new URL("../content/writeups/catalog.json", import.meta.url),
    "utf8",
  ),
);
for (const entry of catalog) {
  const folder = entry.format === "markdown" ? dirname(entry.source) : `content/writeups/${entry.slug}`;
  const source = new URL(`../${folder}/`, import.meta.url);
  if (!existsSync(source)) continue;
  await cp(
    source,
    new URL(`${entry.slug}/`, writeupFiles),
    { recursive: true, filter: (file) =>
      !["High_Water_CTF_Writeup.docx", "high_water_recon.py"].some(
        (name) => file.endsWith(`/overpass-high-water/${name}`),
      ) },
  );
}
