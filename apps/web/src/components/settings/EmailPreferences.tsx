import { useEffect } from "react";
import { useLocation } from "react-router-dom";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import SettingRow from "./SettingsRow";
import SettingsSection from "./SettingsSection";
import Toggle from "../ui/Toggle";
import { useAuth } from "../../hooks/useAuth";
import { apiFetch } from "../../lib/api";

interface EmailPreference {
  subscribed: boolean;
  /** A spam complaint or bounce: it cannot be switched back on here. */
  locked: boolean;
}

const path = "/api/email-preferences";
const title = "Product updates and feedback emails";

export default function EmailPreferences() {
  const { user } = useAuth();
  const { hash } = useLocation();
  const client = useQueryClient();
  const key = ["email-preferences", user?.id];

  const query = useQuery({ queryKey: key, queryFn: () => apiFetch<EmailPreference>(path), enabled: Boolean(user) });
  const save = useMutation({
    mutationFn: (subscribed: boolean) =>
      apiFetch<EmailPreference>(path, { method: "PUT", body: JSON.stringify({ subscribed }) }),
    onSuccess: (data) => client.setQueryData(key, data),
  });

  // The "Email settings" link in our emails ends in #emails.
  useEffect(() => {
    if (hash === "#emails") document.getElementById("emails")?.scrollIntoView();
  }, [hash]);

  const data = query.data;
  const error = save.error ?? query.error;
  let hint = "Sent to your personal email. Replies and account mail are not affected.";
  if (query.isPending) hint = "Loading…";
  if (data?.locked) hint = "Turned off after a bounce or spam report. Contact support to turn it back on.";
  if (error) hint = error.message;

  return (
    <SettingsSection id="emails" title="Emails from Mailroom">
      <SettingRow title={title} hint={hint} disabled={!data || data.locked}>
        <Toggle
          checked={save.isPending ? save.variables : (data?.subscribed ?? false)}
          onChange={(v) => {
            if (data && !data.locked && !save.isPending) save.mutate(v);
          }}
          label={title}
        />
      </SettingRow>
    </SettingsSection>
  );
}
