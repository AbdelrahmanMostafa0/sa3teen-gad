const cache = new Map<string, HTMLAudioElement>();

/** Plays a file from /public/sound. Blocked autoplay is not an error. */
export const playSound = (name: string) => {
  try {
    const audio = cache.get(name) ?? new Audio(`/sound/${name}.mp3`);
    cache.set(name, audio);
    audio.currentTime = 0;
    void audio.play().catch(() => {});
  } catch {
    // No audio support.
  }
};
