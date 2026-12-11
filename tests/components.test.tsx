import { act, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import { LocaleProvider, useLocale } from "@/components/common/LocaleProvider";
import { PriorityBadge } from "@/components/common/PriorityBadge";
import { Tabs } from "@/components/common/Tabs";
import { IntakePanel } from "@/components/intake/IntakePanel";
import { NightReplayPanel } from "@/components/intake/NightReplayPanel";
import { AppHeader } from "@/components/layout/AppHeader";
import { AuditLogPanel } from "@/components/panels/AuditLogPanel";
import { PlanPanel } from "@/components/panels/PlanPanel";
import { EditDialog } from "@/components/queue/EditDialog";
import { QueueBoard } from "@/components/queue/QueueBoard";
import type { NightReplay } from "@/hooks/useNightReplay";
import { buildQueue } from "@/lib/pipeline/queue";
import { axeViolations } from "./axe";
import { triageOne } from "./fixtures";
import { renderWithLocale } from "./render";

afterEach(() => vi.unstubAllGlobals());

describe("Tabs", () => {
  it("supports arrow, Home and End keys with roving tabindex", async () => {
    const onChange = vi.fn();
    renderWithLocale(
      <Tabs
        label="Views"
        active="a"
        onChange={onChange}
        items={[
          { key: "a", label: "A" },
          { key: "b", label: "B", badge: 2 },
          { key: "c", label: "C" },
        ]}
      >
        <p>panel</p>
      </Tabs>,
    );
    const tabA = screen.getByRole("tab", { name: "A" });
    expect(tabA).toHaveAttribute("tabindex", "0");
    fireEvent.keyDown(tabA, { key: "ArrowRight" });
    fireEvent.keyDown(tabA, { key: "ArrowLeft" });
    fireEvent.keyDown(tabA, { key: "End" });
    fireEvent.keyDown(tabA, { key: "Home" });
    fireEvent.keyDown(tabA, { key: "x" });
    expect(onChange.mock.calls.map((call) => call[0])).toEqual(["b", "c", "c", "a"]);
    expect(screen.getByRole("tabpanel")).toHaveTextContent("panel");
  });
});

describe("LocaleProvider and header", () => {
  it("switches UI language, updates <html lang> and persists the choice", async () => {
    renderWithLocale(<AppHeader health={{ engine: "rules", reason: "not_configured" }} stats={{ total: 1, incidents: 1, verify: 0 }} />);
    expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent("CrisisSense Command");
    expect(screen.getByRole("status")).toHaveTextContent("Offline rule engine");
    await userEvent.selectOptions(screen.getByLabelText("Interface language"), "bn");
    expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent("ক্রাইসিসসেন্স");
    expect(document.documentElement.lang).toBe("bn");
    expect(window.localStorage.getItem("crisissense.locale")).toBe('"bn"');
  });
  it("shows Gemini and unknown engine states", () => {
    const { rerender } = renderWithLocale(<AppHeader health={{ engine: "gemini", reason: null }} stats={{ total: 0, incidents: 0, verify: 0 }} />);
    expect(screen.getByRole("status")).toHaveTextContent("Gemini online");
    rerender(
      <LocaleProvider>
        <AppHeader health={{ engine: "unknown", reason: null }} stats={{ total: 0, incidents: 0, verify: 0 }} />
      </LocaleProvider>,
    );
    expect(screen.getByRole("status")).toHaveTextContent("Checking AI status");
  });
  it("throws a clear error when used outside the provider", () => {
    const Probe = () => <span>{useLocale().locale}</span>;
    vi.spyOn(console, "error").mockImplementation(() => undefined);
    expect(() => render(<Probe />)).toThrow(/LocaleProvider/);
  });
  it("renders priority with text, not colour alone", () => {
    renderWithLocale(<PriorityBadge level="critical" score={88} />, "hi");
    expect(screen.getByText("गंभीर", { exact: false })).toBeInTheDocument();
  });
});

describe("IntakePanel", () => {
  it("submits a single message on the text channel and clears the box", async () => {
    const onSubmit = vi.fn(async () => true);
    const { container } = renderWithLocale(<IntakePanel status={{ state: "idle" }} onSubmit={onSubmit} />);
    const box = screen.getByLabelText("Citizen message");
    expect(screen.getByRole("button", { name: "Analyze" })).toBeDisabled();
    await userEvent.type(box, "Haldia flood, 3 log phase");
    await userEvent.click(screen.getByRole("button", { name: "Analyze" }));
    expect(onSubmit).toHaveBeenCalledWith([{ text: "Haldia flood, 3 log phase" }], "text");
    expect(box).toHaveValue("");
    expect(await axeViolations(container)).toEqual([]);
  });
  it("splits bulk paste into messages", async () => {
    const onSubmit = vi.fn(async () => false);
    renderWithLocale(<IntakePanel status={{ state: "idle" }} onSubmit={onSubmit} />);
    await userEvent.click(screen.getByLabelText("Bulk paste"));
    fireEvent.change(screen.getByLabelText("One message per line"), { target: { value: "one\ntwo\n\nthree" } });
    await userEvent.click(screen.getByRole("button", { name: "Analyze (3)" }));
    expect(onSubmit).toHaveBeenCalledWith([{ text: "one" }, { text: "two" }, { text: "three" }], "bulk");
    expect(screen.getByLabelText("One message per line")).toHaveValue("one\ntwo\n\nthree");
  });
  it("loads messages from a CSV file", async () => {
    const onSubmit = vi.fn(async () => true);
    renderWithLocale(<IntakePanel status={{ state: "idle" }} onSubmit={onSubmit} />);
    await userEvent.click(screen.getByLabelText("CSV upload"));
    const file = new File(["message\nflood at Haldia\nhelp at Tamluk"], "reports.csv", { type: "text/csv" });
    await userEvent.upload(screen.getByLabelText("CSV file with a 'message' column"), file);
    expect(await screen.findByText("2 messages loaded from CSV")).toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: "Analyze (2)" }));
    expect(onSubmit).toHaveBeenCalledWith([{ text: "flood at Haldia" }, { text: "help at Tamluk" }], "csv");
  });
  it("fills a sample, shows loading and error states", async () => {
    const { rerender } = renderWithLocale(<IntakePanel status={{ state: "error", message: "network error" }} onSubmit={vi.fn(async () => true)} />);
    expect(screen.getByRole("alert")).toHaveTextContent("network error");
    fireEvent.click(screen.getAllByRole("button", { name: /Sutahata/, hidden: true })[0] as HTMLElement);
    expect((screen.getByLabelText("Citizen message") as HTMLTextAreaElement).value).toContain("Sutahata");
    rerender(
      <LocaleProvider>
        <IntakePanel status={{ state: "loading" }} onSubmit={vi.fn(async () => true)} />
      </LocaleProvider>,
    );
    expect(screen.getByRole("button", { name: "Analyzing…" })).toHaveAttribute("aria-busy", "true");
  });
  it("dictates with the Web Speech API into the box and marks the channel as voice", async () => {
    class FakeRecognition {
      lang = "";
      interimResults = true;
      continuous = true;
      onresult: ((event: { results: Array<Array<{ transcript: string }>> }) => void) | null = null;
      onend: (() => void) | null = null;
      onerror: (() => void) | null = null;
      start() {
        this.onresult?.({ results: [[{ transcript: "pani bhar gaya Haldia" }]] });
        this.onend?.();
      }
      stop() {}
    }
    vi.stubGlobal("webkitSpeechRecognition", FakeRecognition);
    const onSubmit = vi.fn(async () => true);
    renderWithLocale(<IntakePanel status={{ state: "idle" }} onSubmit={onSubmit} />);
    await userEvent.click(await screen.findByRole("button", { name: /Dictate/ }));
    expect(screen.getByLabelText("Citizen message")).toHaveValue("pani bhar gaya Haldia");
    await userEvent.click(screen.getByRole("button", { name: "Analyze" }));
    expect(onSubmit).toHaveBeenCalledWith([{ text: "pani bhar gaya Haldia" }], "voice");
  });
  it("explains when voice input is unsupported", () => {
    renderWithLocale(<IntakePanel status={{ state: "idle" }} onSubmit={vi.fn(async () => true)} />);
    expect(screen.getByText("Voice input is not supported in this browser")).toBeInTheDocument();
  });
});

