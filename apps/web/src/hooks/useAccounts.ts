import { useCallback, useEffect, useState } from "react";
import { ACCOUNTS_EVENT, loadAccounts, type SavedAccount } from "../lib/accounts";
import { useAuth } from "./useAuth";

/** Accounts saved on this device, the active one first. Stays current when accounts are added, switched or removed. */
export function useAccounts() {
  const { user } = useAuth();
  const [list, setList] = useState<SavedAccount[]>([]);
  const refresh = useCallback(() => void loadAccounts().then(setList), []);
  useEffect(() => {
    refresh();
    window.addEventListener(ACCOUNTS_EVENT, refresh);
    return () => window.removeEventListener(ACCOUNTS_EVENT, refresh);
  }, [refresh]);
  const activeId = user?.id ?? null;
  const accounts = [...list].sort((a, b) => Number(b.id === activeId) - Number(a.id === activeId));
  return { accounts, activeId, others: accounts.filter((a) => a.id !== activeId) };
}
