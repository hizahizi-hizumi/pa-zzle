import { MAKE_24_CARD_COUNT } from "@/games/make-24/puzzle/cards";
import {
  getMake24BrickRect,
  getMake24RectStyle,
  make24BrickAreaRect,
  make24HearthRect,
} from "@/games/make-24/ui/board/board-geometry";

const bricks = Array.from({ length: MAKE_24_CARD_COUNT }, (_, cardIndex) =>
  getMake24RectStyle(getMake24BrickRect(cardIndex)),
);

type HearthProps = {
  /** 金の延べ棒が仕上がり、煉瓦がその光を受けているか。 */
  goldLit: boolean;
};

export function Hearth({ goldLit }: HearthProps) {
  return (
    <div aria-hidden="true">
      <div
        className="absolute rounded-[2.6cqw] border-(--workshop-hearth-edge) border-t-[0.6cqw] bg-(--workshop-hearth) shadow-[0_1.2cqw_0_var(--workshop-hearth-shade),0_2.4cqw_3cqw_rgb(0_0_0/0.22)]"
        style={getMake24RectStyle(make24HearthRect)}
      />
      <div
        className="absolute rounded-[2cqw] bg-(--workshop-joint)"
        style={getMake24RectStyle(make24BrickAreaRect)}
      />
      {bricks.map((style, cardIndex) => (
        <div
          // biome-ignore lint/suspicious/noArrayIndexKey: 煉瓦の場所は並び順そのものが識別になる
          key={cardIndex}
          className="absolute rounded-[1.2cqw] bg-(--workshop-brick) shadow-[inset_0_0.4cqw_0_var(--workshop-brick-edge)]"
          style={style}
        />
      ))}
      {goldLit && (
        <div
          data-gold-light
          className="absolute rounded-[2cqw] bg-[radial-gradient(ellipse_75%_90%_at_50%_0%,var(--workshop-gold-light),transparent)]"
          style={getMake24RectStyle(make24BrickAreaRect)}
        />
      )}
    </div>
  );
}
