import type { ReactNode, Ref } from "react";
import { GameNameplate } from "@/components/GameNameplate";
import type { GamePictogramSource } from "@/components/GamePictogram";
import { HomeBackLink } from "@/components/HomeBackLink";
import { SettingsButton } from "@/features/settings/SettingsButton";

type GameHomeHeadingProps = {
  gameId: string;
  gameTitle: string;
  pictogram: GamePictogramSource;
  shownSolvedCount: number;
  problemCount: number;
  titleRef: Ref<HTMLHeadingElement>;
  actionsRef: Ref<HTMLDivElement>;
  children: ReactNode;
};

export function GameHomeHeading({
  gameId,
  gameTitle,
  pictogram,
  shownSolvedCount,
  problemCount,
  titleRef,
  actionsRef,
  children,
}: GameHomeHeadingProps) {
  return (
    <header
      data-frame-surface=""
      className="game-home__heading grid grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-x-1 min-[390px]:gap-x-2 lg:gap-x-3"
    >
      {/* アイコンの線を台紙の左端にそろえるよう、ボタンの内側の余白の分だけ外へ出す。左へ張り出す銘板に、押せる範囲とフォーカスの枠を隠されないよう、手前に置く。 */}
      <span className="relative -ms-2 flex" data-screen-content="">
        <HomeBackLink iconOnly />
      </span>
      <div className="min-w-0">
        <GameNameplate
          name={gameTitle}
          pictogram={pictogram}
          size="heading"
          inset="none"
          headingRef={titleRef}
          isCarriedBetweenScreens
        />
        <p
          className="mt-1 landscape-phone:mt-0 text-meta whitespace-nowrap tabular-nums"
          data-screen-content=""
        >
          <span aria-hidden="true">
            解いた問題 {shownSolvedCount} / {problemCount}
          </span>
          <span className="sr-only">
            {problemCount}問中{shownSolvedCount}問を解いた
          </span>
        </p>
      </div>
      {/* 設定のアイコンの線を台紙の右端にそろえるよう、ボタンの内側の余白の分だけ外へ出す。 */}
      <div
        ref={actionsRef}
        className="-me-2 flex items-center"
        data-screen-content=""
      >
        {children}
        <SettingsButton initialGameId={gameId} touchTarget="expanded-right" />
      </div>
    </header>
  );
}
