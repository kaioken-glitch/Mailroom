import { beforeEach, describe, expect, it, vi } from "vitest";

const getUser = vi.fn();
vi.mock("../src/lib/supabase", () => ({
  getSupabase: () => ({ auth: { getUser } }),
  supabaseConfigured: () => true,
}));

const { supabaseAuthenticator } = await import("../src/middleware/auth");

describe("supabaseAuthenticator cache", () => {
  beforeEach(() => getUser.mockReset());

  it("checks a token once, even for calls that arrive together", async () => {
    getUser.mockResolvedValue({ data: { user: { id: "u1", email: "a@x.com" } }, error: null });
    const [a, b] = await Promise.all([supabaseAuthenticator("tok-same"), supabaseAuthenticator("tok-same")]);
    await supabaseAuthenticator("tok-same");
    expect(a).toEqual({ id: "u1", email: "a@x.com" });
    expect(b).toEqual(a);
    expect(getUser).toHaveBeenCalledTimes(1);
  });

  it("does not remember a rejected token", async () => {
    getUser.mockResolvedValue({ data: { user: null }, error: new Error("bad jwt") });
    expect(await supabaseAuthenticator("tok-bad")).toBeNull();
    await Promise.resolve();
    expect(await supabaseAuthenticator("tok-bad")).toBeNull();
    expect(getUser).toHaveBeenCalledTimes(2);
  });

  it("keeps different tokens apart", async () => {
    getUser.mockImplementation((t: string) => Promise.resolve({ data: { user: { id: t } }, error: null }));
    expect(await supabaseAuthenticator("tok-1")).toMatchObject({ id: "tok-1" });
    expect(await supabaseAuthenticator("tok-2")).toMatchObject({ id: "tok-2" });
  });
});
