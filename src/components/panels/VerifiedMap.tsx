"use client";

import { MapPinned, ShieldCheck } from "lucide-react";
import dynamic from "next/dynamic";
import type { MapPoint } from "@/lib/client/mapPoints";
import { useLocale } from "../common/LocaleProvider";

const LeafletMapCanvas = dynamic(() => import("../map/LeafletMapCanvas"), {
  ssr: false,
  loading: () => <div className="map-canvas map-loading" aria-hidden="true" />,
});

/** Verified-only map with an equivalent data table for screen-reader and keyboard users. */
export function VerifiedMap({ points }: { points: readonly MapPoint[] }) {
  const { t } = useLocale();
  return (
    <div className="map-panel">
      <p className="notice notice-safe">
        <ShieldCheck aria-hidden="true" size={16} />
        {t("mapNote")}
      </p>
      {points.length === 0 ? (
        <div className="empty-state empty-compact">
          <span className="empty-icon" aria-hidden="true">
            <MapPinned size={24} />
          </span>
          <p className="empty">{t("mapEmpty")}</p>
        </div>
      ) : (
        <>
          <LeafletMapCanvas points={points} label={`${t("panelMap")}: ${points.length}`} />
          <table className="data-table">
            <caption className="visually-hidden">{t("panelMap")}</caption>
            <thead>
              <tr>
                <th scope="col">{t("location")}</th>
                <th scope="col">{t("priority")}</th>
                <th scope="col">{t("people")}</th>
              </tr>
            </thead>
            <tbody>
              {points.map((point) => (
                <tr key={point.id}>
                  <td>{point.label}</td>
                  <td>{t(point.priority)}</td>
                  <td>{point.people ?? t("unknown")}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </>
      )}
    </div>
  );
}
