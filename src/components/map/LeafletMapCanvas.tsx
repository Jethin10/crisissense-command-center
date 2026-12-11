"use client";

import { useEffect, useRef } from "react";
import L from "leaflet";
import "leaflet/dist/leaflet.css";
import type { MapPoint } from "@/lib/client/mapPoints";

const COLORS: Readonly<Record<MapPoint["priority"], string>> = { critical: "#b3261e", high: "#b35c00", medium: "#7a6400", low: "#3b6e3b" };
const HALDIA: L.LatLngExpression = [22.03, 88.06];

/** Imperative Leaflet map, loaded on demand. Labels are set as text (bindTooltip with a DOM node), never HTML strings. */
export default function LeafletMapCanvas({ points, label }: { points: readonly MapPoint[]; label: string }) {
  const container = useRef<HTMLDivElement>(null);
  const map = useRef<L.Map | null>(null);
  const layer = useRef<L.LayerGroup | null>(null);

  useEffect(() => {
    if (!container.current || map.current) return;
    map.current = L.map(container.current, { center: HALDIA, zoom: 9, scrollWheelZoom: false });
    L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
      maxZoom: 18,
      attribution: "&copy; OpenStreetMap contributors",
    }).addTo(map.current);
    layer.current = L.layerGroup().addTo(map.current);
    return () => {
      map.current?.remove();
      map.current = null;
    };
  }, []);

  useEffect(() => {
    const group = layer.current;
    if (!group) return;
    group.clearLayers();
    for (const point of points) {
      const tooltip = document.createElement("span");
      tooltip.textContent = `${point.label} · ${point.priority}${point.people ? ` · ${point.people} people` : ""}`;
      L.circleMarker([point.lat, point.lng], { radius: 9, color: COLORS[point.priority], weight: 3, fillOpacity: 0.6 }).bindTooltip(tooltip).addTo(group);
    }
  }, [points]);

  return <div ref={container} className="map-canvas" role="img" aria-label={label} />;
}
