import { useEffect, useState } from "react";

// Returns true only after `loading` has been true for at least `ms`
export function useMinDelay(loading: boolean, ms = 600) {
  const [show, setShow] = useState(loading);

  useEffect(() => {
    if (loading) {
      setShow(true);
      return;
    }
    const t = setTimeout(() => setShow(false), ms);
    return () => clearTimeout(t);
  }, [loading, ms]);

  return show;
}