/**
 * What every test in this suite gets, before it runs.
 *
 * The point of the suite is to catch a dependency bump that typechecks and
 * builds and then breaks in the browser — React, React Router, TanStack Query
 * and Vite all change behaviour without changing types. So the rules here are
 * the ones that keep such a failure *visible*: nothing may reach the network,
 * and nothing may swallow an error.
 */
import { cleanup, configure } from "@testing-library/react";
import { afterEach, beforeEach } from "vitest";

// `findBy*` and `waitFor` give up after 1 s by default. Locally the slowest page
// here renders in a few hundred ms, but CI runs on a self-hosted runner that
// other jobs share, and a busy one takes 1.5 s — so on 2026-09-22 three tests
// failed there that passed on every local run. The wait returns as soon as the
// element appears, so a longer ceiling costs nothing when things are fast.
// `testTimeout` in `vite.config.ts` rises with it, or a test awaiting two of
// these would hit that limit instead.
configure({ asyncUtilTimeout: 5000 });

// jsdom implements `window.scrollTo` and not `Element.prototype.scrollTo`, which
// `InterviewSection` calls on its transcript pane after every message. Without
// this, mounting the Account page throws on a method every real browser has.
if (!("scrollTo" in Element.prototype)) {
  Object.defineProperty(Element.prototype, "scrollTo", { value: () => {}, writable: true });
}

// jsdom (30) has <dialog> but no showModal()/close(): its HTMLDialogElement is
// an empty class. `Modal` is a native modal since 2026-12-13, so give jsdom the
// two methods it calls, with the spec's observable effects: `open` toggles, and
// close() fires `close` asynchronously (a queued task, as in a browser). Esc
// arrives as a cancelable `cancel` on the topmost open dialog, then a close.
// The top layer, inertness and focus return are the browser's and are checked
// in one (documentation/testing.md).
if (typeof HTMLDialogElement !== "undefined" && !HTMLDialogElement.prototype.showModal) {
  HTMLDialogElement.prototype.showModal = function showModal(this: HTMLDialogElement) {
    if (this.open) throw new DOMException("already open", "InvalidStateError");
    this.setAttribute("open", "");
  };
  HTMLDialogElement.prototype.close = function close(this: HTMLDialogElement) {
    if (!this.open) return;
    this.removeAttribute("open");
    setTimeout(() => this.dispatchEvent(new Event("close")), 0);
  };
  document.addEventListener("keydown", (event) => {
    if (event.key !== "Escape") return;
    const top = [...document.querySelectorAll("dialog[open]")].at(-1) as HTMLDialogElement | undefined;
    if (top && top.dispatchEvent(new Event("cancel", { cancelable: true }))) top.close();
  });
}

// `lib/theme.ts` asks `matchMedia` what the device wants, and the tests need to
// *change* that answer mid-session. jsdom before 31.1 implemented no
// `matchMedia` at all; 31.1 added one that always answers "no match" and can
// never be told the sun went down. So the stub is installed unconditionally.
// Until 2026-12-14 it was guarded by `typeof window.matchMedia !== "function"`,
// and the jsdom 31.1 bump (Renovate #109, #110) turned that guard off: the real
// one won, and the two tests that flip the device went red with 'light'.
// Without a controllable stub every theme test would silently assert against
// the light fallback rather than against the logic.
//
// It lives here rather than in the one test that needs it because it has to be
// installed *before* the test file's imports run: `theme.ts` subscribes to the
// media query at module load, and a stub arriving afterwards would be seen by
// `systemTheme()` but never by the listener, which is exactly the half that
// makes "System" mean something.
const mediaListeners = new Set<(event: MediaQueryListEvent) => void>();
let systemDark = false;

/** Flip what the device is asking for, and tell everything that is listening. */
export function setSystemDark(dark: boolean): void {
  systemDark = dark;
  mediaListeners.forEach((listener) => listener({ matches: dark } as MediaQueryListEvent));
}

Object.defineProperty(window, "matchMedia", {
  writable: true,
  value: (query: string) => ({
    media: query,
    get matches() {
      return query.includes("dark") && systemDark;
    },
    onchange: null,
    addEventListener: (_type: string, listener: (event: MediaQueryListEvent) => void) => {
      mediaListeners.add(listener);
    },
    removeEventListener: (_type: string, listener: (event: MediaQueryListEvent) => void) => {
      mediaListeners.delete(listener);
    },
    addListener: (listener: (event: MediaQueryListEvent) => void) => {
      mediaListeners.add(listener);
    },
    removeListener: (listener: (event: MediaQueryListEvent) => void) => {
      mediaListeners.delete(listener);
    },
    dispatchEvent: () => false,
  }),
});

// jsdom under recent Node may lack localStorage unless configured. Provide a
// clean in-memory fallback and wipe it between tests.
const storageStore = new Map<string, string>();
const storageMock: Storage = {
  getItem: (key: string) => storageStore.get(key) ?? null,
  setItem: (key: string, value: string) => {
    storageStore.set(key, String(value));
  },
  removeItem: (key: string) => {
    storageStore.delete(key);
  },
  clear: () => {
    storageStore.clear();
  },
  key: (index: number) => Array.from(storageStore.keys())[index] ?? null,
  get length() {
    return storageStore.size;
  },
};
try {
  if (!window.localStorage || typeof window.localStorage.getItem !== "function") {
    Object.defineProperty(window, "localStorage", { value: storageMock, writable: true, configurable: true });
  }
} catch {
  Object.defineProperty(window, "localStorage", { value: storageMock, writable: true, configurable: true });
}

const realConsoleError = console.error;
let consoleErrors: string[] = [];

beforeEach(() => {
  window.localStorage?.clear();
  systemDark = false;
  // No test may reach the network — the same rule the backend suite enforces
  // with `BROWSER_VERIFY=false`. A test that forgets to stub `fetch` fails here
  // naming the URL it wanted, instead of hanging until the runner times out.
  globalThis.fetch = (async (input: RequestInfo | URL) => {
    throw new Error(`Unstubbed fetch in a test: ${String(input)} — use stubApi() from harness.tsx`);
  }) as typeof fetch;

  // React reports a failed render to `console.error` and then carries on with an
  // empty tree, so a test that only asserts on the DOM can pass while the page
  // is broken. Collect them and fail the test instead: "cannot be used as a JSX
  // component" and the hook-order errors — what a major React bump actually
  // looks like — arrive on this channel and nowhere else.
  consoleErrors = [];
  console.error = (...args: unknown[]) => {
    consoleErrors.push(args.map((arg) => (arg instanceof Error ? arg.message : String(arg))).join(" "));
    realConsoleError(...args);
  };
});

afterEach(() => {
  cleanup();
  console.error = realConsoleError;
  if (consoleErrors.length > 0) {
    throw new Error(`console.error during this test:\n${consoleErrors.join("\n")}`);
  }
});
