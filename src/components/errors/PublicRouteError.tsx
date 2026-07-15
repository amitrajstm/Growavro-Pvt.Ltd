import { RouteErrorState } from "./RouteErrorState";

export function PublicRouteError({ error, reset }: { error: Error; reset: () => void }) {
  return (
    <RouteErrorState
      error={error}
      reset={reset}
      title="This page did not load"
      description="Something went wrong on our end. Try again, return home, or contact support."
      homeLabel="Return Home"
      homeTo="/"
      contact
    />
  );
}
