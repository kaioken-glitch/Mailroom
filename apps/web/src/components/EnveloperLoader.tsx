import { motion, useReducedMotion } from "framer-motion";
import Avatar from "./ui/Avatar";

type Props = {
  /** Sender name, when the list already knows it. Its logo becomes the seal on the flap. */
  sender?: string | null;
};

// Same tokens as LetterOpen, so the closed envelope here turns into the opening one without a jump.
const ENV_BACK = "var(--envelope-back, #0f766e)";
const ENV_FRONT = "var(--envelope-front, #14b8a6)";
const ENV_FLAP = "var(--envelope-flap, #2dd4bf)";

const LOOP = { duration: 1.8, repeat: Infinity, ease: "easeInOut" } as const;

/** A closed envelope that floats while the conversation loads. The flap lifts now and then, as if about to open. */
export function EnvelopeLoader({ sender }: Props) {
  const reduce = useReducedMotion();
  const loop = (keyframes: number[]) => (reduce ? undefined : keyframes);

  return (
    <div
      role="status"
      aria-label="Loading conversation"
      style={{ display: "grid", placeItems: "start center", paddingTop: 96, perspective: 900 }}
    >
      <div style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 22 }}>
        <motion.div
          animate={{ y: loop([0, -10, 0]) }}
          transition={LOOP}
          style={{ position: "relative", width: 260, height: 170 }}
        >
          {/* back of the envelope */}
          <div style={{ position: "absolute", inset: 0, borderRadius: 12, background: ENV_BACK }} />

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

          {/* flap: lifts a little, then settles */}
          <motion.div
            animate={{ rotateX: loop([0, -22, 0]) }}
            transition={{ ...LOOP, times: [0, 0.5, 1] }}
            style={{
              position: "absolute",
              top: 0,
              left: 0,
              right: 0,
              height: "62%",
              background: ENV_FLAP,
              transformOrigin: "top",
              clipPath: "polygon(0 0, 100% 0, 50% 100%)",
              zIndex: 3,
            }}
          />

          {/* the sender's logo as a seal on the flap tip */}
          {sender && (
            <motion.div
              aria-hidden="true"
              animate={{ y: loop([0, -5, 0]) }}
              transition={{ ...LOOP, times: [0, 0.5, 1] }}
              style={{
                position: "absolute",
                left: "50%",
                top: "62%",
                width: 44,
                height: 44,
                marginLeft: -22,
                marginTop: -22,
                borderRadius: "50%",
                overflow: "hidden",
                background: "#fff",
                boxShadow: "0 3px 10px rgba(0,0,0,.3)",
                zIndex: 4,
                display: "grid",
                placeItems: "center",
              }}
            >
              <Avatar name={sender} size={44} />
            </motion.div>
          )}
        </motion.div>

        {/* soft shadow that shrinks as the envelope floats up */}
        <motion.div
          aria-hidden="true"
          animate={{ scaleX: loop([1, 0.82, 1]), opacity: loop([0.3, 0.16, 0.3]) }}
          transition={LOOP}
          style={{ width: 190, height: 14, borderRadius: "50%", background: "rgba(0,0,0,.45)", filter: "blur(7px)" }}
        />
      </div>
    </div>
  );
}