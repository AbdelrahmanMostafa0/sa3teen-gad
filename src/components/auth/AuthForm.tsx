"use client";

import { FormEvent, useState } from "react";
import Link from "next/link";
import { useSelector } from "react-redux";
import welcomeArt from "@/assets/art/welcome.webp";
import { PawTrail } from "@/components/PawTrail";
import { Sheet, SplitPage, TitlePoster } from "@/components/Poster";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useUser } from "@/hooks/useUser";
import { login, register } from "@/lib/auth";
import { loginSchema, registerSchema } from "@/lib/validators/auth/credentials.validator";
import { RootState } from "@/store/store";
import GoogleLoginButton from "./GoogleLoginButton";

const COPY = {
  login: {
    title: "أهلاً بيك تاني",
    submit: "سجّل دخول",
    busy: "ثانية واحدة",
    question: "معندكش حساب؟",
    otherHref: "/register",
    other: "اعمل حساب",
  },
  register: {
    title: "اعمل حسابك",
    submit: "اعمل الحساب",
    busy: "بنجهز حسابك",
    question: "عندك حساب؟",
    otherHref: "/login",
    other: "سجّل دخول",
  },
};

const FIELDS = [
  { name: "fullName", label: "اسمك", type: "text", autoComplete: "name", registerOnly: true },
  { name: "email", label: "الإيميل", type: "email", autoComplete: "email" },
  { name: "password", label: "الباسورد", type: "password", autoComplete: "current-password" },
] as const;

const AuthForm = ({ kind }: { kind: "login" | "register" }) => {
  const copy = COPY[kind];
  const { enter } = useUser();
  const hasGuestTasks = useSelector(
    (state: RootState) => !state.User.user && state.AllTasks.items.length > 0,
  );
  const [values, setValues] = useState({ fullName: "", email: "", password: "" });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [fieldErrors, setFieldErrors] = useState<Record<string, string[]>>({});

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setError("");
    const checked = (kind === "login" ? loginSchema : registerSchema).safeParse(values);
    if (!checked.success) {
      const problems: Record<string, string[]> = checked.error.flatten().fieldErrors;
      setFieldErrors(problems);
      const first = FIELDS.find(({ name }) => problems[name]);
      if (first) event.currentTarget.querySelector<HTMLInputElement>(`#${first.name}`)?.focus();
      return;
    }
    setFieldErrors({});
    setBusy(true);
    const result = await (kind === "login" ? login(values) : register(values));
    if (result.success) {
      await enter();
      return;
    }
    if (result.errors) setFieldErrors(result.errors);
    else setError(result.message);
    setBusy(false);
  };

  return (
    <SplitPage>
      <TitlePoster
        room="welcome"
        title={copy.title}
        art={welcomeArt}
        backdrop={<PawTrail route="login" />}
        artClassName="h-[62%] lg:h-[62%]"
      />
      <Sheet wide>
        <div className="mx-auto max-w-md">
      {hasGuestTasks && (
        <p className="text-muted-foreground">
          المهام اللي كتبتها هتفضل معاك في حسابك
        </p>
      )}

      <form onSubmit={submit} noValidate className="mt-4 space-y-6">
        {FIELDS.filter(
          (field) => kind === "register" || !("registerOnly" in field),
        ).map(({ name, label, type, autoComplete }) => {
          const problem = fieldErrors[name]?.[0];
          return (
            <div key={name}>
              <label htmlFor={name} className="block font-semibold">
                {label}
              </label>
              <Input
                id={name}
                name={name}
                type={type}
                dir={name === "fullName" ? "auto" : "ltr"}
                autoComplete={
                  name === "password" && kind === "register"
                    ? "new-password"
                    : autoComplete
                }
                value={values[name]}
                disabled={busy}
                aria-invalid={!!problem}
                aria-describedby={problem ? `${name}-error` : undefined}
                onChange={(event) => {
                  setValues({ ...values, [name]: event.target.value });
                  setFieldErrors({ ...fieldErrors, [name]: [] });
                }}
              />
              {problem && (
                <p id={`${name}-error`} className="mt-1.5 text-sm text-destructive">
                  {problem}
                </p>
              )}
            </div>
          );
        })}
        {error && (
          <p role="alert" className="font-semibold text-destructive">
            {error}
          </p>
        )}
        <Button type="submit" disabled={busy} className="h-13 w-full text-lg">
          {busy ? copy.busy : copy.submit}
        </Button>
      </form>

      <p className="my-4 text-center text-sm text-muted-foreground">أو</p>
      <GoogleLoginButton onError={setError} />
      <p className="mt-6 text-center">
        {copy.question}{" "}
        <Link
          href={copy.otherHref}
          className="font-bold underline decoration-2 underline-offset-4"
        >
          {copy.other}
        </Link>
      </p>
        </div>
      </Sheet>
    </SplitPage>
  );
};

export default AuthForm;
