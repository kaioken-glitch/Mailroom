import { useState } from "react";
import type { Msg } from "../../mocks/data";
import { EyeOff, Forward, Image } from "lucide-react";
import Avatar from "../ui/Avatar";
import { loadSettings, saveSettings } from "../../lib/settings";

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
  return (
    <article className={`message-row ${isYou ? "is-you" : ""}`}>
      {!isYou && <Avatar name={company} size={32} />}
      <div className="message-content">
        <div className="message-meta">
          <strong>{isYou ? "You" : company}</strong>
          {m.unverified && <span className="badge unverified">Sender not verified</span>}
          <time>{m.at}</time>
        </div>
        <div className={`bubble ${isYou ? "you" : ""}`}>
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
              <p>{m.text}</p>
            </>
          )}
        </div>
      </div>
      {isYou && <Avatar name="You" size={32} />}
    </article>
  );
}