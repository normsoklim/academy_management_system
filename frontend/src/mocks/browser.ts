import { setupWorker } from "msw/browser";
import { handlers } from "./handlers";

// Starts once; apiFetch awaits it before the first request.
export const ready = setupWorker(...handlers).start({ 
  onUnhandledFrame: "bypass",
  onUnhandledRequest: "bypass"
});
