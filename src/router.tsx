import { QueryClient, dehydrate, hydrate, type DehydratedState } from "@tanstack/react-query";
import { createRouter } from "@tanstack/react-router";
import { routeTree } from "./routeTree.gen";

export const getRouter = () => {
  // One client per request: a module-level QueryClient leaks cached data between SSR requests.
  const queryClient = new QueryClient();

  const router = createRouter({
    routeTree,
    context: { queryClient },
    scrollRestoration: true,
    // Lets Query own freshness; set caching defaults on the QueryClient, not the router.
    defaultPreloadStaleTime: 0,
    // What the server read goes to the browser with the page. Without it the browser's cache starts
    // empty, the page is emptied and fetched again while it wakes up, and the screen jumps.
    dehydrate: () => ({ queries: dehydrate(queryClient) as object }),
    hydrate: (data: { queries: object }) => hydrate(queryClient, data.queries as DehydratedState),
  });

  return router;
};
