"use client";

import { ChangeEvent, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useDispatch, useSelector } from "react-redux";
import axios from "axios";
import { Copy, Download, Upload } from "lucide-react";
import CharacterArt from "@/components/CharacterArt";
import { Button } from "@/components/ui/button";
import { Segmented } from "@/components/ui/segmented";
import { POSE_NAMES, POSES } from "@/data/characterPoses";
import { downloadPose, prepareCharacter } from "@/lib/characterImage";
import { CutoutError } from "@/lib/cutout";
import { showToast } from "@/lib/toast";
import { deleteCharacter, uploadCharacter } from "@/services/profile";
import { settingsChanged } from "@/store/features/settingsSlice";
import { AppDispatch, RootState } from "@/store/store";
import { CharacterPose } from "@/types/user";
import { Section } from "./SettingsPage";

const OPTIONS = POSE_NAMES.map((value) => ({ value, label: POSES[value].label }));

const showError = (error: unknown, fallback: string) => {
  const message = axios.isAxiosError(error) && error.response?.data?.message;
  showToast(message || fallback, { tone: "error" });
};

const PoseEditor = ({ pose }: { pose: CharacterPose }) => {
  const dispatch = useDispatch<AppDispatch>();
  const user = useSelector((state: RootState) => state.User.user);
  const own = useSelector((state: RootState) => state.Settings.character[pose]);
  const fileInput = useRef<HTMLInputElement>(null);
  const [draft, setDraft] = useState<{ image: Blob; url: string } | null>(null);
  const [busy, setBusy] = useState(false);
  const { prompt, wall } = POSES[pose];

  useEffect(() => {
    if (draft) return () => URL.revokeObjectURL(draft.url);
  }, [draft]);

  const copyPrompt = async () => {
    try {
      await navigator.clipboard.writeText(prompt);
      showToast("البرومبت اتنسخ", { duration: 1800 });
    } catch {
      showToast("المتصفح مارضيش ينسخ. افتح البرومبت وانسخه بإيدك", { tone: "error" });
    }
  };

  const download = async () => {
    try {
      await downloadPose(pose);
    } catch {
      showToast("الرسمة ما نزلتش. جرّب تاني", { tone: "error" });
    }
  };

  const choose = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    // So that choosing the same file again still counts as a change.
    event.target.value = "";
    if (!file) return;
    setBusy(true);
    try {
      const image = await prepareCharacter(pose, file);
      setDraft({ image, url: URL.createObjectURL(image) });
    } catch (error) {
      showToast(
        error instanceof CutoutError
          ? "ما عرفناش نشيل الخلفية. اطلب من الـ AI خلفية خضرا سادة"
          : "ما عرفناش نفتح الصورة دي. جرّب PNG أو JPG",
        { tone: "error" },
      );
    }
    setBusy(false);
  };

  const save = async () => {
    if (!draft) return;
    setBusy(true);
    try {
      const url = await uploadCharacter(pose, draft.image);
      dispatch(settingsChanged({ character: { [pose]: url } }));
      setDraft(null);
      showToast("مبروك، بقيت المين كاركتر");
    } catch (error) {
      showError(error, "الصورة ما اترفعتش. جرّب تاني");
    }
    setBusy(false);
  };

  const reset = async () => {
    setBusy(true);
    try {
      await deleteCharacter(pose);
      dispatch(settingsChanged({ character: { [pose]: null } }));
      showToast("رجعت أنا البطل تاني");
    } catch (error) {
      showError(error, "الصورة ما اتشالتش. جرّب تاني");
    }
    setBusy(false);
  };

  const picture = "absolute inset-x-0 bottom-0 mx-auto h-[88%] w-auto max-w-full object-contain object-bottom";

  return (
    <div className="space-y-4">
      <div
        aria-busy={busy}
        className="relative aspect-[16/10] overflow-hidden border-[1.5px]"
        style={{ backgroundColor: wall }}
      >
        {draft ? (
          // eslint-disable-next-line @next/next/no-img-element -- a local preview
          <img src={draft.url} alt="رسمتك قبل الحفظ" className={picture} />
        ) : (
          <CharacterArt pose={pose} sizes="(min-width: 1024px) 40rem, 100vw" className={picture} />
        )}
      </div>

      {draft ? (
        <div className="flex flex-wrap gap-3">
          <Button disabled={busy} onClick={save}>
            {busy ? "بتترفع..." : "أيوه ده أنا، احفظ"}
          </Button>
          <Button variant="outline" disabled={busy} onClick={() => setDraft(null)}>
            لأ، مش أنا
          </Button>
        </div>
      ) : (
        <>
          <ol className="list-decimal space-y-1 ps-5">
            <li>نزّل الرسمة وانسخ البرومبت</li>
            <li>افتح ChatGPT أو Gemini، وارفع الرسمة الأول وبعدها صورتك، والزق البرومبت</li>
            <li>ارفع النتيجة هنا، وإحنا هنشيل الخلفية</li>
          </ol>
          <div className="flex flex-wrap gap-3">
            <Button variant="outline" onClick={download}>
              <Download size={18} /> نزّل الرسمة
            </Button>
            <Button variant="outline" onClick={copyPrompt}>
              <Copy size={18} /> انسخ البرومبت
            </Button>
            {user ? (
              <Button disabled={busy} onClick={() => fileInput.current?.click()}>
                <Upload size={18} /> {busy ? "ثانية واحدة..." : "ارفع النتيجة"}
              </Button>
            ) : (
              <Button asChild>
                <Link href="/login">سجّل دخولك عشان ترفع</Link>
              </Button>
            )}
            {own && (
              <Button variant="danger" disabled={busy} onClick={reset}>
                رجّع الأصلية
              </Button>
            )}
          </div>
          <details>
            <summary className="cursor-pointer py-2 font-semibold">شوف البرومبت</summary>
            <p dir="ltr" className="max-h-60 select-all overflow-y-auto whitespace-pre-wrap border border-hairline p-3 text-left text-sm">
              {prompt}
            </p>
          </details>
        </>
      )}
      <input
        ref={fileInput}
        type="file"
        accept="image/*"
        hidden
        onChange={choose}
      />
    </div>
  );
};

const CharacterSection = () => {
  const [pose, setPose] = useState<CharacterPose>("focus");
  return (
    <Section title="خليك إنت المين كاركتر">
      <div className="space-y-4 py-4">
        <p className="text-muted-foreground">
          زهقت من وشي؟ عندك حق. حط نفسك مكاني، والقطة هتفضل زي ما هي. صورتك
          الحقيقية مش بتوصلنا، الرسمة بس.
        </p>
        <Segmented label="الرسمة" value={pose} options={OPTIONS} onChange={setPose} />
        <PoseEditor key={pose} pose={pose} />
      </div>
    </Section>
  );
};

export default CharacterSection;