describe("NightReplayPanel", () => {
  const replay = (overrides: Partial<NightReplay> = {}): NightReplay => ({
    running: false,
    done: 0,
    total: 24,
    clock: "20:00",
    speed: 4,
    setSpeed: vi.fn(),
    start: vi.fn(),
    pause: vi.fn(),
    reset: vi.fn(),
    ...overrides,
  });
  it("exposes start, speed and progress accessibly", async () => {
    const value = replay();
    const { container } = renderWithLocale(<NightReplayPanel replay={value} />);
    await userEvent.click(screen.getByRole("button", { name: "Start replay" }));
    await userEvent.selectOptions(screen.getByLabelText("Speed"), "16");
    expect(value.start).toHaveBeenCalled();
    expect(value.setSpeed).toHaveBeenCalledWith(16);
    expect(screen.getByText(/0 of 24 messages/)).toBeInTheDocument();
    expect(await axeViolations(container)).toEqual([]);
  });
  it("shows pause while running and resume after", async () => {
    const running = replay({ running: true, done: 3 });
    const { rerender } = renderWithLocale(<NightReplayPanel replay={running} />);
    await userEvent.click(screen.getByRole("button", { name: "Pause" }));
    expect(running.pause).toHaveBeenCalled();
    rerender(
      <LocaleProvider>
        <NightReplayPanel replay={replay({ done: 3 })} />
      </LocaleProvider>,
    );
    expect(screen.getByRole("button", { name: "Resume" })).toBeInTheDocument();
  });
});

