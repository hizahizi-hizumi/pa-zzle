import {
  getMake24BrickAreaRect,
  getMake24BrickRect,
  getMake24HearthRect,
  getMake24RectStyle,
} from "@/games/make-24/ui/board/board-geometry";

type HearthProps = {
  cardPlaceCount: number;
  /** 金の延べ棒が仕上がり、煉瓦がその光を受けているか。 */
  goldLit: boolean;
};

export function Hearth({ cardPlaceCount, goldLit }: HearthProps) {
  const brickAreaStyle = getMake24RectStyle(
    getMake24BrickAreaRect(cardPlaceCount),
  );
  return (
    <div aria-hidden="true">
      <div
        className="absolute rounded-[2.6cqw] border-(--workshop-hearth-edge) border-t-[0.6cqw] bg-(--workshop-hearth) shadow-[0_1.2cqw_0_var(--workshop-hearth-shade),0_2.4cqw_3cqw_rgb(0_0_0/0.22)]"
        style={getMake24RectStyle(getMake24HearthRect(cardPlaceCount))}
      />
      <div
        className="absolute rounded-[2cqw] bg-(--workshop-joint)"
        style={brickAreaStyle}
      />
      {Array.from({ length: cardPlaceCount }, (_, cardIndex) => (
        <div
          // biome-ignore lint/suspicious/noArrayIndexKey: 煉瓦の場所は並び順そのものが識別になる
          key={cardIndex}
          className="absolute rounded-[1.2cqw] bg-(--workshop-brick) shadow-[inset_0_0.4cqw_0_var(--workshop-brick-edge)]"
          style={getMake24RectStyle(getMake24BrickRect(cardIndex))}
        />
      ))}
      {goldLit && (
        <div
          data-gold-light
          className="absolute rounded-[2cqw] bg-[radial-gradient(ellipse_75%_90%_at_50%_0%,var(--workshop-gold-light),transparent)]"
          style={brickAreaStyle}
        />
      )}
    </div>
  );
}
