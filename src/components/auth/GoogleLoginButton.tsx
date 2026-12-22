"use client";

import { useState } from "react";
import { useGoogleLogin } from "@react-oauth/google";
import { FcGoogle } from "react-icons/fc";
import { Button } from "@/components/ui/button";
import { useUser } from "@/hooks/useUser";
import { loginWithGoogle } from "@/lib/auth";

const FAILED = "الدخول بجوجل ما نفعش. جرّب تاني";

export default function GoogleLoginButton({
  onError,
}: {
  onError: (error: string) => void;
}) {
  const [busy, setBusy] = useState(false);
  const { enter } = useUser();

  const login = useGoogleLogin({
    onSuccess: async ({ access_token }) => {
      setBusy(true);
      const result = await loginWithGoogle(access_token);
      if (result.success) await enter();
      else onError(result.message || FAILED);
      setBusy(false);
    },
    onError: () => onError(FAILED),
  });

  return (
    <Button
      variant="outline"
      className="h-13 w-full"
      onClick={() => login()}
      disabled={busy}
    >
      <FcGoogle size={22} />
      {busy ? "ثانية واحدة" : "كمّل بجوجل"}
    </Button>
  );
}
