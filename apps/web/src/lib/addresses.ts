/** The most Cc and Bcc addresses the server accepts on one message, in total. */
export const MAX_COPIES = 5;

const EMAIL = /^[^\s@<>",;]+@[^\s@<>",;]+\.[^\s@<>",;]+$/;

/** Splits "a@x.com, b@y.com" (commas, semicolons or spaces) into valid addresses and the ones that are not. */
export function parseAddresses(input: string): { ok: string[]; bad: string[] } {
  const ok: string[] = [];
  const bad: string[] = [];
  for (const raw of input.split(/[\s,;]+/)) {
    const part = raw.trim();
    if (!part) continue;
    const email = part.toLowerCase();
    if (!EMAIL.test(email)) bad.push(part);
    else if (!ok.includes(email)) ok.push(email);
  }
  return { ok, bad };
}
