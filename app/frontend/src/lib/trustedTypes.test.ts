import { describe, expect, it } from "vitest";

import { allowsEntity, allowsScriptURL } from "./trustedTypes";

// The production CSP's only Trusted Types policy (AUDIT A-012). Too loose and
// it is an XSS hole; too tight and every Markdown entity crashes the render.
describe("the Trusted Types default policy", () => {
  it.each(["&amp;", "&eacute;", "&nbsp;", "&#233;", "&#x1F600;"])("lets the entity %s through", (input) => {
    expect(allowsEntity(input)).toBe(true);
  });

  it.each([
    "<img src=x onerror=alert(1)>",
    "&amp;<b>",
    "<script></script>",
    "&amp",
    "x&amp;",
    "&a<b>;",
  ])("rejects %s", (input) => {
    expect(allowsEntity(input)).toBe(false);
  });
});

describe("the Trusted Types script-URL rule", () => {
  it("lets the service worker register — without it the offline shell silently never installs", () => {
    expect(allowsScriptURL("/sw.js")).toBe(true);
  });

  it.each(["/sw.js?x=1", "https://evil.example/sw.js", "data:text/javascript,alert(1)", "/assets/x.js"])(
    "rejects %s",
    (input) => {
      expect(allowsScriptURL(input)).toBe(false);
    },
  );
});
