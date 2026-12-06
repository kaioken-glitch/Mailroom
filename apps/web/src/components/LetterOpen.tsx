import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { useEffect, useState, type ReactNode } from "react";
import { domainFor, logoUrl } from "../lib/logo";

type Props = {
  children: ReactNode;
  /** false = skip the intro (e.g. already-read tickets) */
  enabled?: boolean;
  /** Sender name. Its logo is shown on the paper; its first letter is the fallback. */
  sender?: string;
  /** Sender domain. Looked up from the name when omitted, the same way Avatar does it. */
  domain?: string | null;
};

// Swap these for your theme tokens so every theme gets its own envelope.
const ENV_BACK = "var(--envelope-back, #0f766e)";
const ENV_FRONT = "var(--envelope-front, #14b8a6)";
const ENV_FLAP = "var(--envelope-flap, #2dd4bf)";
const PAPER = "var(--envelope-paper, #ffffff)";

const REVEAL_MS = 700;
const END_MS = 1100;

const MARK_SIZE = 64;

/** The sender's logo on the paper. The first letter shows until the logo loads, and stays if it never does. */
function PaperMark({ sender, domain }: { sender?: string; domain?: string | null }) {
  const src = logoUrl(domain ?? (sender ? domainFor(sender) : null));
  const [state, setState] = useState<"loading" | "ok" | "failed">("loading");

  return (
    <>
      <span style={{ opacity: state === "ok" ? 0 : 1, transition: "opacity .2s" }}>
        {sender?.slice(0, 1).toUpperCase()}
      </span>
      {src && state !== "failed" && (
        <img
          src={src}
          alt=""
          decoding="async"
          referrerPolicy="no-referrer"
          onLoad={(e) => setState(e.currentTarget.naturalWidth > 16 ? "ok" : "failed")}
          onError={() => setState("failed")}
          style={{
            position: "absolute",
            inset: 0,
            margin: "auto",
            width: MARK_SIZE,
            height: MARK_SIZE,
            objectFit: "contain",
            borderRadius: 14,
            opacity: state === "ok" ? 1 : 0,
            transition: "opacity .2s",
          }}
        />
      )}
    </>
  );
}

export function LetterOpen({ children, enabled = true, sender, domain }: Props) {
  const reduce = useReducedMotion();
  const shouldPlay = enabled && !reduce;
  const [revealed, setRevealed] = useState(!shouldPlay);
  const [playing, setPlaying] = useState(shouldPlay);

  useEffect(() => {
    if (!shouldPlay) {
      setRevealed(true);
      setPlaying(false);
      return;
    }
    const a = setTimeout(() => setRevealed(true), REVEAL_MS);
    const b = setTimeout(() => setPlaying(false), END_MS);
    return () => {
      clearTimeout(a);
      clearTimeout(b);
    };
  }, [shouldPlay]);

  const skip = () => {
    setRevealed(true);
    setPlaying(false);
  };

  return (
    <div style={{ position: "relative" }} onClick={playing ? skip : undefined}>
      {/* the real content */}
      <motion.div
        initial={false}
        animate={
          revealed
            ? { opacity: 1, y: 0, scale: 1 }
            : { opacity: 0, y: 28, scale: 0.97 }
        }
        transition={{ duration: 0.35, ease: [0.22, 1, 0.36, 1] }}
      >
        {children}
      </motion.div>

      {/* the envelope intro (decorative) */}
      <AnimatePresence>
        {playing && (
          <motion.div
            key="envelope"
            aria-hidden="true"
            initial={{ opacity: 0, scale: 0.92 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, y: 28, transition: { duration: 0.3 } }}
            transition={{ duration: 0.2 }}
            style={{
              position: "absolute",
              inset: 0,
              display: "grid",
              placeItems: "start center",
              paddingTop: 96,
              perspective: 900,
              pointerEvents: "none",
              zIndex: 5,
            }}
          >
            <div style={{ position: "relative", width: 260, height: 170 }}>
              {/* back of the envelope */}
              <div
                style={{
                  position: "absolute",
                  inset: 0,
                  borderRadius: 12,
                  background: ENV_BACK,
                }}
              />

              {/* letter slides up */}
              <motion.div
                initial={{ y: 0 }}
                animate={{ y: -72 }}
                transition={{ delay: 0.45, duration: 0.35, ease: "easeOut" }}
                style={{
                  position: "absolute",
                  left: 18,
                  right: 18,
                  top: 14,
                  bottom: 14,
                  borderRadius: 8,
                  background: PAPER,
                  boxShadow: "0 6px 18px rgba(0,0,0,.25)",
                  display: "grid",
                  placeItems: "center",
                  fontSize: 32,
                  fontWeight: 700,
                  color: "#0f172a",
                  zIndex: 1,
                }}
              >
                <PaperMark sender={sender} domain={domain} />
              </motion.div>

              {/* front pocket */}
              <div
                style={{
                  position: "absolute",
                  inset: 0,
                  borderRadius: 12,
                  background: ENV_FRONT,
                  clipPath: "polygon(0 100%, 0 32%, 50% 66%, 100% 32%, 100% 100%)",
                  zIndex: 2,
                }}
              />

              {/* flap flips open, then drops behind the letter */}
              <motion.div
                initial={{ rotateX: 0, zIndex: 3 }}
                animate={{ rotateX: -180, zIndex: [3, 3, 0] }}
                transition={{
                  delay: 0.15,
                  duration: 0.4,
                  ease: "easeInOut",
                  zIndex: { delay: 0.15, duration: 0.4, times: [0, 0.5, 0.51] },
                }}
                style={{
                  position: "absolute",
                  top: 0,
                  left: 0,
                  right: 0,
                  height: "62%",
                  background: ENV_FLAP,
                  transformOrigin: "top",
                  clipPath: "polygon(0 0, 100% 0, 50% 100%)",
                }}
              />
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}