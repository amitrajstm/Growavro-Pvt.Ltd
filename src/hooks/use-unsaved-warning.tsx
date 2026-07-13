import { useBlocker, type ShouldBlockFn } from "@tanstack/react-router";
import { useCallback, useEffect, useRef } from "react";
import { ConfirmDialog } from "@/components/admin/ConfirmDialog";

/**
 * Browser beforeunload warning when the form is dirty.
 *
 * Kept for older call sites. New form screens should render
 * <UnsavedChangesPrompt /> so in-app TanStack Router navigation also blocks.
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

export function UnsavedChangesPrompt({ dirty }: { dirty: boolean }) {
  const dirtyRef = useRef(dirty);
  const proceedingRef = useRef(false);

  useEffect(() => {
    dirtyRef.current = dirty;
  }, [dirty]);

  const shouldBlockFn = useCallback<ShouldBlockFn>(({ current, next }) => {
    if (!dirtyRef.current) return false;
    const currentSearch = JSON.stringify(current.search ?? {});
    const nextSearch = JSON.stringify(next.search ?? {});
    return current.pathname !== next.pathname || currentSearch !== nextSearch;
  }, []);

  const enableBeforeUnload = useCallback(() => dirtyRef.current, []);

  const blocker = useBlocker({
    shouldBlockFn,
    enableBeforeUnload,
    disabled: !dirty,
    withResolver: true,
  });

  useEffect(() => {
    if (blocker.status === "idle") proceedingRef.current = false;
  }, [blocker.status]);

  return (
    <ConfirmDialog
      open={blocker.status === "blocked"}
      onOpenChange={(open) => {
        if (!open && blocker.status === "blocked" && !proceedingRef.current) {
          blocker.reset();
        }
      }}
      title="Leave this page?"
      description="You have unsaved changes. Staying keeps your current form values; leaving discards anything you have not saved."
      cancelLabel="Stay"
      confirmLabel="Leave"
      destructive
      onConfirm={() => {
        if (blocker.status !== "blocked") return;
        proceedingRef.current = true;
        blocker.proceed();
      }}
    />
  );
}
