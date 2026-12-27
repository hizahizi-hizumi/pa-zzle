import { Fragment } from "react";
import { GamePictogramPlate } from "@/components/GamePictogramPlate";
import type { GameCatalogOption } from "@/features/settings/GameCatalogContext";

type GameTileProps = {
  game: GameCatalogOption;
};

const wordSegmenter = new Intl.Segmenter("ja", { granularity: "word" });

function splitNameIntoWords({
  name,
  nameWords,
}: GameCatalogOption): readonly string[] {
  return (
    nameWords ??
    Array.from(wordSegmenter.segment(name), ({ segment }) => segment)
  );
}

export function GameTile({ game }: GameTileProps) {
  return (
    <span className="flex flex-col items-center gap-1">
      <span className="size-12 sm:size-14">
        {game.pictogram && <GamePictogramPlate source={game.pictogram} />}
      </span>
      {/* 列の幅で折る。「ビルディング」のように列より長い語は、6文字分までは折らずに列の外へ出す。 */}
      <span className="w-min max-w-[6em] min-w-full text-center text-meta tracking-tight text-balance [overflow-wrap:break-word] [word-break:keep-all]">
        {splitNameIntoWords(game).map((word, index) => (
          // biome-ignore lint/suspicious/noArrayIndexKey: 語は並び順でしか区別できない。
          <Fragment key={index}>
            {index > 0 && <wbr />}
            {word}
          </Fragment>
        ))}
      </span>
    </span>
  );
}