describe("QueueBoard", () => {
  async function setup() {
    const reports = await Promise.all([
      triageOne("Sutahata mein 5 log chhat pe phase hue hain, paani badh raha hai"),
      triageOne("lol aliens 😂😂 just kidding"),
    ]);
    const handlers = { onConfirm: vi.fn(), onEdit: vi.fn(), onReject: vi.fn(), onRestore: vi.fn(), onClear: vi.fn() };
    return { reports, handlers };
  }

  it("ranks incidents, explains every card and lanes reports that need verification", async () => {
    const { reports, handlers } = await setup();
    const { container } = renderWithLocale(<QueueBoard view={buildQueue(reports)} reports={reports} reviews={{}} meta={null} {...handlers} />);
    const cards = screen.getAllByRole("article");
    expect(within(cards[0] as HTMLElement).getAllByText(/Critical/)[0]).toBeInTheDocument();
    for (const card of cards) expect(within(card).getByText("Why this priority:")).toBeInTheDocument();
    expect(within(cards[0] as HTMLElement).getByTitle("location")).toHaveTextContent("Sutahata");
    await userEvent.click(screen.getByRole("tab", { name: /Needs verification/ }));
    expect(screen.getAllByRole("article")).toHaveLength(1);
    expect(screen.getByText(/Prank-like content/)).toBeInTheDocument();
    expect(await axeViolations(container)).toEqual([]);
  });

  it("wires Confirm/Edit/Reject buttons and C/E/R shortcuts", async () => {
    const { reports, handlers } = await setup();
    renderWithLocale(<QueueBoard view={buildQueue(reports)} reports={reports} reviews={{}} meta={null} {...handlers} />);
    const first = screen.getAllByRole("article")[0] as HTMLElement;
    await userEvent.click(within(first).getByRole("button", { name: /^Confirm/ }));
    await userEvent.click(within(first).getByRole("button", { name: /^Edit/ }));
    await userEvent.click(within(first).getByRole("button", { name: /^Reject/ }));
    fireEvent.keyDown(first, { key: "c" });
    fireEvent.keyDown(first, { key: "e" });
    fireEvent.keyDown(first, { key: "r" });
    fireEvent.keyDown(first, { key: "c", ctrlKey: true });
    expect(handlers.onConfirm).toHaveBeenCalledTimes(2);
    expect(handlers.onEdit).toHaveBeenCalledTimes(2);
    expect(handlers.onReject).toHaveBeenCalledTimes(2);
    await userEvent.click(screen.getByRole("button", { name: "Clear queue" }));
    expect(handlers.onClear).toHaveBeenCalled();
  });

  it("shows verified, edited and rejected states, fallback notice and auditor alerts", async () => {
    const { reports, handlers } = await setup();
    const [a, b] = reports as [(typeof reports)[0], (typeof reports)[0]];
    const reviews = {
      [a.id]: { status: "edited" as const, edit: { location: "Sutahata", peopleCount: 6, priority: "critical" as const, note: "called" }, updatedAt: "t" },
      [b.id]: { status: "rejected" as const, edit: null, updatedAt: "t" },
    };
    const view = buildQueue(reports, reviews);
    const meta = { engine: "rules" as const, model: null, fallbackReason: "api_error" as const, promptVersions: {} as never, latencyMs: 1, cacheHits: 0 };
    renderWithLocale(
      <QueueBoard view={{ ...view, audit: { invariantsChecked: 1, violations: ["x"] } }} reports={reports} reviews={reviews} meta={meta} {...handlers} />,
    );
    expect(screen.getByText(/AI unavailable \(api error\)/)).toBeInTheDocument();
    expect(screen.getByRole("alert")).toHaveTextContent("1 invariant violation");
    expect(screen.getAllByText("Edited by operator").length).toBeGreaterThan(0);
    await userEvent.click(screen.getByRole("tab", { name: /Verified/ }));
    expect(screen.getAllByRole("article")).toHaveLength(1);
    await userEvent.click(screen.getByRole("tab", { name: /Rejected/ }));
    await userEvent.click(screen.getByRole("button", { name: /^Restore/ }));
    expect(handlers.onRestore).toHaveBeenCalledWith(b.id);
  });

  it("shows merged duplicates and an empty state", async () => {
    const reports = await Promise.all([triageOne("Sutahata 5 log chhat pe phase hue hain"), triageOne("SUTAHATA 5 people on roof, send boat")]);
    const { rerender } = renderWithLocale(
      <QueueBoard
        view={buildQueue(reports)}
        reports={reports}
        reviews={{}}
        meta={null}
        onConfirm={vi.fn()}
        onEdit={vi.fn()}
        onReject={vi.fn()}
        onRestore={vi.fn()}
        onClear={vi.fn()}
      />,
    );
    expect(screen.getByText("2 reports merged")).toBeInTheDocument();
    rerender(
      <LocaleProvider>
        <QueueBoard
          view={buildQueue([])}
          reports={[]}
          reviews={{}}
          meta={null}
          onConfirm={vi.fn()}
          onEdit={vi.fn()}
          onReject={vi.fn()}
          onRestore={vi.fn()}
          onClear={vi.fn()}
        />
      </LocaleProvider>,
    );
    expect(screen.getByText(/No reports yet/)).toBeInTheDocument();
  });
});

