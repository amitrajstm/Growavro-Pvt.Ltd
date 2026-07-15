import { RouteErrorState } from "./RouteErrorState";

export function ClientModuleError({ error, reset }: { error: Error; reset: () => void }) {
  return (
    <RouteErrorState
      error={error}
      reset={reset}
      title="Could not load your data"
      description="Your client portal data could not be loaded. Retry or contact support."
      homeLabel="Client Dashboard"
      homeTo="/client"
      contact
    />
  );
}
