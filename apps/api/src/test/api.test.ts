import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { buildApp } from "../app.js";
import { loadConfig } from "../config/env.js";
import { signAccessToken } from "../utils/auth-guard.js";
import { hashPassword, verifyPassword } from "../utils/password.js";

describe("API unit & route tests", () => {
  it("hashes and verifies passwords with scrypt timingSafeEqual", () => {
    const hash = hashPassword("RadioPass2026!");
    assert.ok(hash.startsWith("scrypt$"));
    assert.equal(verifyPassword("RadioPass2026!", hash), true);
    assert.equal(verifyPassword("WrongPass!", hash), false);
    assert.equal(verifyPassword("anything", "invalid-format"), false);
  });

  it("enforces authentication and validation on protected routes", async () => {
    const config = loadConfig({});
    const fakeDb = {
      execute: async () => [],
    } as never;
    const fakeRedis = {
      ping: async () => "PONG",
    } as never;

    const app = await buildApp({ config, db: fakeDb, redis: fakeRedis });

    const healthRes = await app.inject({ method: "GET", url: "/health" });
    assert.equal(healthRes.statusCode, 200);
    assert.equal(healthRes.json().ok, true);

    const unauthRes = await app.inject({
      method: "POST",
      url: "/channels",
      payload: { name: "Test", slug: "test", category: "News" },
    });
    assert.equal(unauthRes.statusCode, 401);

    const token = signAccessToken(
      {
        id: "11111111-1111-1111-1111-111111111111",
        email: "user@webradio.local",
        displayName: "Test User",
        globalRole: "user",
      },
      config
    );

    const badPayloadRes = await app.inject({
      method: "POST",
      url: "/channels",
      headers: { authorization: `Bearer ${token}` },
      payload: { name: "X", slug: "BAD SLUG!", category: "News" },
    });
    assert.equal(badPayloadRes.statusCode, 400);
    assert.equal(badPayloadRes.json().error, "VALIDATION_ERROR");

    await app.close();
  });
});
