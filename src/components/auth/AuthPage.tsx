import { ReactNode } from "react";
import welcomeArt from "@/assets/art/welcome.webp";
import { PawTrail } from "@/components/PawTrail";
import { Sheet, SplitPage, TitlePoster } from "@/components/Poster";

/** The pink page shared by login, sign-up and the password forms. */
export const AuthPage = ({ title, children }: { title: string; children: ReactNode }) => (
  <SplitPage>
    <TitlePoster
      room="welcome"
      title={title}
      art={welcomeArt}
      backdrop={<PawTrail route="login" />}
      artClassName="h-[62%] lg:h-[62%]"
    />
    <Sheet wide>
      <div className="mx-auto max-w-md">{children}</div>
    </Sheet>
  </SplitPage>
);
