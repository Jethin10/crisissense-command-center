import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import RouteError from "@/app/error";
import GlobalError from "@/app/global-error";
import Loading from "@/app/loading";
import NotFound from "@/app/not-found";
import { axeViolations } from "./axe";

describe("App Router resilience boundaries", () => {
  it("renders RouteError with alert semantics, calls reset, and passes axe", async () => {
    const spy = vi.spyOn(console, "error").mockImplementation(() => undefined);
    const reset = vi.fn();
    const { container } = render(<RouteError error={Object.assign(new Error("boom"), { digest: "d-1" })} reset={reset} />);
    expect(screen.getByRole("alert")).toHaveTextContent(/Something went wrong/);
    await userEvent.click(screen.getByRole("button", { name: "Try again" }));
    expect(reset).toHaveBeenCalledOnce();
    expect(await axeViolations(container)).toEqual([]);
    spy.mockRestore();
  });

  it("renders GlobalError fallback and triggers reload", async () => {
    const reset = vi.fn();
    render(<GlobalError error={new Error("root boom")} reset={reset} />);
    expect(screen.getByRole("alert")).toHaveTextContent(/call 112/);
    await userEvent.click(screen.getByRole("button", { name: "Reload console" }));
    expect(reset).toHaveBeenCalledOnce();
  });

  it("renders accessible NotFound and Loading views with zero axe violations", async () => {
    const notFound = render(<NotFound />);
    expect(screen.getByRole("link", { name: "Return to command center" })).toHaveAttribute("href", "/");
    expect(await axeViolations(notFound.container)).toEqual([]);
    notFound.unmount();

    const loading = render(<Loading />);
    expect(screen.getByRole("status")).toHaveAttribute("aria-busy", "true");
    expect(await axeViolations(loading.container)).toEqual([]);
  });
});
