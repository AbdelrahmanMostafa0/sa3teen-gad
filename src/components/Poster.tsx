import Image, { StaticImageData } from "next/image";
import { ReactNode } from "react";
import Footer from "@/components/Footer";
import { cn } from "@/lib/utils";

export type Room =
  | "focus"
  | "shortBreak"
  | "longBreak"
  | "tasks"
  | "settings"
  | "welcome";

/** The coloured half of a page. It stays put while the sheet scrolls. */
export const Poster = ({
  room,
  children,
  className,
}: {
  room: Room;
  children: ReactNode;
  className?: string;
}) => (
  <div
    data-room={room}
    className={cn(
      "room relative overflow-hidden pt-16 lg:sticky lg:top-0 lg:h-dvh",
      className,
    )}
  >
    {children}
  </div>
);

/**
 * The paper half of a page. The footer lives in here: below the whole page it
 * would push the poster up under the fixed header at the end of the scroll.
 */
export const Sheet = ({
  wide,
  children,
}: {
  wide?: boolean;
  children: ReactNode;
}) => (
  <div
    data-sheet={wide ? "wide" : "narrow"}
    className="flex flex-col border-t-[1.5px] bg-background text-foreground lg:border-s-[1.5px] lg:border-t-0"
  >
    {/* Rows stay short enough to read across on a half-page sheet. */}
    <div className="flex-1 px-5 pb-10 pt-6 sm:px-8 lg:pt-24">
      <div className={cn(wide && "mx-auto max-w-2xl")}>{children}</div>
    </div>
    <Footer />
  </div>
);

export const SplitPage = ({ children }: { children: ReactNode }) => (
  <main className="lg:grid lg:min-h-dvh lg:grid-cols-[minmax(0,1fr)_var(--sheet)]">
    {children}
  </main>
);

/** A poster with a headline and a drawing, for pages other than the timer. */
export const TitlePoster = ({
  room,
  title,
  text,
  art,
  artClassName,
  backdrop,
}: {
  room: Room;
  title: string;
  text?: string;
  art: StaticImageData;
  artClassName?: string;
  /** Drawn on the wall, behind the headline and the art. */
  backdrop?: ReactNode;
}) => (
  <Poster room={room} className="@container h-60 sm:h-72">
    {backdrop}
    <div className="relative z-10 px-5 pt-3 sm:px-8 lg:max-w-none lg:px-10 lg:pt-10">
      <h1 className="text-[clamp(2.75rem,17cqw,9rem)] leading-[1.1] text-headline">
        {title}
      </h1>
      {text && <p className="mt-2 max-w-[13em] text-base lg:max-w-none lg:text-lg">{text}</p>}
    </div>
    <Image
      src={art}
      alt=""
      priority
      className={cn(
        "absolute bottom-0 end-0 h-[78%] w-auto max-w-[55%] animate-enter object-contain object-bottom lg:h-[46%] lg:max-w-[80%]",
        artClassName,
      )}
    />
  </Poster>
);
