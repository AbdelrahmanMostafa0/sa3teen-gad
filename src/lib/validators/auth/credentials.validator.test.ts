import { describe, expect, it } from "vitest";
import { loginSchema, registerSchema } from "./credentials.validator";

const problems = (schema: typeof loginSchema | typeof registerSchema, values: object) =>
  schema.safeParse(values).error?.flatten().fieldErrors as
    | Record<string, string[]>
    | undefined;

describe("sign-in form", () => {
  it("asks for each empty field", () => {
    const login = problems(loginSchema, { email: "", password: "" });
    expect(login?.email[0]).toBe("اكتب الإيميل");
    expect(login?.password[0]).toBe("اكتب الباسورد");
    const sent = { fullName: "  ", email: " ", password: "" };
    expect(Object.keys(problems(registerSchema, sent)!)).toEqual(["fullName", "email", "password"]);
  });
  it("refuses a broken email and a short password", () => {
    const login = problems(loginSchema, { email: "someone@", password: "12345" });
    expect(login?.email).toHaveLength(1);
    expect(login?.password).toHaveLength(1);
  });
  it("tidies the email and leaves the password alone", () => {
    expect(loginSchema.parse({ email: " Someone@Example.com ", password: " 123456 " })).toEqual({
      email: "someone@example.com",
      password: " 123456 ",
    });
  });
});
