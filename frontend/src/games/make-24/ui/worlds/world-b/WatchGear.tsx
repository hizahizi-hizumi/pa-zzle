import type { ReactNode } from "react";

import { WatchNumber } from "@/games/make-24/ui/worlds/world-b/WatchNumber";
import type { WatchMetal } from "@/games/make-24/ui/worlds/world-b/watch-colors";
import {
  brass,
  darkBrass,
  darkSteel,
  steel,
  watchColors,
} from "@/games/make-24/ui/worlds/world-b/watch-colors";
import {
  GEAR_RADIUS,
  GEAR_TEETH,
  GEAR_TOOTH_HEIGHT,
  getCrossingsPath,
  getGearPath,
  getSheenPath,
  PLATE_RADIUS,
} from "@/games/make-24/ui/worlds/world-b/watch-geometry";
import type { Make24WorldCard } from "@/games/make-24/ui/worlds/world-contract";
import { cn } from "@/lib/utils";

/** 使った歯車の数だけ、下から重ねる。大きさと歯の数は、数の値によらない。 */
const wheels = [
  getGearPath(GEAR_RADIUS, GEAR_TOOTH_HEIGHT, GEAR_TEETH) +
    getCrossingsPath(12.5, 14.4, 6),
  getGearPath(16.3, 1.4, 22),
  getGearPath(14.5, 1.4, 20),
  getGearPath(12.9, 1.2, 18),
];
const plateSheen = getSheenPath(PLATE_RADIUS);

const NUMBER_SIZE = 14.4;
const NUMBER_WIDTH = 21;
const TAG_CHARACTER_WIDTH_EM = 0.62;
const TAG_TEXT_SIZE = 4.9;

type WatchGearProps = {
  card: Make24WorldCard;
  /** 輪の金属。 */
  wheel: WatchMetal;
  /** 数を刻んだ板の金属。 */
  plate: WatchMetal;
  lifted?: boolean;
  /** 札が1枚だけになった後は、横いっぱいに使える。 */
  wideTag?: boolean;
  /** 合わせる動きの途中で、刻み直される数。 */
  nextValue?: Make24WorldCard["value"];
  /** 式の札を付ける側。文字盤の幅が一番広い、中央の高さへ向ける。 */
  tagSide?: "above" | "below";
  /** 使えない部品として、製図の線だけで描く。 */
  drawn?: boolean;
  /** 輪の上で、式の札より下に重ねる物。 */
  children?: ReactNode;
};

/** 中心が親の左上に来る歯車。 */
export function WatchGear({
  card,
  wheel,
  plate,
  lifted = false,
  wideTag = false,
  nextValue,
  tagSide = "below",
  drawn = false,
  children,
}: WatchGearProps) {
  const alternate = wheel === steel ? darkSteel : darkBrass;
  const stack = wheels.slice(0, card.numbers.length);
  return (
    <span
      className={cn(
        "absolute top-0 left-0 block transition-transform duration-100 motion-reduce:transition-none",
        lifted && "-translate-y-[1.2cqw]",
      )}
      style={{ color: drawn ? watchColors.draftText : plate.mark }}
    >
      <svg
        aria-hidden="true"
        viewBox="-20 -20 40 40"
        className="absolute size-[40cqw] max-w-none overflow-visible"
        style={{ left: "-20cqw", top: "-20cqw" }}
      >
        {drawn && (
          <g
            fill={watchColors.enamel}
            stroke={watchColors.draftLine}
            strokeWidth="0.35"
          >
            {stack.map((path) => (
              <path key={path} d={path} />
            ))}
            <circle r={PLATE_RADIUS} />
          </g>
        )}
        <g visibility={drawn ? "hidden" : undefined}>
          <g transform={lifted ? "translate(1.8 3.3)" : "translate(1.2 1.7)"}>
            <path
              data-teeth=""
              d={wheels[0]}
              fill={watchColors.shadow}
              fillRule="evenodd"
            />
          </g>
          {stack.map((path, level) => (
            <g key={path}>
              <g transform="translate(0.35 0.6)">
                <path
                  data-teeth=""
                  d={path}
                  fill={level % 2 === 0 ? wheel.side : alternate.side}
                  fillRule="evenodd"
                />
              </g>
              <path
                data-teeth=""
                d={path}
                fill={level % 2 === 0 ? wheel.face : alternate.face}
                fillRule="evenodd"
              />
            </g>
          ))}
          <circle cx="0.35" cy="0.6" r={PLATE_RADIUS} fill={wheel.side} />
          <circle r={PLATE_RADIUS} fill={plate.plate} />
          <path d={plateSheen} fill={plate.plateSheen} />
        </g>
      </svg>
      {children}
      <span data-number="">
        <EngravedNumber value={card.value} />
      </span>
      {nextValue && (
        <span data-next-number="" className="opacity-0">
          <EngravedNumber value={nextValue} />
        </span>
      )}
      {card.expressionText && (
        <PartTag
          text={card.expressionText}
          maxWidth={wideTag ? 46 : 37}
          side={tagSide}
        />
      )}
    </span>
  );
}

function EngravedNumber({ value }: { value: Make24WorldCard["value"] }) {
  return (
    <span
      className="absolute flex items-center justify-center font-bold leading-none"
      style={{
        left: `${-PLATE_RADIUS}cqw`,
        top: `${-PLATE_RADIUS}cqw`,
        width: `${2 * PLATE_RADIUS}cqw`,
        height: `${2 * PLATE_RADIUS}cqw`,
        fontSize: `${NUMBER_SIZE}cqw`,
      }}
    >
      <WatchNumber value={value} maxWidthEm={NUMBER_WIDTH / NUMBER_SIZE} />
    </span>
  );
}

/** 式を書いた下げ札。 */
function PartTag({
  text,
  maxWidth,
  side,
}: {
  text: string;
  maxWidth: number;
  side: "above" | "below";
}) {
  const padding = 5.4;
  const size = Math.min(
    TAG_TEXT_SIZE,
    (maxWidth - padding) / (text.length * TAG_CHARACTER_WIDTH_EM),
  );
  return (
    <span
      data-tag=""
      className="absolute flex h-[5.8cqw] items-center whitespace-nowrap pr-[1.4cqw] pl-[4cqw] font-bold tabular-nums leading-none"
      style={{
        [side === "below" ? "top" : "bottom"]: "12.2cqw",
        translate: "-50% 0",
        fontSize: `${size}cqw`,
        color: watchColors.ink,
        filter: `drop-shadow(0.35cqw 0.6cqw 0 ${watchColors.shadow})`,
      }}
    >
      <span
        className="absolute inset-0 -z-10"
        style={{
          backgroundColor: watchColors.enamel,
          clipPath:
            "polygon(1.8cqw 0, 100% 0, 100% 100%, 1.8cqw 100%, 0 calc(100% - 1.8cqw), 0 1.8cqw)",
        }}
      />
      <span
        className="absolute left-[1.2cqw] box-border size-[2.2cqw] rounded-full border-[0.6cqw]"
        style={{
          borderColor: brass.face,
          backgroundColor: watchColors.recessShade,
        }}
      />
      {text}
    </span>
  );
}
