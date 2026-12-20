import { type ReactElement, type ReactNode, cloneElement, useCallback, useEffect, useId, useLayoutEffect, useRef, useState } from "react";

import { InlineMarkdown } from "./Markdown";
import type { RunPhase } from "../lib/types";
import { useSheetDrag } from "../lib/useSheetDrag";

/**
 * The two brand ramps, as SVG paint servers, and the ids that name them.
 *
 * A `stroke` cannot read `background-image`, so the trick a gradient *label*
 * uses — `background-clip: text` on `.brand-text` / `.track-text` in
 * `index.css` — has no equivalent for an icon. These are the same two ramps at
 * the same 120°, and they have to be kept in step with those two classes by
 * hand.
 *
 * They live here rather than in `Layout.tsx` because two files paint from them
 * now — the nav's four icons and the theme button in the same corner — and an
 * id spelled out in two components is an id that drifts in one of them. The
 * element is rendered once, from the shell.
 *
 * `userSpaceOnUse` over the whole 24×24 box, not the default
 * `objectBoundingBox`: an icon is several paths, and per-path bounding boxes
 * would give the magnifier's handle its own full orange-to-pink ramp beside a
 * circle already halfway through one. One ramp across the icon, whatever it is
 * drawn from.
 *
 * **A `url(#…)` that resolves to nothing paints nothing** — no fallback to
 * `currentColor`, no error, just an icon that is not there. Which is why
 * `layout.test.tsx` asserts both of these are in the document.
 */
/**
 * Native interest invokers: a hover, a keyboard focus or a long-press on a
 * `<button>` / `<a>` opens the `popover="hint"` it names in `interestfor`.
 * Chrome and Edge ship it; Safari and Firefox do not yet (Modern Web Guidance
 * `tooltip`).
 */
const INTEREST =
  typeof HTMLButtonElement !== "undefined" && "interestForElement" in HTMLButtonElement.prototype;

/** A `useId()` value as a CSS dashed ident — the colons are not allowed. */
const ident = (id: string) => `--tip-${id.replace(/[^a-zA-Z0-9_-]/g, "")}`;

/**
 * A short clarification of what a control does — the *tooltip* of the
 * `tooltip` guide, for text whose absence costs the user little.
 *
 * Replaces the `title=` attributes this app used everywhere until 2026-12-16
 * (documentation/AUDIT.md A-011): a `title` is unreachable by keyboard and by
 * touch, and a screen reader announces it unreliably. Now:
 *
 * - the text is the trigger's **accessible description** in every browser
 *   (`aria-describedby` to a node that is in the DOM, shown or not);
 * - where interest invokers exist it is a real `popover="hint"` opened by
 *   hover, focus and long-press, anchored under the trigger by `.tip`;
 * - elsewhere `title` stays, as the pointer-only nicety it was — never as the
 *   only copy.
 *
 * Information a user *needs* does not go here: that is a `Badge` `tip` (a
 * tappable toggletip) or plain text on the page.
 *
 * Spread `props` on a `<button>` or `<a>` (interest needs one of those), and
 * render `node` right after it.
 */
export function useHint(text: string | undefined, { describe = true }: { describe?: boolean } = {}) {
  const id = useId();
  if (!text) return { props: {}, node: null };
  const props: Record<string, string> = {};
  if (describe) props["aria-describedby"] = id;
  if (INTEREST) props.interestfor = id;
  else props.title = text;
  const node = INTEREST ? (
    <span id={id} popover="hint" className="tip">
      {text}
    </span>
  ) : describe ? (
    <span id={id} hidden>
      {text}
    </span>
  ) : null;
  return { props, node };
}

/**
 * `useHint` for a single `<button>` / `<a>` rendered inline — where a hook
 * cannot be called, inside a `.map()`. Clones the element with the hint's
 * props and puts the hint node after it.
 */