describe("EditDialog", () => {
  it("validates with Zod, traps focus, saves and closes on Escape", async () => {
    const report = await triageOne("Sutahata 5 log phase hue hain");
    const onSave = vi.fn();
    const onClose = vi.fn();
    const { container } = renderWithLocale(<EditDialog report={report} initial={null} onSave={onSave} onClose={onClose} />);
    const dialog = screen.getByRole("dialog", { name: "Edit report" });
    const location = screen.getByLabelText("Location");
    expect(location).toHaveFocus();
    expect(location).toHaveValue("Sutahata");

    const people = screen.getByLabelText("People");
    await userEvent.clear(people);
    await userEvent.type(people, "abc");
    await userEvent.click(screen.getByRole("button", { name: "Save" }));
    expect(screen.getByRole("alert")).toHaveTextContent("peopleCount");
    expect(onSave).not.toHaveBeenCalled();

    await userEvent.clear(people);
    await userEvent.type(people, "7");
    await userEvent.selectOptions(screen.getByLabelText("Priority"), "critical");
    await userEvent.type(screen.getByLabelText("Operator note"), "called back");
    await userEvent.click(screen.getByRole("button", { name: "Save" }));
    expect(onSave).toHaveBeenCalledWith({ location: "Sutahata", peopleCount: 7, priority: "critical", note: "called back" });

    const cancel = screen.getByRole("button", { name: "Cancel" });
    cancel.focus();
    fireEvent.keyDown(dialog, { key: "Tab" });
    expect(location).toHaveFocus();
    fireEvent.keyDown(dialog, { key: "Tab", shiftKey: true });
    expect(cancel).toHaveFocus();
    fireEvent.keyDown(dialog, { key: "a" });
    fireEvent.keyDown(dialog, { key: "Escape" });
    expect(onClose).toHaveBeenCalled();
    expect(await axeViolations(container)).toEqual([]);
  });
  it("starts from an existing edit and allows clearing optional fields", async () => {
    const report = await triageOne("help");
    const onSave = vi.fn();
    renderWithLocale(
      <EditDialog report={report} initial={{ location: null, peopleCount: null, priority: "low", note: "" }} onSave={onSave} onClose={vi.fn()} />,
    );
    await userEvent.click(screen.getByRole("button", { name: "Save" }));
    expect(onSave).toHaveBeenCalledWith({ location: null, peopleCount: null, priority: "low", note: "" });
  });
});

