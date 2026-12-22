"use client";

import { FormEvent, useState } from "react";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { forgotPassword } from "@/lib/auth";
import { forgotSchema } from "@/lib/validators/auth/credentials.validator";
import { AuthField } from "./AuthField";
import { AuthPage } from "./AuthPage";

const ForgotPasswordForm = () => {
  const [email, setEmail] = useState("");
  const [problem, setProblem] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [sentTo, setSentTo] = useState("");

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setError("");
    const checked = forgotSchema.safeParse({ email });
    if (!checked.success) {
      setProblem(checked.error.issues[0].message);
      document.getElementById("email")?.focus();
      return;
    }
    setBusy(true);
    const result = await forgotPassword(checked.data.email);
    if (result.success) setSentTo(checked.data.email);
    else setError(result.errors?.email?.[0] ?? result.message);
    setBusy(false);
  };

  return (
    <AuthPage title="نسيت الباسورد؟">
      {sentTo ? (
        <div role="status" className="mt-4 space-y-4">
          <h2 className="text-3xl">بص على الإيميل</h2>
          <p>
            لو <bdi className="font-semibold">{sentTo}</bdi> متسجل عندنا، هيوصلك
            لينك تختار منه باسورد جديد. اللينك شغال نص ساعة.
          </p>
          <p className="text-muted-foreground">
            ما وصلش؟ بص في الـ Spam، أو استنى دقيقة واطلبه تاني.
          </p>
          <Button variant="outline" onClick={() => setSentTo("")}>
            اطلبه تاني
          </Button>
        </div>
      ) : (
        <form onSubmit={submit} noValidate className="mt-4 space-y-6">
          <p className="text-muted-foreground">
            اكتب إيميلك ونبعتلك لينك تختار منه باسورد جديد
          </p>
          <AuthField
            name="email"
            label="الإيميل"
            type="email"
            autoComplete="email"
            value={email}
            disabled={busy}
            problem={problem}
            onChange={(event) => {
              setEmail(event.target.value);
              setProblem("");
            }}
          />
          {error && (
            <p role="alert" className="font-semibold text-destructive">
              {error}
            </p>
          )}
          <Button type="submit" disabled={busy} className="h-13 w-full text-lg">
            {busy ? "ثانية واحدة" : "ابعت اللينك"}
          </Button>
        </form>
      )}
      <p className="mt-6 text-center">
        افتكرته؟{" "}
        <Link href="/login" className="font-bold underline decoration-2 underline-offset-4">
          سجّل دخول
        </Link>
      </p>
    </AuthPage>
  );
};

export default ForgotPasswordForm;