export function WithHint({
  hint,
  describe = true,
  children,
}: {
  hint: string | undefined;
  describe?: boolean;
  children: ReactElement<Record<string, unknown>>;
}) {
  const { props, node } = useHint(hint, { describe });
  return (
    <>
      {cloneElement(children, props)}
      {node}
    </>
  );
}

/** The header strip that says the account setup is unfinished — what a dimmed
 *  Jobs / Tracker link points at with `aria-describedby`. */
export const SETUP_PENDING_ID = "setup-pending";

export const NAV_GRADIENT = { flame: "nav-gradient-flame", track: "nav-gradient-track" } as const;

/** What an icon puts in `stroke` to be painted by one of them. */
export const navStroke = (id: string) => `url(#${id})`;

export function NavGradients() {
  return (
    <svg width="0" height="0" aria-hidden="true" focusable="false" className="absolute">
      <defs>
        <linearGradient
          id={NAV_GRADIENT.flame}
          gradientUnits="userSpaceOnUse"
          x1="0"
          y1="0"
          x2="20.8"
          y2="12"
        >
          <stop offset="0%" stopColor="var(--color-flame-from)" />
          <stop offset="100%" stopColor="var(--color-flame-to)" />
        </linearGradient>
        <linearGradient
          id={NAV_GRADIENT.track}
          gradientUnits="userSpaceOnUse"
          x1="0"
          y1="0"
          x2="20.8"
          y2="12"
        >
          <stop offset="0%" stopColor="var(--color-track-from)" />
          <stop offset="100%" stopColor="var(--color-track-to)" />
        </linearGradient>
      </defs>
    </svg>
  );
}

/**
 * The round 44px corner button, in its two shapes: a link (Account, Settings)
 * and a button (the theme, which cycles in place).
 *
 * All three are drawn in the brand ramp at rest and take the selected tab's
 * halo when pointed at, focused, or — for the two links — on their own page.
 * The gradient is the resting state rather than the hover reward because these
 * are drawings whose labels live in a tooltip: colour is what carries them, and
 * a phone has no pointer to reveal anything with.
 *
 * `border-transparent` is load-bearing. `.nav-lit` recolours that border rather
 * than declaring one, and a rule that *adds* a 1px border grows the button by
 * two under the pointer.
 */
export const CORNER_BUTTON =
  "nav-lit nav-flame flex h-11 w-11 items-center justify-center rounded-full border border-transparent transition";

export function Card({
  children,
  className = "",
}: {
  children: ReactNode;
  className?: string;
}) {
  return (
    // Deliberately opaque. A Card holds agent prose, a rendered document or a
    // form — the content layer, where glass costs contrast on the one thing
    // this app exists to produce. See documentation/design-language.md.
    //
    // `min-w-0` is what keeps a phone from scrolling sideways (2026-09-10). A
    // grid or flex item defaults to `min-width: auto`, which means "never
    // narrower than my widest unbreakable content" — so one `truncate`
    // filename, one long URL or one code token inside a Card widened its whole
    // track and, with it, the page: the base-document cards ran to 523px in a
    // 375px viewport. In normal block flow this changes nothing at all.
    <div
      className={`squircle min-w-0 rounded-card border border-ink-200 bg-white p-4 shadow-sm sm:p-5 dark:border-ink-800 dark:bg-ink-900 ${className}`}
    >
      {children}
    </div>
  );
}

/**
 * A heading and the controls that belong to it.
 *
 * The two stack on a phone rather than sharing a row: the actions here are
 * things like the results slider and "Run Investigator", which squeezed into the
 * right-hand half of a 360px screen would be unreadable and barely tappable.
 */
export function SectionTitle({
  title,
  subtitle,
  action,
}: {
  title: string;
  subtitle?: string;
  action?: ReactNode;
}) {
  return (
    <div className="mb-4 flex flex-col items-stretch gap-3 sm:flex-row sm:flex-wrap sm:items-start sm:justify-between">
      <div className="min-w-0">
        <h2 className="text-lg font-semibold tracking-tight">{title}</h2>
        {subtitle && (
          <p className="mt-0.5 max-w-2xl text-sm text-ink-500 dark:text-ink-400">{subtitle}</p>
        )}
      </div>
      {action}
    </div>
  );
}

