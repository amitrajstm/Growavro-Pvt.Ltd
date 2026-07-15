import { RouteErrorState } from "./RouteErrorState";

export function AdminModuleError({ error, reset }: { error: Error; reset: () => void }) {
  return (
    <RouteErrorState
      error={error}
      reset={reset}
      title="Module failed to load"
      description="The admin module could not be loaded. Retry or return to the dashboard."
      homeLabel="Return to Dashboard"
      homeTo="/admin"
    />
  );
}
