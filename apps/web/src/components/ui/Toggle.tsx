import { Switch } from "@/components/arc/switch/switch";

interface Props {
  checked: boolean;
  onChange: (value: boolean) => void;
  label: string;
}

/** Same props as before; now Arc's Switch (thumb stretches on press, full keyboard support). */
export default function Toggle({ checked, onChange, label }: Props) {
  return <Switch aria-label={label} checked={checked} onCheckedChange={onChange} />;
}