type ButtonProps = {
  children: ReactNode;
  onClick?: () => void;
  /**
   * Only ever used to stop a drag surface from swallowing this button.
   *
   * A captured pointer makes the browser fire `click` at the capturing element
   * instead of the button under the finger, so a button inside the sheet's grab
   * handle or the deck's card has to keep `pointerdown` from reaching it. See
   * `lib/useSheetDrag.ts`.
   */
  onPointerDown?: (event: React.PointerEvent<HTMLButtonElement>) => void;
  disabled?: boolean;
  variant?: "primary" | "secondary" | "ghost" | "danger" | "glass";
  size?: "sm" | "md";
  type?: "button" | "submit";
  /**
   * What the button does, at more length than its label: a `useHint` — an
   * accessible description everywhere, a hover/focus hint where the browser
   * has interest invokers. Not a `title` attribute any more (AUDIT A-011).
   */
  title?: string;
  /** The accessible name, for a button whose content is a glyph ("✕"). */
  ariaLabel?: string;
  className?: string;
};

export function Button({
  children,
  onClick,
  onPointerDown,
  disabled,
  variant = "primary",
  size = "md",
  type = "button",
  title,
  ariaLabel,
  className = "",
}: ButtonProps) {
  const base =
    "squircle inline-flex items-center justify-center gap-2 rounded-control font-medium transition disabled:cursor-not-allowed disabled:opacity-50";
  // Taller than they look on a phone: the padding that reads right on a laptop
  // leaves a 28px target, and a finger is nearer 44px wide.
  const sizes = {
    sm: "min-h-9 px-3 py-1.5 text-xs sm:min-h-0 sm:px-2.5 sm:py-1",
    md: "min-h-11 px-4 py-2.5 text-sm sm:min-h-0 sm:px-3.5 sm:py-2",
  };
  const variants = {
    primary: "brand-gradient text-white shadow-sm shadow-accent-600/25 hover:brightness-105",
    secondary:
      "border border-ink-200 bg-white text-ink-800 hover:bg-ink-50 dark:border-ink-700 dark:bg-ink-800 dark:text-ink-100 dark:hover:bg-ink-700",
    ghost: "text-ink-600 hover:bg-ink-100 dark:text-ink-300 dark:hover:bg-ink-800",
    // A control that sits on top of something — the deck's actions, the trash
    // button over a card. Glass is correct here: it is the layer above.
    glass: "glass text-ink-800 hover:brightness-105 dark:text-ink-100",
    danger: "bg-red-600 text-white hover:bg-red-700",
  };
  // A hint that only repeats the name would be read twice.
  const hint = useHint(title, { describe: title !== ariaLabel });
  return (
    <>
      <button
        type={type}
        {...hint.props}
        aria-label={ariaLabel}
        onClick={onClick}
        onPointerDown={onPointerDown}
        disabled={disabled}
        className={`${base} ${sizes[size]} ${variants[variant]} ${className}`}
      >
        {children}
      </button>
      {hint.node}
    </>
  );
}

export function Badge({
  children,
  tone = "neutral",
  title,
  className = "",
}: {
  children: ReactNode;
  tone?: "neutral" | "good" | "warn" | "bad" | "info";
  /**
   * What the badge means. Not a `title` attribute (AUDIT A-011): with one, the
   * badge becomes a **toggletip** — the badge itself is the button, a tap,
   * click or Enter opens the sentence in a popover under it, Esc or a tap
   * elsewhere closes it. These sentences are why a posting was dropped or a
   * score blocks, which a phone user needs as much as a mouse user.
   */
  title?: string;
  className?: string;
}) {
  const tones = {
    neutral: "bg-ink-100 text-ink-700 dark:bg-ink-800 dark:text-ink-300",
    good: "bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300",
    warn: "bg-amber-100 text-amber-900 dark:bg-amber-950 dark:text-amber-300",
    bad: "bg-red-100 text-red-800 dark:bg-red-950 dark:text-red-300",
    info: "bg-accent-500/15 text-accent-700 dark:text-accent-400",
  };
  const shape = `inline-flex items-center gap-1 rounded-chip px-1.5 py-0.5 text-xs font-medium ${tones[tone]} ${className}`;
  if (!title) return <span className={shape}>{children}</span>;
  // A dotted underline is the affordance: this badge opens something.
  return (
    <Toggletip className={`${shape} underline decoration-dotted decoration-1 underline-offset-2`} tip={title}>
      {children}
    </Toggletip>
  );
}

