import { describe, expect, it } from "vitest";
import { accountAge, dailyCap, looksBulk } from "../src/modules/outbound/limits";

const DAY = 86_400_000;

describe("dailyCap", () => {
  it("is small for new or unknown accounts and larger after a week", () => {
    expect(dailyCap("compose", undefined)).toBe(5);
    expect(dailyCap("compose", 2 * DAY)).toBe(5);
    expect(dailyCap("compose", 8 * DAY)).toBe(25);
    expect(dailyCap("reply", 1 * DAY)).toBe(30);
    expect(dailyCap("reply", 30 * DAY)).toBe(100);
  });
  it("always lets a person reply more than they can start", () => {
    expect(dailyCap("reply", DAY)).toBeGreaterThan(dailyCap("compose", DAY));
  });
});

describe("accountAge", () => {
  it("measures age from the created time and treats bad input as unknown", () => {
    const now = Date.parse("2026-12-09T00:00:00Z");
    expect(accountAge("2026-12-02T00:00:00Z", now)).toBe(7 * DAY);
    expect(accountAge(undefined, now)).toBeUndefined();
    expect(accountAge("not a date", now)).toBeUndefined();
    expect(accountAge("2027-01-01T00:00:00Z", now)).toBe(0);
  });
});

describe("looksBulk", () => {
  it("lets a normal message through", () => {
    expect(looksBulk("Hi, here is the receipt: https://shop.example/r/1 and the tracking page https://dhl.example/t/9")).toBeNull();
  });
  it("blocks a message stuffed with different links", () => {
    const links = Array.from({ length: 6 }, (_, i) => `https://spam${i}.example/x`).join(" ");
    expect(looksBulk(`Great deal ${links}`)).not.toBeNull();
  });
  it("counts the same link once", () => {
    expect(looksBulk(Array(10).fill("https://a.example/x").join(" "))).toBeNull();
  });
});
