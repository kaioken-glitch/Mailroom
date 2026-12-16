import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { Check, Copy, LogOut, UserPlus } from "lucide-react";
import { ActionSwap } from "@/components/arc/action-swap/action-swap";
import { HoldToConfirm } from "@/components/arc/hold-to-confirm/hold-to-confirm";
import { copyText } from "../lib/clipboard";
import SettingRow from "../components/settings/SettingsRow";
import SettingsSection from "../components/settings/SettingsSection";
import AccountList from "../components/account/AccountList";
import ProfileHeader from "../components/settings/ProfileHeader";
import Select from "../components/ui/Select";
import Toggle from "../components/ui/Toggle";
import { useAdmin } from "../hooks/useAdmin";
import { useAuth } from "../hooks/useAuth";
import { supabase } from "../lib/supabase";
import { useProfile } from "../hooks/useProfile";
import { useAccounts } from "../hooks/useAccounts";
import { forgetAccount, leaveForAddAccount, switchAccount } from "../lib/accounts";
import { appAddress, displayName } from "../lib/user";
import TemplatesEditor from "../components/settings/TemplatesEditor"
import ThemePicker from "../components/settings/ThemePicker";
import EmailPreferences from "../components/settings/EmailPreferences";
import {
  applyAppearance,
  defaults,
  loadSettings,
  presets,
  saveSettings,
  SETTINGS_EVENT,
  type BoolKey,
  type Settings,
} from "../lib/settings";

function choice<T extends string | number>(
  value: T,
  onChange: (v: T) => void,
  title: string,
  hint: string | undefined,
  options: { value: T; label: string }[],
  disabled?: boolean,
) {
  return (
    <SettingRow title={title} hint={hint} disabled={disabled}>
      <Select value={value} options={options} onChange={onChange} label={title} />
    </SettingRow>
  );
}

const sectionGroups: { label: string; items: [string, string][] }[] = [
  { label: "My account", items: [["address", "Your address"], ["accounts", "Accounts"], ["security", "Security safety net"], ["privacy", "Privacy"], ["data", "Data & account"]] },
  { label: "Mail", items: [["notifications", "Notifications"], ["emails", "Emails from Mailroom"], ["tickets", "Tickets"], ["promotions", "Newsletters & Promotions"]] },
  { label: "Writing", items: [["replies", "Replies"], ["templates", "Reply templates"]] },
  { label: "Preferences", items: [["appearance", "Appearance"]] },
];