/**
 * A button whose only job is to show a sentence — the `tooltip` guide's
 * toggletip, opened by activation rather than by hover.
 *
 * `popover="auto"` + `popovertarget` (Baseline since 2025-01), not
 * `popover="hint"`: a click-opened hint would fall back to `manual` where
 * `hint` is missing and then never close. `role="tooltip"` on the popover and
 * `aria-expanded` kept in step from its `toggle` event, as the guide asks for a
 * trigger that opens on activation. Anchored under the trigger by an explicit
 * `anchor-name` (an implicit `popovertarget` anchor is not everywhere yet);
 * where anchor positioning is missing the browser centres it.
 *
 * `onPointerDown` stops at the button: on the swipe deck's card and the sheet's
 * handle a captured pointer would otherwise send the click to the drag
 * surface (see `useSheetDrag`).
 */
export function Toggletip({
  children,
  tip,
  label,
  className = "",
}: {
  children: ReactNode;
  tip: string;
  /** The name, when the visible content is a glyph like "?". */
  label?: string;
  className?: string;
}) {
  const id = useId();
  const anchor = ident(id);
  const popover = useRef<HTMLSpanElement>(null);
  const [open, setOpen] = useState(false);

  useEffect(() => {
    const node = popover.current;
    if (!node) return;
    const onToggle = (event: Event) => setOpen((event as ToggleEvent).newState === "open");
    node.addEventListener("toggle", onToggle);
    return () => node.removeEventListener("toggle", onToggle);
  }, []);

  return (
    <>
      <button
        type="button"
        popoverTarget={id}
        aria-label={label}
        aria-expanded={open}
        onPointerDown={(event) => event.stopPropagation()}
        className={`cursor-help ${className}`}
        style={{ anchorName: anchor } as React.CSSProperties}
      >
        {children}
      </button>
      <span
        ref={popover}
        id={id}
        popover="auto"
        role="tooltip"
        className="tip"
        style={{ positionAnchor: anchor } as React.CSSProperties}
      >
        {tip}
      </span>
    </>
  );
}

/** Score badge shared by job fit scores and audit scores — both are 0–10. */
export function ScoreBadge({
  score,
  label,
  threshold,
}: {
  score: number;
  label?: string;
  threshold?: number;
}) {
  const bar = threshold ?? 7;
  const tone = score >= bar ? "good" : score >= bar - 2 ? "warn" : "bad";
  return (
    <Badge
      tone={tone}
      title={threshold ? `Pass mark is ${threshold}` : undefined}
    >
      {label ? `${label} ` : ""}
      {score.toFixed(1)}
      <span className="opacity-60">/10</span>
    </Badge>
  );
}

export function Spinner({ label }: { label?: string }) {
  return (
    <span className="inline-flex items-center gap-2 text-sm text-ink-500 dark:text-ink-400">
      <span className="h-3.5 w-3.5 animate-spin rounded-full border-2 border-ink-300 border-t-accent-600" />
      {label}
    </span>
  );
}

/**
 * What a streaming run is doing, one line per stage as it starts.
 *
 * Deliberately not a checklist: the lines say what has begun, not what has
 * finished, because a run whose stages overlap would otherwise tick things off
 * while they were still happening. The newest line is the live one.
 */
