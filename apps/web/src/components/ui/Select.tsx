import { MorphSelect } from "@/components/arc/morph-select/morph-select";

interface Props<T extends string | number> {
  value: T;
  options: { value: T; label: string }[];
  onChange: (value: T) => void;
  label: string;
  /** Which edge of the trigger stays put while the list opens. Rows in Settings keep the right edge; form fields keep the left. */
  align?: "start" | "end";
}

/** A select whose trigger grows into its list. Same props as a native select, so callers keep their string or number values. */
export default function Select<T extends string | number>({ value, options, onChange, label, align = "end" }: Props<T>) {
  return (
    <MorphSelect
      label={label}
      hideLabel
      align={align}
      searchable={false}
      items={options.map((o) => ({ value: String(o.value), label: o.label }))}
      value={String(value)}
      onValueChange={(next) => {
        const hit = options.find((o) => String(o.value) === next);
        if (hit) onChange(hit.value);
      }}
    />
  );
}
