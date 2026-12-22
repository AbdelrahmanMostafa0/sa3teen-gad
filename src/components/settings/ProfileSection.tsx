"use client";

import { FormEvent, useState } from "react";
import { useDispatch } from "react-redux";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { showToast } from "@/lib/toast";
import { updateProfile } from "@/services/profile";
import { fetchUser } from "@/store/features/userSlice";
import { AppDispatch } from "@/store/store";
import { IUser } from "@/types/user";
import { Row, Section } from "./SettingsPage";

const ProfileSection = ({ user }: { user: IUser }) => {
  const dispatch = useDispatch<AppDispatch>();
  const [name, setName] = useState(user.fullName);
  const [busy, setBusy] = useState(false);
  const trimmed = name.trim();
  const valid = trimmed.length >= 2;

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    if (!valid || trimmed === user.fullName) return;
    setBusy(true);
    try {
      await updateProfile({ fullName: trimmed });
      await dispatch(fetchUser());
      showToast("اتحفظ", { duration: 1800 });
    } catch {
      showToast("الاسم ما اتحفظش. جرّب تاني", { tone: "error" });
    }
    setBusy(false);
  };

  return (
    <Section title="حسابك">
      <form onSubmit={submit} className="py-3">
        <label htmlFor="fullName" className="mb-1.5 block font-semibold">
          اسمك
        </label>
        <div className="flex gap-3">
          <Input
            id="fullName"
            dir="auto"
            value={name}
            maxLength={100}
            disabled={busy}
            aria-invalid={!valid}
            onChange={(event) => setName(event.target.value)}
          />
          {trimmed !== user.fullName && (
            <Button type="submit" disabled={busy || !valid} className="h-12">
              احفظ
            </Button>
          )}
        </div>
      </form>
      <Row label="الإيميل">
        <bdi className="break-all text-muted-foreground">{user.email}</bdi>
      </Row>
    </Section>
  );
};

export default ProfileSection;
