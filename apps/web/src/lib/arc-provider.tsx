import { Link } from "react-router-dom";
import type { ComponentProps } from "react";

/** Router link used by the design-system components, so they stay free of any one router. */
export function ArcLink({ href, ...props }: Omit<ComponentProps<typeof Link>, "to"> & { href: string }) {
  return <Link to={href} {...props} />;
}
