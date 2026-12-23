import type { Make24WorldCard } from "@/games/make-24/ui/worlds/world-contract";
import {
  PenExpression,
  PenNumber,
} from "@/games/make-24/ui/worlds/world-f/Handwriting";
import { PrintedCard } from "@/games/make-24/ui/worlds/world-f/PrintedCard";
import {
  getSuitColor,
  type Suit,
  SuitPip,
} from "@/games/make-24/ui/worlds/world-f/SuitPip";
import {
  liftedShadow,
  restingShadow,
  SHADED_FILTER,
  tableColors,
} from "@/games/make-24/ui/worlds/world-f/table-colors";
import {
  getTabRect,
  TAB_HEIGHT,
  toRectStyle,
} from "@/games/make-24/ui/worlds/world-f/table-layout";

type CardStackProps = {
  card: Make24WorldCard;
  suits: readonly Suit[];
  lifted: boolean;
  /** 24以外で終わった束。灯りの外に置いたように沈める。 */
  shaded?: boolean;
  /** 下の札を扇に開き終えて、上の札だけが残る。 */
  spread?: boolean;
};

/** 置き場所1つ分の札。合わせた札は、使った札の束の上に、書いた札を1枚重ねる。 */
export function CardStack({
  card,
  suits,
  lifted,
  shaded = false,
  spread = false,
}: CardStackProps) {
  const shadow = shaded ? "none" : lifted ? liftedShadow : restingShadow;
  const ring = lifted ? `0 0 0 0.95cqw ${tableColors.goldBright}, ` : "";
  const [onlySuit] = suits;
  const crowded = suits.length > 3;
  if (card.expressionText === null && onlySuit) {
    return (
      <PrintedCard
        number={card.numbers[0]!}
        suit={onlySuit}
        width={48.5}
        shadow={`${ring}${shadow}`}
      />
    );
  }
  return (
    <span
      className="absolute inset-0 transition-[filter] duration-300 motion-reduce:transition-none"
      style={{ filter: shaded ? SHADED_FILTER : undefined }}
    >
      {suits.map((suit, order) => (
        <span
          key={suit}
          data-tab={order}
          className="absolute"
          style={{
            ...toRectStyle(getTabRect(order, suits.length)),
            opacity: spread ? 0 : 1,
            backgroundColor: tableColors.paper,
            borderRadius: "1.8cqw",
            boxShadow: `inset 0 0 0 0.3cqw ${tableColors.paperFold}, ${restingShadow}`,
          }}
        >
          <span
            className="absolute top-[1.7cqw] flex h-[5.8cqw] items-center gap-[0.08em] font-bold leading-none tracking-[-0.04em]"
            style={{
              left: crowded ? "1.1cqw" : "1.5cqw",
              fontSize: crowded ? "4.7cqw" : "5.6cqw",
              color: getSuitColor(suit),
            }}
          >
            {card.numbers[order]}
            <SuitPip suit={suit} style={{ width: "0.74em" }} />
          </span>
        </span>
      ))}
      <span
        data-written=""
        className="absolute inset-x-0 bottom-0 flex flex-col items-center justify-center gap-[2.4cqw] rounded-[2.6cqw] [transform-origin:50%_0]"
        style={{
          top: `${TAB_HEIGHT}cqw`,
          backgroundColor: "#fffef9",
          boxShadow: `${ring}${shadow}`,
        }}
      >
        <span className="-rotate-2">
          <PenNumber value={card.value} />
        </span>
        {card.expressionText && <PenExpression text={card.expressionText} />}
      </span>
    </span>
  );
}
