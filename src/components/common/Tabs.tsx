"use client";

import type { LucideIcon } from "lucide-react";
import { useId, useRef, type KeyboardEvent, type ReactNode } from "react";

export interface TabItem<K extends string> {
  key: K;
  label: string;
  badge?: number;
  icon?: LucideIcon;
}

interface TabsProps<K extends string> {
  label: string;
  variant?: "pills" | "underline";
  items: readonly TabItem<K>[];
  active: K;
  onChange: (key: K) => void;
  children: ReactNode;
}

/** WAI-ARIA tabs: roving tabindex, arrow/Home/End keys, labelled tabpanel. */
export function Tabs<K extends string>({ label, variant = "underline", items, active, onChange, children }: TabsProps<K>) {
  const id = useId();
  const refs = useRef<Array<HTMLButtonElement | null>>([]);

  const onKeyDown = (event: KeyboardEvent<HTMLButtonElement>, index: number): void => {
    const last = items.length - 1;
    const target = { ArrowRight: index === last ? 0 : index + 1, ArrowLeft: index === 0 ? last : index - 1, Home: 0, End: last }[event.key];
    if (target === undefined) return;
    event.preventDefault();
    const item = items[target];
    if (item) {
      onChange(item.key);
      refs.current[target]?.focus();
    }
  };

  return (
    <div className="tabs">
      <div role="tablist" aria-label={label} className={`tablist tablist-${variant}`}>
        {items.map((item, index) => (
          <button
            key={item.key}
            ref={(node) => {
              refs.current[index] = node;
            }}
            id={`${id}-tab-${item.key}`}
            type="button"
            role="tab"
            aria-selected={item.key === active}
            aria-controls={`${id}-panel`}
            tabIndex={item.key === active ? 0 : -1}
            className="tab"
            onClick={() => onChange(item.key)}
            onKeyDown={(event) => onKeyDown(event, index)}
          >
            {item.icon ? <item.icon aria-hidden="true" size={15} /> : null}
            {item.label}
            {item.badge !== undefined && item.badge > 0 ? <span className="tab-badge">{item.badge}</span> : null}
          </button>
        ))}
      </div>
      <div role="tabpanel" id={`${id}-panel`} aria-labelledby={`${id}-tab-${active}`} className="tabpanel" tabIndex={0}>
        {children}
      </div>
    </div>
  );
}
