import { Plus, Trash2 } from "lucide-react";
import { render, VARIABLES, type ReplyContext } from "../../lib/replies";
import { defaultTemplates } from "../../lib/replyDefaults";
import type { CustomTemplate } from "../../lib/settings";
import Toggle from "../ui/Toggle";
import SettingRow from "./SettingsRow";

const SAMPLE: ReplyContext = {
  company: "Jumia",
  subject: "Refund #4821",
  userName: "Alex",
  daysWaiting: 4,
  status: "open",
  awaiting: "company",
};

interface Props {
  hidden: string[];
  custom: CustomTemplate[];
  onHidden: (ids: string[]) => void;
  onCustom: (list: CustomTemplate[]) => void;
}

export default function TemplatesEditor({ hidden, custom, onHidden, onCustom }: Props) {
  const show = (id: string, on: boolean) =>
    onHidden(on ? hidden.filter((h) => h !== id) : [...hidden, id]);
  const patch = (id: string, p: Partial<CustomTemplate>) =>
    onCustom(custom.map((c) => (c.id === id ? { ...c, ...p } : c)));
  const add = () => onCustom([...custom, { id: crypto.randomUUID(), label: "", body: "" }]);

  return (
    <>
      {defaultTemplates.map((t) => (
        <SettingRow key={t.id} title={t.label} hint={render(t.body, SAMPLE).split("\n")[0]}>
          <Toggle checked={!hidden.includes(t.id)} onChange={(on) => show(t.id, on)} label={`Show ${t.label}`} />
        </SettingRow>
      ))}

      {custom.map((c) => (
        <div key={c.id} className="setting stack template-edit">
          <input
            className="field"
            value={c.label}
            placeholder="Button label"
            aria-label="Template label"
            onChange={(e) => patch(c.id, { label: e.target.value })}
          />
          <textarea
            className="field"
            value={c.body}
            placeholder="Write the reply. Add variables like the ones below."
            aria-label="Template text"
            onChange={(e) => patch(c.id, { body: e.target.value })}
          />
          <div className="chips">
            {VARIABLES.map((v) => (
              <button key={v.key} className="chip" title={v.hint} onClick={() => patch(c.id, { body: `${c.body}{{${v.key}}}` })}>
                {`{{${v.key}}}`}
              </button>
            ))}
          </div>
          {c.body && <p className="muted preview">Preview: {render(c.body, SAMPLE)}</p>}
          <button className="btn btn-ghost" onClick={() => onCustom(custom.filter((x) => x.id !== c.id))}>
            <Trash2 size={16} /> Delete
          </button>
        </div>
      ))}

      <SettingRow title="Your own templates" hint="Unknown variables become blanks you fill in before sending">
        <button className="btn btn-ghost" onClick={add}>
          <Plus size={16} /> Add template
        </button>
      </SettingRow>
    </>
  );
}