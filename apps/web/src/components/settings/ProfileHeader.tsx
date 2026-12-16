import { useRef, useState } from "react";
import { Camera, Check, Copy, Pencil } from "lucide-react";
import { AccountFace, photoKey } from "../account/AccountList";
import { fileToAvatar, removeCompanyAvatar, setCompanyAvatar, useCompanyAvatar } from "../../lib/companyAvatars";
import { copyText } from "../../lib/clipboard";

interface Props { id: string; name: string; email: string; address: string | null; onEdit: () => void }

export default function ProfileHeader({ id, name, email, address, onEdit }: Props) {
  const input = useRef<HTMLInputElement>(null);
  const photo = useCompanyAvatar(photoKey(id));
  const [note, setNote] = useState("");
  const [copied, setCopied] = useState(false);

  const take = async (file?: File) => {
    if (!file) return;
    setNote("");
    try {
      if (!setCompanyAvatar([photoKey(id)], await fileToAvatar(file))) setNote("Couldn't save it: this device's storage is full.");
    } catch (e) {
      setNote(e instanceof Error ? e.message : "Couldn't use that image.");
    }
    if (input.current) input.current.value = "";
  };

  return (
    <header className="prof">
      <div className="prof-banner" />
      <div className="prof-bar">
        <button type="button" className="prof-photo" onClick={() => input.current?.click()} onDragOver={(e) => e.preventDefault()}
          onDrop={(e) => { e.preventDefault(); void take(e.dataTransfer.files[0]); }} aria-label="Upload profile photo">
          <AccountFace id={id} name={name} size={96} />
          <span className="prof-cam" aria-hidden><Camera size={15} /></span>
        </button>
        <input ref={input} type="file" hidden accept="image/png,image/jpeg,image/webp,image/gif" onChange={(e) => void take(e.target.files?.[0])} />
        <div className="prof-actions">
          {photo && <button type="button" className="btn btn-ghost" onClick={() => removeCompanyAvatar([photoKey(id)])}>Remove photo</button>}
          {address && (
            <button type="button" className="btn btn-ghost" onClick={async () => setCopied(await copyText(address))}>
              {copied ? <Check size={15} /> : <Copy size={15} />} {copied ? "Copied" : "Copy address"}
            </button>
          )}
          <button type="button" className="btn" onClick={onEdit}><Pencil size={15} /> Edit profile</button>
        </div>
      </div>
      <h1>{name}</h1>
      <p className="muted">{address ?? email}</p>
      {note && <p className="composer-error" role="alert">{note}</p>}
    </header>
  );
}
