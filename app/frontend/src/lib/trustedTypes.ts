/**
 * The one string this app lets reach an HTML sink, under the production CSP's
 * `require-trusted-types-for 'script'; trusted-types default` (deploy/nginx.conf,
 * documentation/AUDIT.md A-012, 2026-12-16).
 *
 * With Trusted Types enforced, assigning a plain string to `innerHTML` throws.
 * Nothing in our own code does, but one dependency does on purpose:
 * `decode-named-character-reference` (micromark, under react-markdown) decodes
 * an entity like `&eacute;` by writing exactly `&eacute;` into a detached
 * element's `innerHTML` and reading back `textContent`. Without a policy, any
 * agent text with an entity in it would crash the Markdown render.
 *
 * So a `default` policy — the one the browser consults for a bare string — that
 * passes **only** a single named or numeric character reference, which cannot
 * carry markup, and rejects everything else (returning `null` makes the
 * assignment throw, as if there were no policy). React's own `<script>`
 * creation path is the other string sink in the bundle and is unreachable: no
 * component renders a `<script>`.
 *
 * And one script URL: `navigator.serviceWorker.register("/sw.js")` is a
 * `TrustedScriptURL` sink too. Found on the production build on 2026-12-16 —
 * with only `createHTML` the policy blocked it, the offline shell silently
 * stopped installing and nothing on screen said so. Exactly that path, nothing
 * else.
 *
 * Imported first in `main.tsx`, before anything renders. Guarded for browsers
 * without Trusted Types and for a second evaluation (Vite HMR), which would
 * otherwise throw on a duplicate `default`.
 */
type Factory = {
  defaultPolicy: unknown;
  createPolicy: (
    name: string,
    rules: {
      createHTML: (input: string) => string | null;
      createScriptURL: (input: string) => string | null;
    },
  ) => unknown;
};

const ENTITY = /^&(?:[A-Za-z][A-Za-z0-9]{1,31}|#[0-9]{1,7}|#[xX][0-9A-Fa-f]{1,6});$/;

export function allowsEntity(input: string): boolean {
  return ENTITY.test(input);
}

/** The service worker's URL — `lib/pwa.ts` registers it, nothing else loads a script by URL. */
export const SERVICE_WORKER_URL = "/sw.js";

export function allowsScriptURL(input: string): boolean {
  return input === SERVICE_WORKER_URL;
}

const factory = (globalThis as { trustedTypes?: Factory }).trustedTypes;
if (factory && !factory.defaultPolicy) {
  factory.createPolicy("default", {
    createHTML: (input) => (allowsEntity(input) ? input : null),
    createScriptURL: (input) => (allowsScriptURL(input) ? input : null),
  });
}
