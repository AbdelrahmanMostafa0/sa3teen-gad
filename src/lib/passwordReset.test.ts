import bcrypt from "bcryptjs";
import mongoose from "mongoose";
import { MongoMemoryServer } from "mongodb-memory-server";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import PasswordReset from "@/lib/models/passwordReset";
import User from "@/lib/models/user";
import { resetEmail } from "./email";
import { createReset, RESET_MINUTES, spendReset } from "./passwordReset";

const email = "someone@example.com";
const minute = 60_000;
let mongo: MongoMemoryServer;

const passwordIs = async (password: string) =>
  bcrypt.compare(password, (await User.findOne({ email }).select("+password")).password);

beforeAll(async () => {
  mongo = await MongoMemoryServer.create({ instance: { launchTimeout: 90_000 } });
  await mongoose.connect(mongo.getUri());
}, 100_000);
afterAll(async () => {
  await mongoose.disconnect();
  await mongo?.stop();
});
beforeEach(async () => {
  await Promise.all([User.deleteMany({}), PasswordReset.deleteMany({})]);
  await User.create({ fullName: "Test", email, password: await bcrypt.hash("old-pass", 4) });
});

describe("password reset", () => {
  it("changes the password once, and only once", async () => {
    const { token } = (await createReset(email))!;
    expect(await spendReset("made-up", "hacked")).toBeNull();
    expect(await passwordIs("old-pass")).toBe(true);
    expect((await spendReset(token, "new-pass"))?.email).toBe(email);
    expect(await passwordIs("new-pass")).toBe(true);
    expect(await spendReset(token, "again")).toBeNull();
    expect(await passwordIs("new-pass")).toBe(true);
  });
  it("lets only one of two simultaneous uses through", async () => {
    const { token } = (await createReset(email))!;
    const results = await Promise.all([spendReset(token, "first1"), spendReset(token, "second")]);
    expect(results.filter(Boolean)).toHaveLength(1);
  });
  it("refuses an expired link", async () => {
    const now = Date.now();
    const { token } = (await createReset(email, now))!;
    expect(await spendReset(token, "new-pass", now + RESET_MINUTES * minute + 1)).toBeNull();
  });
  it("sends one link a minute, and a new one replaces the old", async () => {
    const now = Date.now();
    const first = (await createReset(email, now))!;
    expect(await createReset(email, now + minute / 2)).toBeNull();
    const second = (await createReset(email, now + 2 * minute))!;
    expect(await spendReset(first.token, "new-pass", now + 2 * minute)).toBeNull();
    expect(await spendReset(second.token, "new-pass", now + 2 * minute)).not.toBeNull();
  });
  it("does nothing for an unknown email, and never stores the token", async () => {
    expect(await createReset("nobody@example.com")).toBeNull();
    expect(await PasswordReset.countDocuments()).toBe(0);
    const { token } = (await createReset(email))!;
    expect(JSON.stringify(await PasswordReset.find().lean())).not.toContain(token);
  });
});

it("keeps a name with HTML in it harmless in the email", () => {
  const { html } = resetEmail("<img src=x>", "https://example.com/#t", 30);
  expect(html).not.toContain("<img src=x>");
});
