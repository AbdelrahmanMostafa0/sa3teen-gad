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

const buildPrompt = (scene: string, person: string, keep: string) => `I attached an illustration and one or more photos of me.
- The PHOTOS are the only source for what the person looks like.
- The ILLUSTRATION is the only source for the scene, the pose and the art style.

Redraw the illustration with me as its main character.

${person}

SCENE: ${scene}

KEEP from the illustration: the composition, framing, camera distance, every object, the orange cat with red stripes, and their colors. ${keep}

STYLE: flat 2D editorial cartoon with clean, even black ink outlines and solid flat colors. No gradients, no shading, no texture, no 3D, no photorealism. Never paste or trace the photo.

BACKGROUND: one solid, pure bright green (#00FF00) everywhere, including the gaps between objects. No shadows, no floor, no checkerboard, no text, no frame. Do not use this green anywhere in the drawing.

OUTPUT: one landscape image in high resolution, with nothing cropped.`;

const likeness = (view: string) => `LIKENESS (the most important part): my friends must recognize me at first sight.
Before you draw, study my photos and note what makes me different from other people: face shape, forehead, eyebrows, eyes, nose, lips, jaw and chin, ears, hairline, hair length, texture and color, facial hair, skin tone, build, and anything special such as glasses, a head covering, moles, dimples or freckles.
Then draw those exact features in the illustration's style, like a skilled caricature artist: simplify the lines, but keep the true proportions of my face and slightly exaggerate what is most distinctive. Do not beautify me, make me younger or slimmer, or give me a generic cartoon face.
The person in the illustration is someone else, used only as a pose model. Do not copy his face, nose, curly hair, beard, glasses, skin tone or build. Draw glasses, facial hair or a head covering only if I have them in my photos.
${view}
If likeness and matching the illustration conflict, likeness wins for the face, hair and body; the illustration wins for everything else.`;

export const POSES: Record<CharacterPose, Pose> = {
  focus: {
    label: "تركيز",
    art: focusArt,
    wall: "#e63e2b",
    align: "center",
    prompt: buildPrompt(
      "The body is in side view, facing right. The person crouches on a tiny green stool, back hunched, knees up to the chest, staring very seriously at a light blue laptop and typing with both hands. They wear big yellow headphones, an oversized cream t-shirt, loose dark purple pants, white socks and red and white sneakers. The laptop and a small glass of tea with mint stand on a light blue folding table. The bored cat lies stretched out on the ground under the table.",
      likeness(
        "Turn my head slightly toward the viewer, to a three-quarter view, so both eyes and the shape of my face are visible while I still look at the laptop. The headphones must not hide my hairstyle or head covering.",
      ),
      "Also keep the body pose, the headphones and the clothes.",
    ),
  },
  shortBreak: {
    label: "بريك قصير",
    art: shortBreakArt,
    wall: "#9dbfcd",
    align: "right",
    prompt: buildPrompt(
      "A long bare arm comes out of a round black hole at the right edge and reaches left, holding a small steaming glass of red tea with mint between two fingers. The cat sits at the bottom left, looking up at the glass.",
      "ME: only my arm is visible, so match my skin tone, how slim or heavy my arm is, my arm hair, and any tattoo, watch, ring or bracelet I wear in my photos. The arm in the illustration belongs to someone else, so do not copy its skin tone or build. Do not add a face or a body.",
      "Also keep the pose of the arm and hand.",
    ),
  },
  longBreak: {
    label: "بريك طويل",
    art: longBreakArt,
    wall: "#1458ad",
    align: "center",
    prompt: buildPrompt(
      "The person is fast asleep on their back along a long pink sofa, head on the left armrest, mouth wide open, feet in white socks on the right armrest. They wear a yellow sleep mask over the eyes, big yellow headphones, a cream t-shirt and loose dark purple pants. The cat sleeps curled up on their stomach under one hand.",
      likeness(
        "The sleep mask covers my eyes, so the rest has to carry the likeness: my hair or head covering, forehead, nose, mouth, facial hair and jaw must be clearly visible and unmistakably mine. Turn my head slightly toward the viewer. Do not draw glasses with the mask.",
      ),
      "Also keep the body pose, the sleep mask, the headphones and the clothes.",
    ),
  },
};

export const POSE_NAMES = Object.keys(POSES) as CharacterPose[];
