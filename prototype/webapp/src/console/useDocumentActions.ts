import { useState } from "react";

/**
 * Adding and removing project documents, the same in the Library and in
 * Project settings: files are read one at a time, the first problem stops the
 * rest, and a removal is confirmed on the document itself.
 */
export function useDocumentActions(onAdd: (file: File) => Promise<string | null>, onRemove: (id: string) => Promise<string | null>) {
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [confirming, setConfirming] = useState<string | null>(null);

  async function add(files: FileList | null) {
    if (!files?.length) return;
    setError(null);
    for (const file of Array.from(files)) {
      setBusy(`Reading ${file.name}…`);
      const problem = await onAdd(file);
      if (problem) {
        setError(`${file.name}: ${problem}`);
        break;
      }
    }
    setBusy(null);
  }

  async function remove(id: string) {
    setBusy("Removing…");
    setError(await onRemove(id));
    setConfirming(null);
    setBusy(null);
  }

  return { busy, error, confirming, setConfirming, add, remove };
}
