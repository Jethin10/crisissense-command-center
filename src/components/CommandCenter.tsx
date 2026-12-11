"use client";

import { useCallback, useMemo, useState } from "react";
import type { OutgoingMessage } from "@/lib/client/api";
import { verifiedMapPoints } from "@/lib/client/mapPoints";
import { SAMPLE_MESSAGES } from "@/lib/client/samples";
import type { Channel } from "@/lib/domain/schema";
import { useHealth } from "@/hooks/useHealth";
import { useNightReplay } from "@/hooks/useNightReplay";
import { useTheme } from "@/hooks/useTheme";
import { useTriageQueue } from "@/hooks/useTriageQueue";
import { useLocale } from "./common/LocaleProvider";
import { Toast } from "./common/Toast";
import { IntakePanel } from "./intake/IntakePanel";
import { NightReplayPanel } from "./intake/NightReplayPanel";
import { AppHeader } from "./layout/AppHeader";
import { DisclaimerBanner } from "./layout/DisclaimerBanner";
import { KpiStrip } from "./layout/KpiStrip";
import { SidePanels } from "./panels/SidePanels";
import { EditDialog } from "./queue/EditDialog";
import { QueueBoard } from "./queue/QueueBoard";

/** Top-level client shell: wires the queue hook to intake, overview, queue and side panels. */
export function CommandCenter() {
  const { t } = useLocale();
  const health = useHealth();
  const { theme, toggle } = useTheme();
  const queue = useTriageQueue();
  const [editing, setEditing] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const clearToast = useCallback(() => setToast(null), []);
  const { submit } = queue;

  const submitAndAnnounce = useCallback(
    async (messages: OutgoingMessage[], channel: Channel): Promise<boolean> => {
      const result = await submit(messages, channel);
      if (result) setToast(t("toastTriaged", { count: result.reports, verify: result.verify }));
      return result !== null;
    },
    [submit, t],
  );
  const sendNight = useCallback(async (messages: OutgoingMessage[]) => (await submit(messages, "simulation")) !== null, [submit]);
  const replay = useNightReplay(sendNight);
  const loadSamples = useCallback(
    () =>
      void submitAndAnnounce(
        SAMPLE_MESSAGES.map((sample) => ({ text: sample.text })),
        "bulk",
      ),
    [submitAndAnnounce],
  );

  const points = useMemo(() => verifiedMapPoints(queue.state.reports, queue.state.reviews), [queue.state.reports, queue.state.reviews]);
  const editingReport = editing ? queue.state.reports.find((report) => report.id === editing) : undefined;

  return (
    <div className="app">
      <a href="#queue" className="skip-link">
        {t("skipToQueue")}
      </a>
      <AppHeader health={health} theme={theme} onToggleTheme={toggle} />
      <DisclaimerBanner />
      <main className="layout">
        <KpiStrip view={queue.view} reports={queue.state.reports} reviews={queue.state.reviews} />
        <div className="column intake-column">
          <IntakePanel status={queue.status} onSubmit={submitAndAnnounce} />
          <NightReplayPanel replay={replay} />
        </div>
        <div className="column queue-column">
          <QueueBoard
            view={queue.view}
            reports={queue.state.reports}
            reviews={queue.state.reviews}
            meta={queue.state.lastMeta}
            onClear={queue.clear}
            onConfirm={queue.confirm}
            onEdit={setEditing}
            onReject={queue.reject}
            onRestore={queue.restore}
            onLoadSamples={loadSamples}
            onSimulate={replay.start}
          />
        </div>
        <div className="column side-column">
          <SidePanels view={queue.view} points={points} log={queue.state.log} />
        </div>
      </main>
      <footer className="app-footer">
        <p>{t("disclaimer")}</p>
      </footer>
      <Toast message={toast} onDone={clearToast} />
      {editingReport ? (
        <EditDialog
          report={editingReport}
          initial={queue.state.reviews[editingReport.id]?.edit ?? null}
          onClose={() => setEditing(null)}
          onSave={(edit) => {
            queue.edit(editingReport.id, edit);
            setEditing(null);
          }}
        />
      ) : null}
    </div>
  );
}
