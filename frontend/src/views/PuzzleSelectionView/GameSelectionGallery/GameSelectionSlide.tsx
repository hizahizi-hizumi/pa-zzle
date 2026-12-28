import { memo, useState } from "react";
import { flushSync } from "react-dom";
import { Link } from "react-router";
import type { GameHomePath } from "@/app/game-integration/game-catalog-entry";
import { playPlayStartSound } from "@/components/app-decision-sound";
import type { GamePictogramSource } from "@/components/GamePictogram";
import { GameSpine } from "@/components/GameSpine";

type GameSelectionSlideProps = {
  name: string;
  pictogram: GamePictogramSource;
  silhouette: string;
  to: GameHomePath;
  isUnreleased: boolean;
  isCentered?: boolean;
  isFocusable?: boolean;
};

function GameSelectionSlideContent({
  name,
  pictogram,
  silhouette,
  to,
  isUnreleased,
  isCentered = false,
  isFocusable = isCentered,
}: GameSelectionSlideProps) {
  const [isOpening, setIsOpening] = useState(false);

  return (
    <Link
      to={to}
      className="game-selection__slide"
      data-shelf-slide=""
      aria-label={`${name}を開く`}
      tabIndex={isFocusable ? 0 : -1}
      data-opening={isOpening || undefined}
      draggable={false}
      onClick={(event) => {
        playPlayStartSound();
        // 新しいタブなどで開く押し方では、この画面は移らない。
        if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey)
          return;
        // 画面を移る前に、どのゲームを登場させるかを見分けられるようにする。
        flushSync(() => setIsOpening(true));
      }}
    >
      <GameSpine
        name={name}
        pictogram={pictogram}
        silhouetteSvg={silhouette}
        note={isUnreleased ? "未公開" : undefined}
        isCarriedBetweenScreens={isCentered}
      />
    </Link>
  );
}

// 周の数だけ複製が並ぶので、選択が移るたびに全部を描き直さないよう、変わったスライドだけを描き直す。
export const GameSelectionSlide = memo(GameSelectionSlideContent);