export default function SettingsPage() {
  const { user } = useAuth();
  const { username } = useProfile();
  const { isAdmin } = useAdmin();
  const address = appAddress(username);
  const nav = useNavigate();
  const { accounts, activeId } = useAccounts();
  const [accountError, setAccountError] = useState("");
  const addAccount = async () => {
    if (!user) return;
    nav("/login", { state: { addAccount: true, returnTo: user.id } });
    await leaveForAddAccount();
  };
  const switchTo = (id: string) => {
    setAccountError("");
    switchAccount(id).then(() => nav("/")).catch((e: Error) => setAccountError(e.message));
  };
  const [s, setS] = useState<Settings>(loadSettings);

  // The account menu can change the theme from any page; pick that up so the next edit here does not undo it.
  useEffect(() => {
    const sync = () => setS(loadSettings());
    window.addEventListener(SETTINGS_EVENT, sync);
    return () => window.removeEventListener(SETTINGS_EVENT, sync);
  }, []);

  const update = (patch: Partial<Settings>) => {
    const next = { ...s, ...patch };
    setS(next);
    saveSettings(next);
    applyAppearance(next);
  };
  const set = <K extends keyof Settings>(key: K, value: Settings[K]) =>
    update({ [key]: value } as Partial<Settings>);

  const flag = (key: BoolKey, title: string, hint?: string, disabled?: boolean) => (
    <SettingRow title={title} hint={hint} disabled={disabled}>
      <Toggle checked={s[key]} onChange={(v) => set(key, v)} label={title} />
    </SettingRow>
  );

  const copy = async () => {
    if (!address || !(await copyText(address))) throw new Error("copy failed");
  };

  const togglePush = (on: boolean) => {
    set("pushEnabled", on);
    if (on && "Notification" in window) void Notification.requestPermission();
  };

  const isPreset = (p: Partial<Settings>) =>
    Object.entries(p).every(([k, v]) => s[k as keyof Settings] === v);

  return (
    <div className="page">
      {user && (
        <ProfileHeader
          id={user.id}
          name={s.name.trim() || displayName(user)}
          email={user.email ?? ""}
          address={address}
          onEdit={() => document.querySelector<HTMLInputElement>('input[aria-label="Your name"]')?.focus()}
        />
      )}

      <div className="settings-layout">
        <nav className="settings-nav" aria-label="Settings sections">
          {sectionGroups.map((g) => (
            <div key={g.label} className="settings-nav-group">
              <span className="settings-nav-label">{g.label}</span>
              {g.items.map(([id, label]) => (
                <a
                  key={id}
                  href={`#${id}`}
                  onClick={(e) => {
                    e.preventDefault();
                    document.getElementById(id)?.scrollIntoView({ block: "start" });
                  }}
                >
                  {label}
                </a>
              ))}
            </div>
          ))}
        </nav>

        <div className="settings-main">
          <SettingsSection id="address" title="Your address" blurb="Give this address to companies for support and updates.">
            <SettingRow title="Mailroom address" hint="Share this with companies">
              <input className="field" readOnly value={address ?? "Not set up yet"} aria-label="Mailroom address" />
              <ActionSwap
                disabled={!address}
                onAction={copy}
                states={[
                  { id: "copy", label: "Copy", icon: <Copy size={16} strokeWidth={1.75} />, tone: "accent" },
                  { id: "copied", label: "Copied", icon: <Check size={16} strokeWidth={2} />, tone: "success", holdFor: 1500 },
                ]}
              />
            </SettingRow>
            <SettingRow title="Personal email" hint="Used for sign-in and forwarded security mail">
              <span className="muted">{user?.email}</span>
            </SettingRow>
            <SettingRow title="Your name" hint="Shown on replies and in greetings">
              <input className="field" value={s.name} onChange={(e) => set("name", e.target.value)} aria-label="Your name" />
            </SettingRow>
          </SettingsSection>

          <SettingsSection id="accounts" title="Accounts" blurb="Use more than one Mailroom account on this device and switch without signing out.">
            <AccountList accounts={accounts} activeId={activeId} onSwitch={(id) => id !== activeId && switchTo(id)} onRemove={(id) => void forgetAccount(id)} />
            <SettingRow title="Add another account" hint="Sign in to a different Mailroom account. This one stays signed in.">
              <button className="btn btn-ghost" onClick={() => void addAccount()}>
                <UserPlus size={16} aria-hidden /> Add account
              </button>
            </SettingRow>
            {accountError && <p className="composer-error" role="alert" style={{ padding: "0 1.25rem 1rem" }}>{accountError}</p>}
          </SettingsSection>

          <SettingsSection
            id="notifications"
            title="Notifications"
            intro={
              <div className="presets">
                {(Object.keys(presets) as (keyof typeof presets)[]).map((k) => (
                  <button
                    key={k}
                    className={`preset ${isPreset(presets[k]) ? "active" : ""}`}
                    onClick={() => update(presets[k])}
                  >
                    <strong>{k[0].toUpperCase() + k.slice(1)}</strong>
                    <span>
                      {k === "calm" && "Support replies and a daily digest"}
                      {k === "balanced" && "Tickets and updates, no promos"}
                      {k === "everything" && "Every message as it arrives"}
                    </span>
                  </button>
                ))}
              </div>
            }
          >
            <SettingRow title="Push notifications" hint="Your browser will ask for permission">
              <Toggle checked={s.pushEnabled} onChange={togglePush} label="Push notifications" />
            </SettingRow>
            {flag("notifySupportReplies", "Replies to my tickets", undefined, !s.pushEnabled)}
            {flag("notifyUpdates", "Updates and tracking", undefined, !s.pushEnabled)}
            {flag("notifyStatusChanges", "Ticket status changes", undefined, !s.pushEnabled)}
            {flag("notifyPromotions", "Newsletters & Promotions", undefined, !s.pushEnabled)}
            {choice(s.digest, (v) => set("digest", v), "Email digest", "A summary sent to your personal email", [
              { value: "off", label: "Off" },
              { value: "daily", label: "Daily" },
              { value: "weekly", label: "Weekly" },
            ])}
            <SettingRow title="Digest time" disabled={s.digest === "off"}>
              <input type="time" className="field" value={s.digestTime} onChange={(e) => set("digestTime", e.target.value)} aria-label="Digest time" />
            </SettingRow>
            <SettingRow title="Quiet hours" hint="No push notifications in this window">
              <input type="time" className="field" value={s.quietFrom} disabled={!s.quietHours} onChange={(e) => set("quietFrom", e.target.value)} aria-label="Quiet hours start" />
              <input type="time" className="field" value={s.quietTo} disabled={!s.quietHours} onChange={(e) => set("quietTo", e.target.value)} aria-label="Quiet hours end" />
              <Toggle checked={s.quietHours} onChange={(v) => set("quietHours", v)} label="Quiet hours" />
            </SettingRow>
            {flag("hideContentInNotifications", "Hide message content", "Notifications show only the company name")}
          </SettingsSection>

          <EmailPreferences />

          <SettingsSection id="tickets" title="Tickets">
            {choice(s.nudgeAfterDays, (v) => set("nudgeAfterDays", v), "Remind me when a company is quiet", "Get a nudge if there's no reply", [
              { value: 0, label: "Never" },
              { value: 3, label: "After 3 days" },
              { value: 7, label: "After 7 days" },
              { value: 14, label: "After 14 days" },
            ])}
            {choice(s.autoResolveAfterDays, (v) => set("autoResolveAfterDays", v), "Auto-resolve inactive tickets", "Move quiet tickets to Resolved", [
              { value: 0, label: "Never" },
              { value: 14, label: "After 14 days" },
              { value: 30, label: "After 30 days" },
              { value: 60, label: "After 60 days" },
            ])}
            {flag("showAwaitingBadges", "Show who needs to reply", "Awaiting your reply / Awaiting company reply")}
            {flag("groupUpdatesByCompany", "Group updates by company")}
          </SettingsSection>

          <SettingsSection id="promotions" title="Newsletters & Promotions" blurb="Detected automatically from the message headers.">
            {choice(s.promoHandling, (v) => set("promoHandling", v), "Handle automatically", "Deleted items stay in Trash for 30 days", [
              { value: "keep", label: "Keep them" },
              { value: "delete7", label: "Delete after 7 days" },
              { value: "delete30", label: "Delete after 30 days" },
            ])}
            {flag("logImportantFacts", "Log important details first", "Keeps order numbers and amounts searchable after deletion")}
          </SettingsSection>

          <SettingsSection id="security" title="Security safety net" blurb="Resets and codes belong on your personal email. This catches the ones that land here by mistake.">
            {flag("forwardSecurityMail", "Forward resets and verification codes", "Sent straight to your personal email, never stored here")}
            {flag("notifyOnForward", "Tell me when something is forwarded", undefined, !s.forwardSecurityMail)}
          </SettingsSection>

          <SettingsSection id="replies" title="Replies">
            {choice(s.undoSendSeconds, (v) => set("undoSendSeconds", v), "Undo send", "Time to cancel a reply", [
              { value: 0, label: "Off" },
              { value: 5, label: "5 seconds" },
              { value: 10, label: "10 seconds" },
              { value: 30, label: "30 seconds" },
            ])}
            <SettingRow title="Signature" stack>
              <textarea className="field" value={s.signature} placeholder="Added to the end of every reply" onChange={(e) => set("signature", e.target.value)} aria-label="Signature" />
            </SettingRow>
          </SettingsSection>

          <SettingsSection id="templates" title="Reply templates" blurb="One-tap replies with details filled in from the ticket.">
            {flag("replyFrame", "Add greeting and sign-off", "Hello Jumia team, ... Kind regards, your name")}
            <TemplatesEditor
              hidden={s.hiddenTemplates}
              custom={s.customTemplates}
              onHidden={(v) => set("hiddenTemplates", v)}
              onCustom={(v) => set("customTemplates", v)}
            />
          </SettingsSection>

          <SettingsSection id="privacy" title="Privacy">
            {flag("blockRemoteImages", "Block remote images and tracking pixels", "On: images stay hidden until you tap Load images. Off: they load in every message, and senders can tell when you open it.")}
          </SettingsSection>

          <SettingsSection id="appearance" title="Appearance">
            <SettingRow stack title="Theme" hint="Same layout and type everywhere. A theme only changes colour">
              <ThemePicker value={s.theme} onChange={(v) => set("theme", v)} />
            </SettingRow>
            {choice(s.textSize, (v) => set("textSize", v), "Text size", "Makes everything easier to read", [
              { value: "normal", label: "Standard" },
              { value: "large", label: "Large" },
              { value: "xl", label: "Extra large" },
            ])}
            {choice(s.contrast, (v) => set("contrast", v), "Contrast", "Stronger borders and darker secondary text", [
              { value: "standard", label: "Standard" },
              { value: "more", label: "High contrast" },
            ])}
            {choice(s.density, (v) => set("density", v), "Density", "Compact fits more on screen", [
              { value: "comfortable", label: "Comfortable" },
              { value: "compact", label: "Compact" },
            ])}
          </SettingsSection>

          <SettingsSection id="data" title="Data & account">
            <SettingRow title="Export my data" hint="Available once the backend is connected">
              <button className="btn btn-ghost" disabled>Export</button>
            </SettingRow>
            <SettingRow title="Service status" hint="Uptime and past incidents">
              <Link className="btn btn-ghost" to="/status">Open</Link>
            </SettingRow>
            {isAdmin && (
              <SettingRow title="Admin" hint="Live traffic and downtime detail">
                <Link className="btn btn-ghost" to="/admin">Open</Link>
              </SettingRow>
            )}
            <SettingRow title="Sign out" hint={user?.email}>
              <ActionSwap
                onAction={async () => { await supabase.auth.signOut(); }}
                states={[
                  { id: "out", label: "Sign out", icon: <LogOut size={16} strokeWidth={1.75} />, tone: "neutral", pendingLabel: "Signing out" },
                  { id: "gone", label: "Signed out", tone: "success" },
                ]}
              />
            </SettingRow>
            <SettingRow title="Reset settings" hint="Puts every setting on this page back to its default">
              <button className="btn btn-ghost" onClick={() => update(defaults)}>Reset to defaults</button>
            </SettingRow>
            <SettingRow title="Delete account" hint="Removes your address and all stored messages">
              <HoldToConfirm tone="danger" label="Hold to delete account" confirmedLabel="Deleted" duration={1800} disabled onConfirm={() => undefined} />
            </SettingRow>
          </SettingsSection>
        </div>
      </div>
    </div>
  );
}