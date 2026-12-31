import type { ReactNode, Ref } from "react";

import { HomeBackLink } from "@/components/HomeBackLink";

type GameHomeHeadingProps = {
  actionsRef: Ref<HTMLDivElement>;
  children: ReactNode;
};

export function GameHomeHeading({
  actionsRef,
  children,
}: GameHomeHeadingProps) {
  return (
    <header className="game-home__heading">
      <div className="game-home__back">
        <HomeBackLink iconOnly />
      </div>
      <div ref={actionsRef} className="flex items-center">
        {children}
      </div>
    </header>
  );
}
