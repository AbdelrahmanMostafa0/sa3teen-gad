"use client";

import { FormEvent, useState } from "react";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { useUser } from "@/hooks/useUser";
import { resetPassword } from "@/lib/auth";
import { showToast } from "@/lib/toast";
import { resetSchema } from "@/lib/validators/auth/credentials.validator";
import { AuthField } from "./AuthField";
import { AuthPage } from "./AuthPage";

const ResetPasswordForm = () => {
  const { enter } = useUser();
  const [password, setPassword] = useState("");
  const [problem, setProblem] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setError("");
    // The emailed link carries the token after the #.
    const token = window.location.hash.slice(1);
    const checked = resetSchema.safeParse({ token, password });
    if (!checked.success) {
      setProblem(checked.error.flatten().fieldErrors.password?.[0] ?? "");
      document.getElementById("password")?.focus();
      return;
    }
    setBusy(true);
    const result = await resetPassword(token, password);
    if (result.success) {
      showToast("الباسورد اتغيّر");
      await enter();
      return;
    }
    setError(result.message);
    setBusy(false);
  };

  return (
    <AuthPage title="باسورد جديد">
      <form onSubmit={submit} noValidate className="mt-4 space-y-6">
        <AuthField
          name="password"
          label="الباسورد الجديد"
          type="password"
          autoComplete="new-password"
          value={password}
          disabled={busy}
          problem={problem}
          onChange={(event) => {
            setPassword(event.target.value);
            setProblem("");
          }}
        />
        {error && (
          <p role="alert" className="font-semibold text-destructive">
            {error}
          </p>
        )}
        <Button type="submit" disabled={busy} className="h-13 w-full text-lg">
          {busy ? "ثانية واحدة" : "احفظ وادخل"}
        </Button>
      </form>
      <p className="mt-6 text-center">
        اللينك مش شغال؟{" "}
        <Link
          href="/forgot-password"
          className="font-bold underline decoration-2 underline-offset-4"
        >
          اطلب واحد جديد
        </Link>
      </p>
    </AuthPage>
  );
};

export default ResetPasswordForm;
