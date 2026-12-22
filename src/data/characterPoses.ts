import { StaticImageData } from "next/image";
import focusArt from "@/assets/art/focus.webp";
import longBreakArt from "@/assets/art/long-break.webp";
import shortBreakArt from "@/assets/art/short-break.webp";
import { CharacterPose } from "@/types/user";

interface Pose {
  label: string;
  art: StaticImageData;
  /** The wall it hangs on, to preview it in place. */
  wall: string;
  /** The hand comes out of the wall, so it stays against the right edge. */
  align: "center" | "right";
  prompt: string;
}

const buildPrompt = (scene: string, swap: string) => `I attached two images.
IMAGE 1 is an illustration: it sets the pose, composition and art style.
IMAGE 2 is a photo of me: it sets only what the person looks like.

Redraw IMAGE 1 with me in it instead of the original person.

SCENE: ${scene}

CHANGE: ${swap}

KEEP exactly as in IMAGE 1: the pose, camera angle, proportions, framing, every object, the orange cat with red stripes, and all the colors that are not part of the person.

STYLE: flat 2D editorial cartoon with clean, even black ink outlines and solid flat colors. No gradients, no shading, no texture, no 3D, no photorealism.

BACKGROUND: one solid, pure bright green (#00FF00) everywhere, including the gaps between objects. No shadows, no floor, no checkerboard, no text, no frame. Do not use this green anywhere in the drawing.

OUTPUT: one landscape image in high resolution, with nothing cropped.`;

const FULL_FIGURE =
  "Give the person my face, hairstyle, hair color, facial hair (only if I have it), skin tone and body type, and my glasses or head covering if I wear them. Make me recognizable, but drawn in the style of IMAGE 1, never pasted from the photo.";

export const POSES: Record<CharacterPose, Pose> = {
  focus: {
    label: "تركيز",
    art: focusArt,
    wall: "#e63e2b",
    align: "center",
    prompt: buildPrompt(
      "Side view, facing right. The person crouches on a tiny green stool, back hunched, knees up to the chest, staring very seriously at a light blue laptop and typing with both hands. They wear big yellow headphones, an oversized cream t-shirt, loose dark purple pants, white socks and red and white sneakers. The laptop and a small glass of tea with mint stand on a light blue folding table. The bored cat lies stretched out on the ground under the table.",
      `${FULL_FIGURE} Keep the headphones and the clothes.`,
    ),
  },
  shortBreak: {
    label: "بريك قصير",
    art: shortBreakArt,
    wall: "#9dbfcd",
    align: "right",
    prompt: buildPrompt(
      "A long bare arm comes out of a round black hole at the right edge and reaches left, holding a small steaming glass of red tea with mint between two fingers. The cat sits at the bottom left, looking up at the glass.",
      "Only the arm is visible, so give it my skin tone and build. Do not add a face or a body.",
    ),
  },
  longBreak: {
    label: "بريك طويل",
    art: longBreakArt,
    wall: "#1458ad",
    align: "center",
    prompt: buildPrompt(
      "The person is fast asleep on their back along a long pink sofa, head on the left armrest, mouth wide open, feet in white socks on the right armrest. They wear a yellow sleep mask over the eyes, big yellow headphones, a cream t-shirt and loose dark purple pants. The cat sleeps curled up on their stomach under one hand.",
      `${FULL_FIGURE} Keep the sleep mask, the headphones and the clothes.`,
    ),
  },
};

export const POSE_NAMES = Object.keys(POSES) as CharacterPose[];
