import { useEffect } from "react";

/**
 * Browser beforeunload warning when the form is dirty. TanStack Router
 * doesn't ship an in-app blocker in this template — this covers the
 * common case of closing the tab or hard-navigating away.
 */
export function useUnsavedChangesWarning(dirty: boolean) {
  useEffect(() => {
    if (!dirty) return;
    const handler = (e: BeforeUnloadEvent) => {
      e.preventDefault();
      e.returnValue = "";
    };
    window.addEventListener("beforeunload", handler);
    return () => window.removeEventListener("beforeunload", handler);
  }, [dirty]);
}
