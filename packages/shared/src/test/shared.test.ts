import { describe, it } from "node:test";
import assert from "node:assert/strict";
import {
  calculateDiscountedYearlyAmount,
  createChannelSchema,
  formatEurFromCents,
  formatXaf,
  hasChannelPermission,
  registerSchema,
} from "../index.js";

describe("@webradio/shared", () => {
  it("formats XAF and EUR cents without floats", () => {
    assert.equal(formatXaf(25000).replace(/\s/g, " "), "25 000 FCFA");
    assert.equal(formatEurFromCents(1505), "15,05 €");
    assert.equal(calculateDiscountedYearlyAmount(10000, 10), 100000);
    assert.throws(() => formatXaf(-5), RangeError);
    assert.throws(() => formatEurFromCents(12.5), RangeError);
  });

  it("validates RBAC channel permissions hierarchically", () => {
    assert.equal(hasChannelPermission("owner", "editor"), true);
    assert.equal(hasChannelPermission("host", "host"), true);
    assert.equal(hasChannelPermission("editor", "host"), false);
    assert.equal(hasChannelPermission(null, "editor"), false);
  });

  it("validates channel slug and registration password strength", () => {
    assert.equal(
      createChannelSchema.safeParse({
        name: "Radio Soleil",
        slug: "radio-soleil",
        category: "Musique",
      }).success,
      true
    );
    assert.equal(
      createChannelSchema.safeParse({
        name: "Radio Soleil",
        slug: "Radio_Soleil!",
        category: "Musique",
      }).success,
      false
    );
    assert.equal(
      registerSchema.safeParse({
        displayName: "Amina",
        email: "amina@example.com",
        password: "weak",
      }).success,
      false
    );
  });
});
