"use client";

import { Check, Pencil, RotateCcw, X } from "lucide-react";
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
        <button type="button" className="btn btn-ghost btn-small" onClick={onRestore} aria-label={`${t("restore")}: ${subject}`}>
          <RotateCcw aria-hidden="true" size={15} />
          {t("restore")}
        </button>
      </div>
    );
  }
  return (
    <div className="review-actions" role="group" aria-label={subject}>
      <button
        type="button"
        className="btn btn-confirm btn-small"
        onClick={onConfirm}
        aria-keyshortcuts="C"
        disabled={status === "confirmed"}
        aria-label={`${t("confirm")}: ${subject}`}
      >
        <Check aria-hidden="true" size={15} />
        {t("confirm")}
        <kbd aria-hidden="true">C</kbd>
      </button>
      <button type="button" className="btn btn-ghost btn-small" onClick={onEdit} aria-keyshortcuts="E" aria-label={`${t("edit")}: ${subject}`}>
        <Pencil aria-hidden="true" size={14} />
        {t("edit")}
        <kbd aria-hidden="true">E</kbd>
      </button>
      <button type="button" className="btn btn-reject btn-small" onClick={onReject} aria-keyshortcuts="R" aria-label={`${t("reject")}: ${subject}`}>
        <X aria-hidden="true" size={15} />
        {t("reject")}
        <kbd aria-hidden="true">R</kbd>
      </button>
    </div>
  );
}
