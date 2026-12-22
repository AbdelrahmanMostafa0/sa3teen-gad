import bcrypt from "bcryptjs";
import mongoose from "mongoose";
import { MongoMemoryServer } from "mongodb-memory-server";
import { NextRequest } from "next/server";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import SignIn from "@/lib/models/signIn";
import User from "@/lib/models/user";

const sendEmail = vi.hoisted(() => vi.fn());
const later = vi.hoisted(() => [] as Promise<unknown>[]);
vi.mock("next/server", async (original) => ({
  ...(await original<typeof import("next/server")>()),
  after: (work: () => Promise<unknown>) => void later.push(work()),
}));
vi.mock("@/lib/email", async (original) => ({
  ...(await original<typeof import("@/lib/email")>()),
  sendEmail,
}));

const email = "someone@example.com";
let mongo: MongoMemoryServer;
let api: typeof import("./password.handler");
let loginHandler: typeof import("./login.handler").loginHandler;

const send = async (handler: (req: NextRequest) => Promise<Response>, body: unknown) => {
  const response = await handler(
    new NextRequest("http://localhost/api", { method: "POST", body: JSON.stringify(body) }),
  );
  await Promise.all(later.splice(0));
  return { status: response.status, cookie: response.headers.get("set-cookie"), ...(await response.json()) };
};

beforeAll(async () => {
  mongo = await MongoMemoryServer.create({ instance: { launchTimeout: 90_000 } });
  vi.stubEnv("MONGODB_URI", mongo.getUri());
  vi.stubEnv("JWT_SECRET", "test-only");
  api = await import("./password.handler");
  ({ loginHandler } = await import("./login.handler"));
  await mongoose.connect(mongo.getUri(), { dbName: "sa3teen-gad" });
  await User.create({ fullName: "Test", email, password: await bcrypt.hash("old-pass", 4) });
}, 100_000);
afterAll(async () => {
  await mongoose.disconnect();
  await mongo?.stop();
});

describe("forgotten password, from the email to signing in", () => {
  it("refuses a broken email", async () => {
    const answer = await send(api.forgotPasswordHandler, { email: "nope" });
    expect(answer).toMatchObject({ status: 400, success: false });
    expect(answer.errors.email).toHaveLength(1);
  });

  it("gives the same answer for unknown and known emails, and mails only the known", async () => {
    const unknown = await send(api.forgotPasswordHandler, { email: "nobody@example.com" });
    expect(sendEmail).not.toHaveBeenCalled();
    const known = await send(api.forgotPasswordHandler, { email: " Someone@Example.com" });
    expect(known).toEqual(unknown);
    expect(sendEmail).toHaveBeenCalledTimes(1);
    expect(sendEmail.mock.calls[0][0].to).toBe(email);
  });

  it("saves the new password, signs in, and retires the old one", async () => {
    const token = sendEmail.mock.calls[0][0].text.match(/reset-password#(\S+)/)[1];
    expect(await send(api.resetPasswordHandler, { token, password: "123" })).toMatchObject({ status: 400 });
    const done = await send(api.resetPasswordHandler, { token, password: "new-pass" });
    expect(done).toMatchObject({ status: 200, success: true });
    expect(done.cookie).toMatch(/token=ey.*HttpOnly/i);
    expect(await send(api.resetPasswordHandler, { token, password: "again1" })).toMatchObject({ status: 400 });
    expect(await send(loginHandler, { email, password: "old-pass" })).toMatchObject({ status: 401 });
    expect(await send(loginHandler, { email, password: "new-pass" })).toMatchObject({ status: 200 });
  });

  it("records each sign-in, but not the refused ones", async () => {
    const user = await User.findOne({ email });
    // One from the new password above, one from the login after it.
    expect(await SignIn.countDocuments({ userId: user.id })).toBe(2);
    expect(await SignIn.countDocuments()).toBe(2);
  });

  it("still signs in when recording fails", async () => {
    const log = vi.spyOn(console, "error").mockImplementation(() => {});
    const create = vi.spyOn(SignIn, "create").mockRejectedValueOnce(new Error("down"));
    const answer = await send(loginHandler, { email, password: "new-pass" });
    expect(answer).toMatchObject({ status: 200 });
    expect(answer.cookie).toMatch(/token=ey/);
    create.mockRestore();
    log.mockRestore();
  });

  it("lets the person ask again at once if the email could not be sent", async () => {
    const log = vi.spyOn(console, "error").mockImplementation(() => {});
    sendEmail.mockReset().mockRejectedValueOnce(new Error("down"));
    await send(api.forgotPasswordHandler, { email });
    await send(api.forgotPasswordHandler, { email });
    expect(sendEmail).toHaveBeenCalledTimes(2);
    log.mockRestore();
  });
});
