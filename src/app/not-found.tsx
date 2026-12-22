import Image from "next/image";
import Link from "next/link";
import lostArt from "@/assets/art/lost.webp";
import { PawTrail } from "@/components/PawTrail";
import { Poster } from "@/components/Poster";
import { Button } from "@/components/ui/button";

export default function NotFound() {
  return (
    <main>
      <Poster room="settings" className="@container min-h-[calc(100dvh-4rem)] lg:min-h-dvh">
        <PawTrail route="lost" />
        <div className="relative z-10 px-5 pt-6 sm:px-8 lg:px-10">
          <h1 className="max-w-[8em] text-[clamp(3.5rem,13cqw,11rem)] leading-[1.12] text-headline">
            الصفحة دي مش موجودة
          </h1>
          <p className="mt-4 text-lg">يمكن اللينك قديم أو فيه حرف غلط</p>
          <Button
            asChild
            size="lg"
            className="mt-6 bg-on-room text-room hover:bg-on-room/85"
          >
            <Link href="/">ارجع للمؤقت</Link>
          </Button>
        </div>
        <Image
          src={lostArt}
          alt=""
          priority
          className="absolute bottom-0 end-0 h-[46%] w-auto animate-enter object-contain object-bottom lg:h-[66%]"
        />
      </Poster>
    </main>
  );
}
