import { type RefObject, useLayoutEffect } from "react";

/**
 * Whether the engine sizes a field to its content on its own.
 *
 * `field-sizing: content` (Baseline since 2026-06: Safari 26.2, Firefox 152).
 * Where it holds, the CSS does the whole job and no script measures anything.
 */
const native = () =>
  typeof CSS !== "undefined" && typeof CSS.supports === "function" && CSS.supports("field-sizing", "content");

/**
 * Grow a textarea to its content — the fallback half of `[field-sizing:content]`.
 *
 * Every auto-growing textarea wears `[field-sizing:content]` in its class; this
 * hook does the same thing by measurement only on an engine without it. Until
 * 2026-12-16 both textareas measured `scrollHeight` on every keystroke in every
 * browser — a forced layout per character, for something the platform now
 * does natively (documentation/AUDIT.md A-001, Modern Web Guidance
 * `form-fields-automatically-fit-contents`).
 */
export function useAutoGrow(ref: RefObject<HTMLTextAreaElement | null>, deps: unknown[]) {
  useLayoutEffect(() => {
    const field = ref.current;
    if (!field || native()) return;

    const resize = () => {
      field.style.height = "auto";
      if (!field.scrollHeight) return;
      // `scrollHeight` is content plus padding and the box is border-box, so
      // the border goes back on or the last line loses two pixels to it.
      const border = field.offsetHeight - field.clientHeight;
      field.style.height = `${field.scrollHeight + border}px`;
    };

    resize();
    window.addEventListener("resize", resize);
    return () => window.removeEventListener("resize", resize);
    // The caller's deps are what change the content.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, deps);
}
