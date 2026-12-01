import Logo from "../../assets/logo.svg";

/** The logo is drawn as a mask so it follows --primary in every theme. */
export default function Brand() {
  const url = `url(${Logo})`;
  return (
    <span
      className="brand-logo"
      role="img"
      aria-label="Mailroom"
      style={{ WebkitMaskImage: url, maskImage: url }}
    />
  );
}
