import catalog from "@/content/writeups/catalog.json";
export type WriteupAttachment = { name: string; note: string; order: number };
export type Writeup = Omit<(typeof catalog)[number], "attachments"> & { attachments?: WriteupAttachment[] };
export const writeups: readonly Writeup[] = catalog;
export const collections = [
  ...new Map(
    writeups.map((entry) => [entry.collectionId, entry.collection]),
  ).entries(),
].map(([id, label]) => ({ id, label }));
export const categories = [
  ...new Set(writeups.map((entry) => entry.category)),
].sort();
export function getWriteup(slug: string) {
  return writeups.find((entry) => entry.slug === slug);
}
