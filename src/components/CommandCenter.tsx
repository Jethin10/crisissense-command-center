"use client";

import { useCallback, useMemo, useState } from "react";
import { verifiedMapPoints } from "@/lib/client/mapPoints";
import type { OutgoingMessage } from "@/lib/client/api";
import { useHealth } from "@/hooks/useHealth";
import { useNightReplay } from "@/hooks/useNightReplay";
import { useTriageQueue } from "@/hooks/useTriageQueue";
import { useLocale } from "./common/LocaleProvider";
import { IntakePanel } from "./intake/IntakePanel";
import { NightReplayPanel } from "./intake/NightReplayPanel";
import { AppHeader } from "./layout/AppHeader";
import { DisclaimerBanner } from "./layout/DisclaimerBanner";
import { SidePanels } from "./panels/SidePanels";
import { EditDialog } from "./queue/EditDialog";
import { QueueBoard } from "./queue/QueueBoard";

/** Top-level client shell: wires the queue hook to intake, queue, and side panels. */
export function CommandCenter() {
  const { t } = useLocale();
  const health = useHealth();
  const queue = useTriageQueue();
  const [editing, setEditing] = useState<string | null>(null);
  const { submit } = queue;
  const sendNight = useCallback((messages: OutgoingMessage[]) => submit(messages, "simulation"), [submit]);
  const replay = useNightReplay(sendNight);

  const points = useMemo(() => verifiedMapPoints(queue.state.reports, queue.state.reviews), [queue.state.reports, queue.state.reviews]);
  const editingReport = editing ? queue.state.reports.find((report) => report.id === editing) : undefined;
  const verifyCount = queue.view.incidents.filter((incident) => {
    const report = queue.state.reports.find((item) => item.id === incident.primaryReportId);
    return report?.needsVerification && !queue.state.reviews[incident.primaryReportId];
  }).length;

  return (
    <>
      <a href="#queue" className="skip-link">
        {t("skipToQueue")}
      </a>
      <DisclaimerBanner />
      <AppHeader health={health} stats={{ total: queue.state.reports.length, incidents: queue.view.incidents.length, verify: verifyCount }} />
      <main className="layout">
        <div className="column intake-column">
          <IntakePanel status={queue.status} onSubmit={queue.submit} />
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
          />
        </div>
        <div className="column side-column">
          <SidePanels view={queue.view} points={points} log={queue.state.log} />
        </div>
      </main>
      <footer className="app-footer">
        <p>{t("disclaimer")}</p>
      </footer>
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
    </>
  );
}
