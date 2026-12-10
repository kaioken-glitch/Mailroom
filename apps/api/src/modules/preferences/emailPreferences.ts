import { ServerClient } from "postmark";

/** Whether one address gets the broadcast emails. "locked" means it cannot be switched back on here. */
export interface EmailPreference {
  subscribed: boolean;
  locked: boolean;
}

export interface EmailPreferences {
  get(email: string): Promise<EmailPreference>;
  set(email: string, subscribed: boolean): Promise<EmailPreference>;
}

/** The part of the Postmark client used here. */
export type SuppressionClient = Pick<ServerClient, "getSuppressions" | "createSuppressions" | "deleteSuppressions">;

/** Postmark's suppression list for the stream is the only record, so there is nothing to keep in sync. */
export function createPostmarkPreferences(client: SuppressionClient, stream: string): EmailPreferences {
  async function get(email: string): Promise<EmailPreference> {
    const res = await client.getSuppressions(stream, { emailAddress: email });
    const found = res.Suppressions.filter((s) => s.EmailAddress.toLowerCase() === email.toLowerCase());
    return {
      subscribed: found.length === 0,
      // Spam complaints and bounces are not ours to undo from a toggle.
      locked: found.some((s) => String(s.SuppressionReason) !== "ManualSuppression"),
    };
  }

  return {
    get,
    async set(email, subscribed) {
      const current = await get(email);
      if (current.subscribed === subscribed || current.locked) return current;
      const change = { Suppressions: [{ EmailAddress: email }] };
      const res = subscribed
        ? await client.deleteSuppressions(stream, change)
        : await client.createSuppressions(stream, change);
      if (res.Suppressions.some((s) => String(s.Status) === "Failed")) {
        if (subscribed) return { subscribed: false, locked: true };
        throw new Error("Postmark did not unsubscribe the address");
      }
      return { subscribed, locked: false };
    },
  };
}

export function createPreferencesClient(token: string): SuppressionClient {
  return new ServerClient(token, { timeout: 15 });
}
