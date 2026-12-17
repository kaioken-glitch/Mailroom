import { dismissError, undoDelete, useDeletion } from "../../lib/deletion";
import styles from "./ticket.module.css";

export default function UndoToast() {
  const { undo, error } = useDeletion();
  return (
    <div className={styles.toastRegion} role="status">
      {(error || undo) && (
        <div className={styles.toast}>
          <span>{error ?? `Deleted “${undo!.subject}”`}</span>
          <button type="button" onClick={() => (error ? dismissError() : undoDelete(undo!.id))}>{error ? "Dismiss" : "Undo"}</button>
        </div>
      )}
    </div>
  );
}
