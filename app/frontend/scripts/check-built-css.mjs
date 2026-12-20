// Fails the build when the emitted stylesheet carries a `-webkit-` declaration
// whose unprefixed twin did not survive into the same rule.
//
// Why this exists (2026-12-14, documentation/gotchas.md → "Glass rendered
// with no blur"): `src/index.css` wrote `backdrop-filter` and
// `-webkit-backdrop-filter` side by side. Lightning CSS — which Tailwind v4 runs
// over the stylesheet — merged the pair and kept only the prefixed one, so every
// `.glass` / `.glass-heavy` pane computed `backdrop-filter: none` in Chromium and
// Firefox, which ignore the `-webkit-` form. Nothing looked broken in a review of
// the source, and jsdom cannot compute a backdrop filter, so the only place the
// bug is visible without a browser is here, in the bytes `vite build` wrote.
//
// Run by `npm run build`, so CI and the Docker image build both gate on it.
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";

const ASSETS = new URL("../dist/assets/", import.meta.url).pathname;
// Properties Chromium only honours unprefixed. A rule that ends up with the
// `-webkit-` form alone renders nothing there.
// Not `appearance` or `text-size-adjust`: Tailwind's preflight sets the prefixed
// form alone on purpose (`::-webkit-search-decoration`, `html,:host`), and ours
// sit with the `-webkit-` line first, which the minifier keeps correctly.
const PAIRED = ["backdrop-filter", "mask-image"];
// The surfaces the design language depends on: each must reach the browser
// with an unprefixed `backdrop-filter`, or the floating layer is a flat tint.
const MUST_BLUR = [".glass", ".glass-heavy"];

const files = readdirSync(ASSETS).filter((f) => f.endsWith(".css"));
if (files.length === 0) {
  console.error(`check-built-css: no .css in ${ASSETS} — run vite build first`);
  process.exit(1);
}

const problems = [];
const blurred = new Set();
for (const file of files) {
  const css = readFileSync(join(ASSETS, file), "utf8");
  // Innermost `selector{declarations}` blocks; at-rule wrappers are skipped
  // because their bodies contain braces.
  for (const m of css.matchAll(/([^{}]+)\{([^{}]*)\}/g)) {
    const selector = m[1].trim();
    const decls = m[2];
    for (const prop of PAIRED) {
      const prefixed = new RegExp(`(?:^|;)\\s*-webkit-${prop}\\s*:`).test(decls);
      const plain = new RegExp(`(?:^|;)\\s*${prop}\\s*:`).test(decls);
      if (prefixed && !plain) {
        problems.push(`${file}: \`${selector}\` has -webkit-${prop} but no ${prop}`);
      }
    }
    if (/(?:^|;)\s*backdrop-filter\s*:\s*(?!none)/.test(decls)) {
      for (const s of selector.split(",")) blurred.add(s.trim());
    }
  }
}
for (const s of MUST_BLUR) {
  if (!blurred.has(s)) problems.push(`no rule gives \`${s}\` an unprefixed backdrop-filter`);
}

if (problems.length) {
  console.error("check-built-css: the built stylesheet lost declarations:");
  for (const p of problems) console.error(`  - ${p}`);
  console.error(
    "Write the unprefixed property only; Lightning CSS adds the -webkit- form. " +
      "See documentation/gotchas.md.",
  );
  process.exit(1);
}
console.log(`check-built-css: ok (${files.length} stylesheet(s))`);
