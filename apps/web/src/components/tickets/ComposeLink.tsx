import { Link } from "react-router-dom";
import { PenLine } from "lucide-react";

/** Starts a new email. Lives in the mail lists, since writing mail belongs next to the mail itself. */
export default function ComposeLink() {
  return (
    <Link to="/compose" className="btn btn-ghost desk-compose">
      <PenLine size={16} aria-hidden /> New email
    </Link>
  );
}
