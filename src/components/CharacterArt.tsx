"use client";

import { useState } from "react";
import Image from "next/image";
import { useSelector } from "react-redux";
import { POSES } from "@/data/characterPoses";
import { RootState } from "@/store/store";
import { CharacterPose } from "@/types/user";

/** The timer drawing: the user's own if they made one, or the original. */
const CharacterArt = ({
  pose,
  ...props
}: {
  pose: CharacterPose;
  sizes?: string;
  priority?: boolean;
  className?: string;
}) => {
  const own = useSelector((state: RootState) => state.Settings.character[pose]);
  // Offline, or the file is gone: the original is better than a broken image.
  const [failed, setFailed] = useState<string | null>(null);
  const { art } = POSES[pose];

  if (!own || own === failed) return <Image src={art} alt="" {...props} />;
  return (
    <Image
      src={own}
      alt=""
      width={art.width}
      height={art.height}
      // Already made at this exact size before it was uploaded.
      unoptimized
      onError={() => setFailed(own)}
      {...props}
    />
  );
};

export default CharacterArt;
