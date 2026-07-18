import { QueryClient } from "@tanstack/react-query";
import { createRouter } from "@tanstack/react-router";
import { getGlobalStartContext } from "@tanstack/react-start";
import { routeTree } from "./routeTree.gen";

function getRequestNonce(): string | undefined {
  try {
    const context = getGlobalStartContext() as { nonce?: unknown } | undefined;
    return typeof context?.nonce === "string" ? context.nonce : undefined;
  } catch {
    return undefined;
  }
}

export const getRouter = () => {
  const queryClient = new QueryClient();
  const nonce = getRequestNonce();

  const router = createRouter({
    routeTree,
    context: { queryClient },
    ssr: nonce ? { nonce } : undefined,
    scrollRestoration: true,
    defaultPreloadStaleTime: 0,
  });

  return router;
};