export function RunProgress({
  phases,
  running,
  hint,
}: {
  phases: RunPhase[];
  running: boolean;
  hint?: string;
}) {
  if (!running && phases.length === 0) return null;
  return (
    <Card className="space-y-2">
      {hint && <p className="text-sm text-ink-500 dark:text-ink-400">{hint}</p>}
      {phases.length === 0 ? (
        <Spinner label="Starting the run…" />
      ) : (
        <ol className="space-y-1.5">
          {phases.map((phase, index) => {
            const live = running && index === phases.length - 1;
            return (
              <li key={index} className="flex items-start gap-2 text-sm">
                {live ? (
                  <Spinner />
                ) : (
                  <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-ink-300 dark:bg-ink-600" />
                )}
                <span className={live ? "" : "text-ink-500 dark:text-ink-400"}>
                  {phase.message}
                </span>
              </li>
            );
          })}
        </ol>
      )}
    </Card>
  );
}

export function EmptyState({
  title,
  hint,
  action,
}: {
  title: string;
  hint?: string;
  action?: ReactNode;
}) {
  return (
    <div className="squircle rounded-card border border-dashed border-ink-300 p-6 text-center sm:p-8 dark:border-ink-700">
      <p className="font-medium">{title}</p>
      {hint && <p className="mx-auto mt-1 max-w-md text-sm text-ink-500 dark:text-ink-400">{hint}</p>}
      {action && <div className="mt-4 flex justify-center">{action}</div>}
    </div>
  );
}

export function ErrorNote({ error }: { error: unknown }) {
  if (!error) return null;
  const message = error instanceof Error ? error.message : String(error);
  return (
    // `role="alert"`: every caller shows this after an action failed — a run,
    // a save, an upload — so it is announced the moment it appears (A-007,
    // Modern Web Guidance `accessibility` § Live Regions).
    <div
      role="alert"
      className="rounded-lg border border-red-300 bg-red-50 px-3 py-2 text-sm text-red-800 dark:border-red-900 dark:bg-red-950/40 dark:text-red-300">
      {message}
    </div>
  );
}

export function Field({ label, children }: { label: string; children: ReactNode }) {
  return (
    <label className="block">
      <span className="mb-1 block text-xs font-medium uppercase tracking-wide text-ink-500 dark:text-ink-400">
        {label}
      </span>
      {children}
    </label>
  );
}

/**
 * The shared field style.
 *
 * `text-sm` is a laptop measurement; index.css raises every field to 16px under
 * the `sm` breakpoint, because Safari zooms the page in on a smaller one and
 * never zooms back out.
 */
export const inputClass =
  "w-full rounded-control border border-ink-200 bg-white px-3 py-2.5 text-sm outline-hidden focus:border-accent-500 focus:ring-2 focus:ring-accent-500/20 sm:py-2 dark:border-ink-700 dark:bg-ink-950 dark:text-ink-100";

export function KeyValue({ label, value }: { label: string; value: ReactNode }) {
  if (value === null || value === undefined || value === "") return null;
  return (
    <div className="flex gap-2 text-sm">
      <span className="shrink-0 text-ink-500 dark:text-ink-400">{label}</span>
      <span className="min-w-0 break-words">{value}</span>
    </div>
  );
}

export function BulletList({ items, tone }: { items?: string[]; tone?: "bad" | "good" }) {
  if (!items?.length) return null;
  const colour =
    tone === "bad"
      ? "text-red-700 dark:text-red-400"
      : tone === "good"
        ? "text-emerald-700 dark:text-emerald-400"
        : "";
  return (
    // Every caller fills this from an agent's string list, and agents label
    // their bullets — "**Timing:** the deadline is before your term ends".
    <ul className={`list-disc space-y-1 pl-5 text-sm ${colour}`}>
      {items.map((item, index) => (
        <li key={index}>
          <InlineMarkdown>{item}</InlineMarkdown>
        </li>
      ))}
    </ul>
  );
}

