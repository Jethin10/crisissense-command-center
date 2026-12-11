import { act, render, renderHook, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { GET as evalGet } from "@/app/api/eval/route";
import { GET as healthGet } from "@/app/api/health/route";
import { POST as triagePost } from "@/app/api/triage/route";
import HomePage from "@/app/page";
import { SidePanels } from "@/components/panels/SidePanels";
import { TrustPanel } from "@/components/panels/TrustPanel";
import { VerifiedMap } from "@/components/panels/VerifiedMap";
import { useHealth } from "@/hooks/useHealth";
import { useNightReplay } from "@/hooks/useNightReplay";
import { buildQueue } from "@/lib/pipeline/queue";
import { axeViolations } from "./axe";
import { renderWithLocale } from "./render";

vi.mock("@/components/map/LeafletMapCanvas", () => ({
  default: ({ points, label }: { points: Array<{ id: string; label: string }>; label: string }) => (
    <div role="img" aria-label={label} data-testid="leaflet">
      {points.map((point) => point.label).join(",")}
    </div>
  ),
}));

/** Routes browser fetches to the real Next.js route handlers: a true end-to-end path without a server. */
function realApiFetch(): typeof fetch {
  return (async (input: RequestInfo | URL, init?: RequestInit) => {
    const url = new URL(String(input), "http://localhost");
    if (url.pathname === "/api/health") return healthGet();
    if (url.pathname === "/api/eval") return evalGet(new Request(url));
    // jsdom's AbortSignal is not undici's, so forward everything except the signal.
    if (url.pathname === "/api/triage") return triagePost(new Request(url, { method: init?.method, headers: init?.headers, body: init?.body }));
    return new Response("not found", { status: 404 });
  }) as typeof fetch;
}

beforeEach(() => vi.stubGlobal("fetch", vi.fn(realApiFetch())));
afterEach(() => {
  vi.unstubAllGlobals();
  vi.useRealTimers();
});

describe("Command center end to end", () => {
  it("triages a message, verifies it, plots it, plans for it and logs every step", async () => {
    const { container } = render(<HomePage />);
    expect(screen.getAllByText(/Decision-support prototype/).length).toBeGreaterThan(0);
    expect(await screen.findByText("Offline rule engine")).toBeInTheDocument();

    await userEvent.type(screen.getByLabelText("Citizen message"), "Sutahata mein 5 log chhat pe phase hue hain, paani badh raha hai. call 9876543210");
    await userEvent.click(screen.getByRole("button", { name: "Analyze" }));

    const card = await screen.findByRole("article");
    expect(within(card).getByText(/life-safety floor|Critical/, { selector: "p" })).toBeInTheDocument();
    expect(await screen.findByText(/1 reports triaged/)).toBeInTheDocument();
    expect(card).not.toHaveTextContent("9876543210");
    expect(screen.getByText(/AI unavailable \(not configured\)/)).toBeInTheDocument();

    await userEvent.click(screen.getByRole("tab", { name: /Map/ }));
    expect(screen.getByText(/No verified locations yet/)).toBeInTheDocument();

    await userEvent.click(within(card).getByRole("button", { name: /^Confirm/ }));
    expect(await screen.findByTestId("leaflet")).toHaveTextContent("Sutahata");
    expect(screen.getByRole("table")).toHaveTextContent("Sutahata");

    await userEvent.click(screen.getByRole("tab", { name: /Plan/ }));
    expect(screen.getByText(/NDRF flood rescue boat team/)).toBeInTheDocument();

    await userEvent.click(screen.getByRole("tab", { name: /Audit/ }));
    expect(screen.getByRole("log")).toHaveTextContent(/confirmed/);

    expect(await axeViolations(container)).toEqual([]);
    expect(window.localStorage.getItem("crisissense.queue.v1")).not.toContain("9876543210");
  });

  it("loads a sample batch from the empty state and toggles the theme", async () => {
    render(<HomePage />);
    await userEvent.click(screen.getByRole("button", { name: "Load sample batch" }));
    expect((await screen.findAllByRole("article")).length).toBeGreaterThan(3);
    expect(screen.getByRole("region", { name: "Situation overview" })).toHaveTextContent(/Critical/);
    await userEvent.click(screen.getByRole("button", { name: /Switch to (light|dark) theme/ }));
    expect(document.documentElement.dataset.theme).toMatch(/light|dark/);
  });

  it("edits through the dialog, restores persisted state and clears the queue", async () => {
    const first = render(<HomePage />);
    await userEvent.type(screen.getByLabelText("Citizen message"), "help, 3 log phase hue hain");
    await userEvent.click(screen.getByRole("button", { name: "Analyze" }));
    const card = await screen.findByRole("article");
    await userEvent.click(within(card).getByRole("button", { name: /^Edit/ }));
    const location = screen.getByLabelText("Location");
    await userEvent.type(location, "Tamluk");
    await userEvent.click(screen.getByRole("button", { name: "Save" }));
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(await screen.findAllByText(/Edited by operator/)).not.toHaveLength(0);
    first.unmount();

    render(<HomePage />);
    expect(await screen.findByRole("article")).toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: "Clear queue" }));
    expect(screen.getByText(/No reports yet/)).toBeInTheDocument();
  });

  it("shows an error and keeps the text when the API fails", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => new Response(JSON.stringify({ error: { message: "Too many requests" } }), { status: 429 })),
    );
    render(<HomePage />);
    await userEvent.type(screen.getByLabelText("Citizen message"), "flood at Haldia");
    await userEvent.click(screen.getByRole("button", { name: "Analyze" }));
    expect(await screen.findByRole("alert")).toHaveTextContent("Too many requests");
    expect(screen.getByLabelText("Citizen message")).toHaveValue("flood at Haldia");
  });
});

