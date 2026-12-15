import type { ReactNode } from "react";
import SegmentedControl from "@/components/arc/segmented-control/segmented-control";
import { Badge } from "@/components/arc/badge/badge";

interface Props<T extends string> {
  options: { value: T; label: string; count?: number }[];
  value: T;
  onChange: (value: T) => void;
  label?: string;
  fullWidth?: boolean;
}

/** A few mutually exclusive views of one list. Counts show only when something is waiting (Hick's law). */
export default function FilterTabs<T extends string>({ options, value, onChange, label = "Filter", fullWidth }: Props<T>) {
  const accessory = (count?: number): ReactNode =>
    count !== undefined && count > 0 ? <Badge size="sm" tone="warning">{count}</Badge> : undefined;

  return (
    <SegmentedControl
      label={label}
      fullWidth={fullWidth}
      value={value}
      onValueChange={(v) => onChange(v as T)}
      options={options.map((o) => ({ value: o.value, label: o.label, accessory: accessory(o.count) }))}
    />
  );
}