describe("PlanPanel and AuditLogPanel", () => {
  it("lists suggestions with no dispatch control and shows unmet needs", async () => {
    const reports = await Promise.all([triageOne("Sutahata 5 log chhat pe phase hue hain, paani badh raha hai")]);
    const view = buildQueue(reports);
    const { container } = renderWithLocale(
      <PlanPanel plan={{ ...view.plan, unmet: [{ incidentId: "x", resource: "food", reason: "out of stock" }] }} incidents={view.incidents} />,
    );
    expect(screen.getByText(/Suggestions only/)).toBeInTheDocument();
    expect(screen.getByText(/NDRF flood rescue boat team/)).toBeInTheDocument();
    expect(screen.getByText(/food: out of stock/)).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /dispatch/i })).toBeNull();
    expect(await axeViolations(container)).toEqual([]);
  });
  it("shows empty states and log entries", () => {
    const { rerender } = renderWithLocale(<PlanPanel plan={{ suggestions: [], unmet: [] }} incidents={[]} />);
    expect(screen.getByText("No suggestions yet.")).toBeInTheDocument();
    rerender(
      <LocaleProvider>
        <AuditLogPanel log={[]} />
      </LocaleProvider>,
    );
    expect(screen.getByText("No operator actions yet.")).toBeInTheDocument();
    rerender(
      <LocaleProvider>
        <AuditLogPanel log={[{ id: "1", at: "2026-12-11T20:00:00.000Z", actor: "operator", action: "confirmed", reportId: "r-1", detail: "ok" }]} />
      </LocaleProvider>,
    );
    expect(screen.getByRole("log")).toHaveTextContent("confirmed");
  });
});

describe("act warnings guard", () => {
  it("renders the replay panel without act warnings", async () => {
    await act(async () => {
      renderWithLocale(
        <NightReplayPanel
          replay={{ running: false, done: 24, total: 24, clock: "04:00", speed: 1, setSpeed: vi.fn(), start: vi.fn(), pause: vi.fn(), reset: vi.fn() }}
        />,
      );
    });
    await waitFor(() => expect(screen.getByRole("button", { name: "Resume" })).toBeDisabled());
  });
});