// `closedby="any"` is light dismiss (Chrome, Edge, Firefox). Safari has no
// `closedby`, so there the backdrop tap is done by hand: a press AND a release
// both outside the dialog's box — the pointer position, not event.target, since
// the dialog is also the target of its own padding (Modern Web Guidance's
// `dialog` fallback).
const NATIVE_LIGHT_DISMISS =
  typeof HTMLDialogElement !== "undefined" && "closedBy" in HTMLDialogElement.prototype;

function outside(event: { clientX: number; clientY: number }, el: Element): boolean {
  const r = el.getBoundingClientRect();
  return (
    event.clientX < r.left || event.clientX > r.right || event.clientY < r.top || event.clientY > r.bottom
  );
}

/**
 * A sheet floating over the app.
 *
 * The control layer, so it is glass — and the one place in this app where a
 * backdrop blur is doing what Apple's material is actually for: separating a
 * temporary surface from the page it interrupts without hiding it.
 *
 * **A native `<dialog>` opened with `showModal()`** since 2026-12-13 (AUDIT.md
 * A-005, Modern Web Guidance `dialog`). Until then it was a `div role="dialog"
 * aria-modal` that got the non-visual part right by hand — an Esc listener,
 * focus saved and restored, `body.style.overflow = "hidden"` — and still let Tab
 * walk out into the page, left the page reachable to a screen reader, and let
 * Android's back gesture leave the page. The browser now does all of it in the
 * top layer: an inert page, focus kept inside, Esc and the back gesture, and
 * focus returned to whatever opened it. So there is NO Esc handler, NO focus
 * code, NO role/aria-modal and NO scroll lock here, and none may be added back
 * (the lock also broke the header's `position: sticky`); the page stops
 * scrolling through `overscroll-behavior` on `.sheet-dialog` and its
 * `::backdrop` in index.css.
 *
 * **`open` drives the dialog, and the `<dialog>` stays mounted.** Callers close
 * it by prop (a Generate that starts a run, a restore that empties the trash),
 * so `open` turns into `showModal()` / `close()` and every close goes through
 * `dialog.close()` — which is what returns focus. Only the content mounts
 * while open, so a field inside starts clean. The `close` event calls `onClose`
 * unless the caller closed it itself.
 *
 * On a phone, where this is a bottom sheet rather than a centred box: **pulling
 * it down closes it**, exactly as the ✕ does. That is the gesture the shape
 * promises — a panel that rose from the bottom edge should go back to it — and
 * on a 375px screen the cross is a 24px target in the corner furthest from the
 * thumb that opened the sheet. The grabber above the title is the affordance;
 * it is also the handle, because a drag surface wrapped around the whole sheet
 * would fight the paste field, the chat composer and the scroll.
 *
 * → the cross-project Liquid Glass recipe, § 13 & § 14
 */
