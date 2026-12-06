import { countsOptions, threadsOptions } from "../hooks/useThreads";
import { threadOptions } from "../hooks/useThread";
import { queryClient } from "./queryClient";

/** Start loading the ticket lists and badge numbers. Does nothing if they are already fresh. */
export const prefetchLists = () => {
  void queryClient.prefetchQuery(threadsOptions);
  void queryClient.prefetchQuery(countsOptions);
};

/** Start loading one conversation. Does nothing if it is already fresh or already on its way. */
export const prefetchThread = (id: string) => {
  void queryClient.prefetchQuery(threadOptions(id));
};

// Hover on a mouse, press on touch, focus on a keyboard: any of them means "probably going there".
const onIntent = (run: () => void) => ({ onPointerEnter: run, onPointerDown: run, onFocus: run });

const LIST_ROUTES = new Set(["/", "/support", "/updates", "/other"]);

/** Spread onto a nav link. Only the pages that show tickets get anything. */
export const navIntent = (to: string) => (LIST_ROUTES.has(to) ? onIntent(prefetchLists) : {});

/** Spread onto a link that opens a conversation. */
export const threadIntent = (id: string) => onIntent(() => prefetchThread(id));
