import { Mail, ShieldCheck } from "lucide-react";
import type { Company, Uses } from "../../mocks/data";

const appUse: Record<Uses, string> = {
  "support-updates": "support tickets, order and billing updates",
  support: "support tickets only",
  newsletters: "newsletters and promotions",
};

interface Props {
  company: Company;
  emails: { personal: string; app: string };
}

export default function SlotGuide({ company, emails }: Props) {
  if (company.usePersonal) {
    return (
      <div className="slot-guide">
        <div className="slot">
          <ShieldCheck size={16} />
          <p>
            Everything for {company.name} stays on <b>{emails.personal}</b>. Mailroom won't see its messages.
          </p>
        </div>
      </div>
    );
  }
  return (
    <div className="slot-guide">
      <div className="slot">
        <ShieldCheck size={16} />
        <p>
          <b>Personal email</b> ({emails.personal}): account login, passwords and verification codes
        </p>
      </div>
      <div className="slot">
        <Mail size={16} />
        <p>
          <b>Mailroom address</b> ({emails.app}): {appUse[company.uses]}
        </p>
      </div>
    </div>
  );
}