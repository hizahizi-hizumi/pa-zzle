import type { ReactNode, Ref } from "react";

import { SettingsLink } from "@/app/navigation/SettingsLink";
import { HomeBackLink } from "@/components/HomeBackLink";

type GameHomeHeadingProps = {
  gameId: string;
  actionsRef: Ref<HTMLDivElement>;
  children: ReactNode;
};

export function GameHomeHeading({
  gameId,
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
        <SettingsLink gameId={gameId} touchTarget="expanded-right" />
      </div>
    </header>
  );
}
