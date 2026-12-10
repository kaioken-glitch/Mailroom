import { ImagePlus, Trash2 } from "lucide-react";
import { useId, useRef, useState, type DragEvent } from "react";
import { fileToAvatar, removeCompanyAvatar, setCompanyAvatar, useCompanyAvatar } from "../../lib/companyAvatars";
import Avatar from "../ui/Avatar";

interface Props {
  name: string;
  domain: string;
}

/** Lets the user set their own picture for a company, shown on its support conversations and in the list. */
export default function AvatarUpload({ name, domain }: Props) {
  const inputId = useId();
  const input = useRef<HTMLInputElement>(null);
  const custom = useCompanyAvatar(name, domain);
  const [busy, setBusy] = useState(false);
  const [dragging, setDragging] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const take = async (file: File | undefined) => {
    if (!file) return;
    setError(null);
    setBusy(true);
    try {
      const url = await fileToAvatar(file);
      if (!setCompanyAvatar([name, domain], url)) setError("Couldn't save it: this browser's storage is full.");
    } catch (e) {
      setError(e instanceof Error ? e.message : "Couldn't use that image.");
    } finally {
      setBusy(false);
      if (input.current) input.current.value = "";
    }
  };

  const onDrop = (e: DragEvent) => {
    e.preventDefault();
    setDragging(false);
    void take(e.dataTransfer.files[0]);
  };

  return (
    <div
      className={`avatar-upload ${dragging ? "dragging" : ""}`}
      onDragOver={(e) => {
        e.preventDefault();
        setDragging(true);
      }}
      onDragLeave={() => setDragging(false)}
      onDrop={onDrop}
    >
      <Avatar name={name} domain={domain} size={64} />
      <div className="avatar-upload-text">
        <p className="avatar-upload-title">Profile picture</p>
        <p className="muted">
          {custom ? `Your picture for ${name} is shown on its conversations.` : `Upload your own for ${name}, or drop an image here.`}
        </p>
        {error && (
          <p className="avatar-upload-error" role="alert">
            {error}
          </p>
        )}
      </div>
      <div className="avatar-upload-actions">
        <input
          ref={input}
          id={inputId}
          className="sr-only"
          type="file"
          accept="image/png,image/jpeg,image/webp,image/gif"
          onChange={(e) => void take(e.target.files?.[0])}
        />
        <label htmlFor={inputId} className={`btn btn-ghost avatar-upload-btn ${busy ? "is-busy" : ""}`}>
          <ImagePlus size={15} aria-hidden /> {busy ? "Saving…" : custom ? "Replace" : "Upload"}
        </label>
        {custom && (
          <button type="button" className="btn btn-ghost avatar-upload-btn" onClick={() => removeCompanyAvatar([name, domain])}>
            <Trash2 size={15} aria-hidden /> Remove
          </button>
        )}
      </div>
    </div>
  );
}