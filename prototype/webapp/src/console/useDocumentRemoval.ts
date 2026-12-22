import { useState } from "react";

/**
 * Removing a project document, the same in the Library and in Project
 * settings: it is confirmed on the document itself.
 */
export function useDocumentRemoval(onRemove: (id: string) => Promise<string | null>) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [confirming, setConfirming] = useState<string | null>(null);

  async function remove(id: string) {
    setBusy(true);
    setError(await onRemove(id));
    setConfirming(null);
    setBusy(false);
  }

  return { busy, error, confirming, setConfirming, remove };
}
