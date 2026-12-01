import type { DocxDraft } from "./docxDraft";

// A newer local draft is a preview source only; selecting it never uploads it.
export function latestWordDraft(local?: DocxDraft, remote?: DocxDraft): { draft: DocxDraft; source: "local" | "remote" } | undefined {
  if (local && (!remote || local.savedAt > remote.savedAt)) return { draft: local, source: "local" };
  if (remote) return { draft: remote, source: "remote" };
  return undefined;
}
