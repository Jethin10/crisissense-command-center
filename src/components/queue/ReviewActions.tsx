"use client";

import type { ReviewStatus } from "@/lib/domain/types";
import { useLocale } from "../common/LocaleProvider";

interface ReviewActionsProps {
  status: ReviewStatus;
  subject: string;
  onConfirm: () => void;
  onEdit: () => void;
  onReject: () => void;
  onRestore: () => void;
}

/** Confirm / Edit / Reject. Keyboard shortcuts C, E, R work while focus is inside the card. */
export function ReviewActions({ status, subject, onConfirm, onEdit, onReject, onRestore }: ReviewActionsProps) {
  const { t } = useLocale();
  if (status === "rejected") {
    return (
      <div className="review-actions">
        <button type="button" className="btn btn-ghost" onClick={onRestore} aria-label={`${t("restore")}: ${subject}`}>
          {t("restore")}
        </button>
      </div>
    );
  }
  return (
    <div className="review-actions" role="group" aria-label={subject}>
      <button
        type="button"
        className="btn btn-confirm"
        onClick={onConfirm}
        aria-keyshortcuts="C"
        disabled={status === "confirmed"}
        aria-label={`${t("confirm")}: ${subject}`}
      >
        {t("confirm")}
      </button>
      <button type="button" className="btn btn-secondary" onClick={onEdit} aria-keyshortcuts="E" aria-label={`${t("edit")}: ${subject}`}>
        {t("edit")}
      </button>
      <button type="button" className="btn btn-reject" onClick={onReject} aria-keyshortcuts="R" aria-label={`${t("reject")}: ${subject}`}>
        {t("reject")}
      </button>
    </div>
  );
}
