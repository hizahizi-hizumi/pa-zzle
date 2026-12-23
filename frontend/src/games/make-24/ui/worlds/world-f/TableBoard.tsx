import "@/games/make-24/ui/worlds/world-f/table-motion.css";

import { useRef } from "react";

import { make24Operators } from "@/games/make-24/puzzle/operator";
import { useFinishWorldClear } from "@/games/make-24/ui/worlds/use-finish-world-clear";
import { WorldCardButton } from "@/games/make-24/ui/worlds/WorldCardButton";
import { WorldOperatorButton } from "@/games/make-24/ui/worlds/WorldOperatorButton";
import type { Make24WorldProps } from "@/games/make-24/ui/worlds/world-contract";
import { CardStack } from "@/games/make-24/ui/worlds/world-f/CardStack";
import {
  ChipSpread,
  OperatorChip,
} from "@/games/make-24/ui/worlds/world-f/OperatorChip";
import { PrintedCard } from "@/games/make-24/ui/worlds/world-f/PrintedCard";
import { TargetEmbroidery } from "@/games/make-24/ui/worlds/world-f/TargetEmbroidery";
import {
  restingShadow,
  tableColors,
} from "@/games/make-24/ui/worlds/world-f/table-colors";
import {
  chipRects,
  getFanPose,
  placeRects,
  TAB_HEIGHT,
  TABLE_HEIGHT,
  toRectStyle,
} from "@/games/make-24/ui/worlds/world-f/table-layout";
import { useSuits } from "@/games/make-24/ui/worlds/world-f/use-suits";
import {
  getCarryTransform,
  useTableMotion,
} from "@/games/make-24/ui/worlds/world-f/use-table-motion";
import { cn } from "@/lib/utils";

export function TableBoard(props: Make24WorldProps) {
  const { cards, selection, event, stuck, clearing, finished, reducedMotion } =
    props;
  const boardRef = useRef<HTMLDivElement>(null);
  const piles = useSuits(cards, event);
  useFinishWorldClear(props);
  useTableMotion(boardRef, props);

  const usedSuits = finished ? piles[finished.cardIndex]! : [];
  const merged = event?.type === "merged" && !reducedMotion ? event : null;
  const mergedSuits = merged ? piles[merged.secondIndex]! : [];

  return (
    <div
      className="[container-type:inline-size]"
      style={{ width: `min(100cqw, 100cqh * ${100 / TABLE_HEIGHT}, 40rem)` }}
    >
      <div
        ref={boardRef}
        className="relative"
        style={{ height: `${TABLE_HEIGHT}cqw` }}
      >
        <TargetEmbroidery
          litSuits={clearing ? usedSuits : []}
          finished={clearing}
          still={reducedMotion}
        />

        <svg
          viewBox={`0 0 100 ${TABLE_HEIGHT}`}
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 size-full transition-opacity duration-300 motion-reduce:transition-none"
          style={{ opacity: clearing ? 0 : 1 }}
          fill="none"
          stroke={tableColors.feltThread}
          strokeWidth=".6"
          strokeDasharray="1.7 1.1"
        >
          {placeRects.map((rect) => (
            <rect
              key={`${rect.left}-${rect.top}`}
              x={rect.left + 1.6}
              y={rect.top + 1.6}
              width={rect.width - 3.2}
              height={rect.height - 3.2}
              rx="2.4"
            />
          ))}
        </svg>

        {clearing &&
          finished?.card.numbers.map((number, order) => {
            const { rect, degrees } = getFanPose(order);
            const suit = usedSuits[order]!;
            return (
              <div
                key={suit}
                data-fan={order}
                className="absolute"
                style={{
                  ...toRectStyle(rect),
                  transform: `rotate(${degrees}deg)`,
                }}
              >
                <PrintedCard number={number} suit={suit} width={rect.width} />
              </div>
            );
          })}

        {placeRects.map((rect, index) => {
          const card = cards[index];
          if (!card) {
            return null;
          }
          const lifted = selection?.cardIndex === index && !stuck && !clearing;
          return (
            <WorldCardButton
              // biome-ignore lint/suspicious/noArrayIndexKey: 置き場所の番号がそのまま札の場所を表す
              key={index}
              index={index}
              className={cn(
                "absolute rounded-[3cqw] text-[#f3cf6d]",
                (lifted || clearing) && "z-10",
              )}
              style={toRectStyle(rect)}
            >
              <span
                data-place={index}
                className="absolute inset-0"
                style={{
                  transform: clearing ? getCarryTransform(index) : undefined,
                }}
              >
                <span
                  className="absolute inset-0 transition-[translate] duration-100 ease-out motion-reduce:transition-none"
                  style={{ translate: lifted ? "0 -0.8cqw" : "0 0" }}
                >
                  <CardStack
                    card={card}
                    suits={piles[index]!}
                    lifted={lifted}
                    shaded={stuck}
                    spread={clearing}
                  />
                  {lifted && selection.operator && (
                    <span
                      key={selection.operator}
                      className="table-chip-placed absolute right-[1.7cqw] size-[9.8cqw] rounded-full"
                      style={{
                        top: card.expressionText
                          ? `${TAB_HEIGHT + 1.7}cqw`
                          : "1.7cqw",
                        boxShadow: restingShadow,
                      }}
                    >
                      <OperatorChip operator={selection.operator} chosen />
                    </span>
                  )}
                </span>
              </span>
            </WorldCardButton>
          );
        })}

        {merged && (
          <div
            key={merged.id}
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 z-[5]"
          >
            <div
              data-ghost="second"
              className="absolute opacity-0"
              style={toRectStyle(placeRects[merged.secondIndex]!)}
            >
              <CardStack
                card={merged.second}
                suits={mergedSuits.slice(merged.first.numbers.length)}
                lifted={false}
              />
            </div>
            <div
              data-ghost="first"
              className="absolute opacity-0"
              style={toRectStyle(placeRects[merged.firstIndex]!)}
            >
              <CardStack
                card={merged.first}
                suits={mergedSuits.slice(0, merged.first.numbers.length)}
                lifted={false}
              />
            </div>
          </div>
        )}

        {make24Operators.map((operator, index) => {
          const ready = selection !== null && !stuck && !clearing;
          const chosen = ready && selection.operator === operator;
          return (
            <WorldOperatorButton
              key={operator}
              operator={operator}
              className="absolute flex items-center justify-center rounded-[7.3cqw] text-[#f3cf6d]"
              style={toRectStyle(chipRects[index]!)}
            >
              <span
                className="absolute inset-0 transition-opacity duration-100 motion-reduce:transition-none"
                style={{ opacity: ready ? 1 : clearing ? 0 : 0.36 }}
              >
                <ChipSpread operator={operator} chosen={chosen} flat={!ready} />
              </span>
            </WorldOperatorButton>
          );
        })}
      </div>
    </div>
  );
}
