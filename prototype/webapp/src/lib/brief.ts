// The project brief written while creating a space (description + documents),
// handed to the console of that space. The console sends it to Cadence with
// the usual "kickoff" command once the socket is open: Cadence then proposes
// the goal, deliverables and milestones as a card the group confirms.
//
// sessionStorage, keyed by the space token: it lives only in this tab and is
// read once. If it is lost, nothing breaks: the "Paste the brief" step is there.

const KEY = "cadence.brief:";

export type BriefDocument = { name: string; text: string; truncated: boolean; file?: string };

/** One text for the coordinator: the description first, then each document under its name. */
export function composeBrief(description: string, documents: BriefDocument[]): string {
  const parts = [description.trim()];
  for (const d of documents) parts.push(`--- Document: ${d.name}${d.truncated ? " (first part only)" : ""} ---\n${d.text.trim()}`);
  return parts.filter(Boolean).join("\n\n");
}

/**
 * What the console sends as the kickoff: the composed text (for the charter
 * draft) and, kept apart, the description and each document, which Cadence
 * keeps as project context (Project settings > Documents).
 */
export type PendingBrief = { text: string; description?: string; documents?: { name: string; text: string; file?: string }[] };

/** false when the browser refused to keep it (storage full or blocked): the caller says so. */
export function savePendingBrief(spaceToken: string, text: string, parts: Omit<PendingBrief, "text"> = {}): boolean {
  if (!text.trim()) return true;
  try {
    sessionStorage.setItem(KEY + spaceToken, JSON.stringify({ text, ...parts }));
    return true;
  } catch {
    return false; // the member can paste the brief from the setup card
  }
}

/** The brief waiting for this space, removed as it is read (sent once). */
export function takePendingBrief(spaceToken: string): PendingBrief | null {
  try {
    const raw = sessionStorage.getItem(KEY + spaceToken);
    sessionStorage.removeItem(KEY + spaceToken);
    if (!raw) return null;
    try {
      const parsed = JSON.parse(raw) as PendingBrief;
      return typeof parsed?.text === "string" ? parsed : { text: raw };
    } catch {
      return { text: raw }; // kept by an older version: plain text
    }
  } catch {
    return null;
  }
}

// The description typed in the landing's prompt bar, before the account
// exists: kept in this tab until the project is created, then dropped.
const DRAFT_KEY = "cadence.draft-brief";

export function saveDraftBrief(text: string): void {
  try {
    if (text.trim()) sessionStorage.setItem(DRAFT_KEY, text.trim().slice(0, 4000));
  } catch {
    /* private mode: the member types it again in the setup */
  }
}

export function draftBrief(): string {
  try {
    return sessionStorage.getItem(DRAFT_KEY) ?? "";
  } catch {
    return "";
  }
}

export function clearDraftBrief(): void {
  try {
    sessionStorage.removeItem(DRAFT_KEY);
  } catch {
    /* nothing to clear */
  }
}