describe("Trust panel", () => {
  it("loads live metrics and a confusion matrix, and switches split", async () => {
    const { container } = renderWithLocale(<TrustPanel />);
    expect(screen.getByRole("status")).toHaveTextContent("Running evaluation");
    expect(await screen.findByText("Hallucination rate")).toBeInTheDocument();
    expect(screen.getByText(/52 cases/)).toBeInTheDocument();
    expect(screen.getByRole("table", { name: /confusion matrix/ })).toBeInTheDocument();
    await userEvent.selectOptions(screen.getByLabelText(/split/i), "dev");
    expect(await screen.findByText(/60 cases/)).toBeInTheDocument();
    expect(await axeViolations(container)).toEqual([]);
  });
  it("reports load failures", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => new Response("", { status: 500 })),
    );
    renderWithLocale(<TrustPanel />);
    expect(await screen.findByRole("alert")).toHaveTextContent("Could not load evaluation");
  });
});

describe("VerifiedMap and SidePanels", () => {
  it("renders the map plus an accessible table for verified points only", async () => {
    renderWithLocale(<VerifiedMap points={[{ id: "1", lat: 22, lng: 88, label: "Haldia", priority: "high", people: null }]} />);
    expect(await screen.findByTestId("leaflet")).toHaveTextContent("Haldia");
    expect(screen.getByRole("row", { name: /Haldia High Unknown/ })).toBeInTheDocument();
  });
  it("switches between plan, map, trust and audit panels", async () => {
    renderWithLocale(<SidePanels view={buildQueue([])} points={[]} log={[]} />);
    expect(screen.getByText("No suggestions yet.")).toBeInTheDocument();
    await userEvent.click(screen.getByRole("tab", { name: "Trust" }));
    expect(await screen.findByText("Urgency accuracy")).toBeInTheDocument();
    await userEvent.click(screen.getByRole("tab", { name: "Audit" }));
    expect(screen.getByText("No operator actions yet.")).toBeInTheDocument();
  });
});

describe("hooks", () => {
  it("useHealth reports the engine and survives network failure", async () => {
    const { result } = renderHook(() => useHealth());
    await waitFor(() => expect(result.current.engine).toBe("rules"));
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => Promise.reject(new Error("offline"))),
    );
    const offline = renderHook(() => useHealth());
    expect(offline.result.current.engine).toBe("unknown");
  });

  it("useNightReplay replays events in order at the chosen speed, pauses and resets", async () => {
    vi.useFakeTimers();
    const send = vi.fn(async (_messages: Array<{ text: string }>) => true);
    const script = [
      { offsetMinutes: 0, text: "a" },
      { offsetMinutes: 10, text: "b" },
    ];
    const { result } = renderHook(() => useNightReplay(send, script));
    expect(result.current.clock).toBe("20:00");
    act(() => result.current.setSpeed(16));
    act(() => result.current.start());
    await act(async () => {
      await vi.advanceTimersByTimeAsync(0);
    });
    expect(send).toHaveBeenCalledTimes(1);
    expect(send.mock.calls[0]?.[0]?.[0]).toMatchObject({ text: "a" });
    act(() => result.current.pause());
    await act(async () => {
      await vi.advanceTimersByTimeAsync(10_000);
    });
    expect(send).toHaveBeenCalledTimes(1);
    act(() => result.current.start());
    await act(async () => {
      await vi.advanceTimersByTimeAsync(10 * 250);
    });
    expect(send).toHaveBeenCalledTimes(2);
    expect(result.current.clock).toBe("20:10");
    await act(async () => {
      await vi.advanceTimersByTimeAsync(10);
    });
    expect(result.current.running).toBe(false);
    act(() => result.current.reset());
    expect(result.current.done).toBe(0);
  });
});