export function Modal({
  open,
  onClose,
  title,
  children,
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  children: ReactNode;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const pressedOutside = useRef(false);
  const closedByCaller = useRef(false);
  const latestOnClose = useRef(onClose);
  const titleId = useId();
  const close = useCallback(() => dialog.current?.close(), []);
  const drag = useSheetDrag(close);

  useLayoutEffect(() => {
    latestOnClose.current = onClose;
  });

  // A layout effect, so a caller's close never paints one frame of an open,
  // emptied dialog. Guarded both ways: StrictMode runs it twice, and
  // showModal() on an open dialog throws. No cleanup that closes — a close()
  // there would queue a `close` event that lands after StrictMode's re-run.
  useLayoutEffect(() => {
    const node = dialog.current;
    if (!node) return;
    if (open && !node.open) node.showModal();
    if (!open && node.open) {
      closedByCaller.current = true;
      node.close();
    }
  }, [open]);

  useEffect(() => {
    const node = dialog.current;
    if (!node) return;
    function onDialogClose() {
      if (closedByCaller.current) closedByCaller.current = false;
      else latestOnClose.current();
    }
    node.addEventListener("close", onDialogClose);
    return () => node.removeEventListener("close", onDialogClose);
  }, []);

  return (
    <dialog
      ref={dialog}
      {...({ closedby: "any" } as Record<string, string>)}
      aria-labelledby={titleId}
      onPointerDown={(event) => {
        // A backdrop press targets the dialog itself; a press on its content
        // never does — checked first, so a zero-size box (jsdom) is not "outside".
        if (!NATIVE_LIGHT_DISMISS) {
          pressedOutside.current =
            event.target === event.currentTarget && outside(event, event.currentTarget);
        }
      }}
      onPointerUp={(event) => {
        if (!NATIVE_LIGHT_DISMISS && pressedOutside.current && outside(event, event.currentTarget)) {
          close();
        }
        pressedOutside.current = false;
      }}
      // A column with a fixed head and a scrolling body, rather than one
      // scrolling box: the grabber has to stay reachable after the sheet has
      // been read, and a handle that scrolls away is a handle you have to
      // scroll back to before you can use it. `display` only when [open]: an
      // unconditional `flex` would override the closed dialog's `display: none`.
      className="sheet-dialog glass squircle max-h-[85vh] w-full flex-col rounded-t-sheet outline-hidden sm:max-w-lg sm:rounded-sheet [&[open]]:flex"
      style={{
        transform: drag.dy ? `translateY(${drag.dy}px)` : undefined,
        // Follow the finger exactly while it is down; ease home when it lifts
        // without committing.
        transition: drag.dragging ? "none" : "transform 180ms ease-out",
      }}
    >
      {open && (
        <>
          <div
            {...drag.bind}
            // `touch-none` so a downward drag here is the gesture and not a
            // scroll of the body underneath — the two would otherwise share the
            // same finger.
            className="shrink-0 cursor-grab touch-none select-none px-4 pb-3 pt-3 active:cursor-grabbing sm:px-5 sm:pt-5"
          >
            {/* The grabber. Only on a phone: at `sm` this is a centred box that
                never touched an edge, so there is nothing to pull it back to. */}
            <div
              aria-hidden="true"
              className="mx-auto mb-3 h-1.5 w-10 rounded-full bg-ink-400 sm:hidden dark:bg-ink-500"
            />
            <div className="flex items-start justify-between gap-3">
              {/* h1: a modal's heading is the first in its scope (guide). */}
              <h1 id={titleId} className="text-base font-semibold tracking-tight">
                {title}
              </h1>
              <Button
                size="sm"
                variant="ghost"
                onClick={close}
                // Without this the handle captures the pointer and the browser
                // fires the click at the handle instead of at this button.
                onPointerDown={(event) => event.stopPropagation()}
                title="Close"
                // The glyph alone is named "multiplication x" (A-007).
                ariaLabel="Close"
              >
                ✕
              </Button>
            </div>
          </div>
          <div className="safe-bottom min-h-0 flex-1 overflow-y-auto px-4 pb-4 sm:px-5 sm:pb-5">
            {children}
          </div>
        </>
      )}
    </dialog>
  );
}

/**
 * The round button that floats bottom-right on a phone.
 *
 * Positioned by `.fab-dock` in index.css rather than by utilities here, because
 * its offset and the tab bar's are one measurement — they must move together or
 * they overlap on a device with a home indicator.
 */
export function FloatingAction({
  label,
  onClick,
  children,
  className = "",
}: {
  label: string;
  onClick: () => void;
  children: ReactNode;
  className?: string;
}) {
  const hint = useHint(label, { describe: false });
  return (
    <>
    <button
      type="button"
      onClick={onClick}
      aria-label={label}
      {...hint.props}
      className={`fab-dock brand-gradient flex h-14 w-14 items-center justify-center rounded-full text-2xl leading-none text-white shadow-lg shadow-accent-600/30 transition active:scale-95 ${className}`}
    >
      {children}
    </button>
    {hint.node}
    </>
  );
}
