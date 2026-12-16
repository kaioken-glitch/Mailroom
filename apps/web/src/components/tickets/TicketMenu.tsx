import type { ReactNode } from "react";
import { useNavigate } from "react-router-dom";
import { Copy, ExternalLink } from "lucide-react";
import { ContextMenu } from "@/components/arc/context-menu/context-menu";
import { copyText } from "../../lib/clipboard";

/** Right click, long press or the menu key on an inbox row. A plain click still just follows the link. */
export default function TicketMenu({ id, subject, children }: { id: string; subject: string; children: ReactNode }) {
  const navigate = useNavigate();
  const path = `/ticket/${id}`;
  const link = import.meta.env.VITE_TARGET === "desktop" ? `${window.location.origin}/#${path}` : `${window.location.origin}${path}`;
  return (
    <ContextMenu
      openOnClick={false}
      label={`Actions for ${subject}`}
      items={[
        { id: "open", label: "Open", icon: <ExternalLink size={15} />, onSelect: () => navigate(path) },
        { id: "copy", label: "Copy link", icon: <Copy size={15} />, onSelect: () => void copyText(link) },
      ]}
    >
      {children}
    </ContextMenu>
  );
}
