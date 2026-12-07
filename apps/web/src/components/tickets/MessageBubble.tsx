import { useState } from "react";
import type { Msg } from "../../mocks/data";
import { EyeOff, Forward, Image } from "lucide-react";
import Avatar from "../ui/Avatar";
import { loadSettings, saveSettings } from "../../lib/settings";

/** One message in a thread, laid out like an email: sender header on top, full-width body below. */
export default function MessageBubble({ m, company }: { m: Msg; company: string }) {
  // Settings > Privacy decides the starting point: blocked until you ask, or loaded for every message.
  const [imagesLoaded, setImagesLoaded] = useState(() => !loadSettings().blockRemoteImages);
  const [always, setAlways] = useState(() => !loadSettings().blockRemoteImages);
  const alwaysLoad = () => {
    saveSettings({ ...loadSettings(), blockRemoteImages: false });
    setAlways(true);
    setImagesLoaded(true);
  };
  if (m.forwarded) {
    return (
      <div className="forwarded">
        <span>
          <Forward size={14} aria-hidden />
          <span>Forwarded to your personal inbox</span>
          <strong>{m.text}</strong>
          <time>{m.at}</time>
        </span>
      </div>
    );
  }
  const isYou = m.from === "you";
  const remoteImageCount = m.html?.match(/data-remote-src=/g)?.length ?? 0;
  const emailHtml = m.html ?? "";
  const htmlToRender = imagesLoaded ? emailHtml.replace(/\sdata-remote-src=/g, " src=") : emailHtml;
  const sender = isYou ? "You" : company;
  return (
    <article className={`mail-msg ${isYou ? "is-you" : ""}`}>
      <header className="mail-msg-head">
        <Avatar name={sender} size={40} />
        <div className="mail-msg-from">
          <strong>{sender}</strong>
          <span className="muted">{isYou ? `to ${company}` : "to me"}</span>
        </div>
        {m.unverified && <span className="badge unverified">Sender not verified</span>}
        <time className="mail-msg-time">{m.at}</time>
      </header>
      <div className="mail-msg-body">
        {m.html ? (
          <div className="email-body">
            {remoteImageCount > 0 && !always && (
              <div className="email-images-note" role="note">
                <span>
                  <EyeOff size={16} aria-hidden />
                  {imagesLoaded
                    ? "Remote images are loaded directly. The sender may see your IP address and know this email was opened."
                    : `${remoteImageCount} remote ${remoteImageCount === 1 ? "image" : "images"} blocked for privacy.`}
                </span>
                <span className="email-images-actions">
                  <button type="button" className="email-images-button" onClick={() => setImagesLoaded((loaded) => !loaded)}>
                    <Image size={15} aria-hidden />
                    {imagesLoaded ? "Hide images" : "Load images"}
                  </button>
                  <button
                    type="button"
                    className="email-images-button"
                    onClick={alwaysLoad}
                    title="Loads images in every message. You can change this in Settings > Privacy."
                  >
                    Always load
                  </button>
                </span>
              </div>
            )}
            <div dangerouslySetInnerHTML={{ __html: htmlToRender }} />
          </div>
        ) : (
          <>
            {m.from === "company" && <small className="email-plain-note">Only plain-text content is available for this message.</small>}
            <p className="mail-msg-text">{m.text}</p>
          </>
        )}
      </div>
    </article>
  );
}
