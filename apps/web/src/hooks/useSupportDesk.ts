import { isSupportHandle } from "../lib/supportDesk";
import { useProfile } from "./useProfile";

/** True when the signed-in person's Mailroom handle belongs to the support team. */
export function useSupportDesk() {
  const { username, loading } = useProfile();
  return { isSupport: isSupportHandle(username), loading };
}
