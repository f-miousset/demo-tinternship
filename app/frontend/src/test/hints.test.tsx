/**
 * The replacements for `title=` tooltips (documentation/AUDIT.md A-011).
 *
 * Both fail quietly if they regress: a `title` that comes back looks fine with
 * a mouse and is simply absent on a phone, and a toggletip whose popover is
 * not wired opens nothing and logs nothing.
 */
import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { Badge, Button } from "../components/ui";

describe("hints and toggletips", () => {
  it("turns a Badge's explanation into a toggletip a tap can open", () => {
    render(<Badge title="Runs drop these before you see them">404</Badge>);
    const trigger = screen.getByRole("button", { name: "404" });
    expect(trigger.getAttribute("aria-expanded")).toBe("false");
    expect(trigger.hasAttribute("title")).toBe(false);
    const target = trigger.getAttribute("popovertarget");
    const tip = document.getElementById(target!);
    expect(tip?.getAttribute("popover")).toBe("auto");
    expect(tip?.getAttribute("role")).toBe("tooltip");
    expect(tip?.textContent).toBe("Runs drop these before you see them");
  });

  it("leaves a Badge with nothing to explain as plain text", () => {
    render(<Badge>advisory</Badge>);
    expect(screen.queryByRole("button")).toBeNull();
  });

  it("makes a Button's hint its accessible description", () => {
    render(<Button title="Nothing is deleted — you can put it back">Trash</Button>);
    const button = screen.getByRole("button", { name: "Trash" });
    // jsdom has no interest invokers, so this is the fallback path: the text
    // is a description in the DOM, and `title` only rides along for a mouse.
    const described = document.getElementById(button.getAttribute("aria-describedby")!);
    expect(described?.textContent).toBe("Nothing is deleted — you can put it back");
  });

  it("does not describe a button with its own name twice", () => {
    render(
      <Button title="Close" ariaLabel="Close">
        ✕
      </Button>,
    );
    expect(screen.getByRole("button", { name: "Close" }).hasAttribute("aria-describedby")).toBe(false);
  });
});
