// First: the Trusted Types default policy must exist before anything renders.
import "./lib/trustedTypes";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { RouterProvider, createBrowserRouter } from "react-router-dom";

import "./index.css";
import { registerServiceWorker } from "./lib/pwa";
import { QUERY_DEFAULTS, routes } from "./routes";

const router = createBrowserRouter(routes);

const queryClient = new QueryClient({ defaultOptions: QUERY_DEFAULTS });

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <QueryClientProvider client={queryClient}>
      <RouterProvider router={router} />
    </QueryClientProvider>
  </StrictMode>,
);

registerServiceWorker();
