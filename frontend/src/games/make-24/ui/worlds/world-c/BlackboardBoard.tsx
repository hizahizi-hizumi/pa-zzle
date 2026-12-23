import { useRef } from "react";

import {
  make24OperatorSymbols,
  make24Operators,
} from "@/games/make-24/puzzle/operator";
import { useFinishWorldClear } from "@/games/make-24/ui/worlds/use-finish-world-clear";
import { useWorldEventEffect } from "@/games/make-24/ui/worlds/use-world-event-effect";
import { WorldCardButton } from "@/games/make-24/ui/worlds/WorldCardButton";
import { WorldOperatorButton } from "@/games/make-24/ui/worlds/WorldOperatorButton";
import {
  BOARD_HEIGHT,
  CELL_HEIGHT,
  CELL_WIDTH,
  cellCenters,
  getCellCenter,
  liveLoop,
  OPERATOR_HEIGHT,
  OPERATOR_WIDTH,
  operatorCenters,
  TARGET_Y,
  toBoxStyle,
} from "@/games/make-24/ui/worlds/world-c/board-layout";
import { getChalkPaint } from "@/games/make-24/ui/worlds/world-c/ChalkDefs";
import { ChalkStroke } from "@/games/make-24/ui/worlds/world-c/ChalkStroke";
import {
  ChalkText,
  ChalkValue,
} from "@/games/make-24/ui/worlds/world-c/ChalkValue";
import { ClearMark } from "@/games/make-24/ui/worlds/world-c/ClearMark";
import {
  getAngleBetween,
  getJointAngle,
  growTrees,
  locateFirstCells,
  rememberFirstCell,
} from "@/games/make-24/ui/worlds/world-c/calculation-tree";
import {
  animateIn,
  drawStroke,
  pullStroke,
} from "@/games/make-24/ui/worlds/world-c/chalk-motion";
import {
  EraserWipe,
  wipedNumberKeyframes,
  wipedNumberTiming,
} from "@/games/make-24/ui/worlds/world-c/EraserWipe";
import {
  drawLoop,
  type Point,
} from "@/games/make-24/ui/worlds/world-c/hand-strokes";
import {
  getLiveRings,
  LiveNumber,
} from "@/games/make-24/ui/worlds/world-c/LiveNumber";
import type { CalculationTree } from "@/games/make-24/ui/worlds/world-c/tree-types";
import type {
  Make24WorldCard,
  Make24WorldEvent,
  Make24WorldProps,
} from "@/games/make-24/ui/worlds/world-contract";
import { cn } from "@/lib/utils";

/** 合わさる音が鳴る、押してから約120ミリ秒に、線が合流する。 */
const JOIN_MS = 110;

/** 「＝24」の左端。 */
const TARGET_LEFT = 27.5;

const cellViewBox = `${-CELL_WIDTH / 2} ${-CELL_HEIGHT / 2} ${CELL_WIDTH} ${CELL_HEIGHT}`;
const operatorViewBox = `${-OPERATOR_WIDTH / 2} ${-OPERATOR_HEIGHT / 2} ${OPERATOR_WIDTH} ${OPERATOR_HEIGHT}`;

const operatorLoops = make24Operators.map((_, index) =>
  drawLoop({
    halfWidth: 9.9,
    halfHeight: 6.8,
    squareness: 2.5,
    seed: index * 9 + 40,
  }),
);

export function BlackboardBoard(props: Make24WorldProps) {
  const { cards, selection, event, stuck, clearing, finished, reducedMotion } =
    props;
  const layerRef = useRef<SVGSVGElement>(null);
  const overlayRef = useRef<SVGSVGElement>(null);
  const cardRefs = useRef(new Map<number, SVGSVGElement>());

  if (event?.type === "merged") {
    rememberFirstCell(event.result.expression, event.firstIndex);
  }
  const firstCells = locateFirstCells(cards);
  const trees = growTrees(cards, firstCells);

  useFinishWorldClear(props);

  useWorldEventEffect(event, (current) => {
    const stage = {
      layer: layerRef.current,
      overlay: overlayRef.current,
      cards: cardRefs.current,
    };
    const animations = reducedMotion
      ? showEventStill(current, stage)
      : playEvent(current, stage);
    return () => {
      for (const animation of animations) {
        animation.cancel();
      }
    };
  });

  const operatorsReady = selection !== null && !stuck;

  return (
    <div
      className="[container-type:inline-size]"
      style={{ width: `min(100cqw, 100cqh * ${100 / BOARD_HEIGHT}, 40rem)` }}
    >
      <div className="relative" style={{ height: `${BOARD_HEIGHT}cqw` }}>
        <svg
          ref={layerRef}
          role="img"
          aria-label={finished ? "24ができた" : "目標の24"}
          viewBox={`0 0 100 ${BOARD_HEIGHT}`}
          className="pointer-events-none absolute inset-0 size-full overflow-visible"
        >
          <Target stuck={stuck} />
          {trees.map(
            (tree, cell) =>
              tree && (
                <TreeTrace
                  // biome-ignore lint/suspicious/noArrayIndexKey: 置き場所の番号がそのまま木の根元を表す
                  key={cell}
                  tree={tree}
                  root={cell}
                  bright={clearing}
                />
              ),
          )}
        </svg>

        {cellCenters.map((center, index) => {
          const card = cards[index];
          return (
            card && (
              <WorldCardButton
                // biome-ignore lint/suspicious/noArrayIndexKey: 置き場所の番号がそのまま札の場所を表す
                key={index}
                index={index}
                className="absolute rounded-[40%] text-[#f6f4ea] transition-transform duration-100 active:scale-95"
                style={toBoxStyle(center, CELL_WIDTH, CELL_HEIGHT)}
              >
                <svg
                  aria-hidden="true"
                  viewBox={cellViewBox}
                  className="size-full overflow-visible"
                  ref={(element) => {
                    if (element) {
                      cardRefs.current.set(index, element);
                    }
                    return () => {
                      cardRefs.current.delete(index);
                    };
                  }}
                >
                  <LiveNumber
                    card={card}
                    cell={index}
                    joint={getJointAngle(card.expression, index, firstCells)}
                    state={
                      finished
                        ? "finished"
                        : stuck
                          ? "stuck"
                          : selection?.cardIndex === index
                            ? "held"
                            : "ready"
                    }
                  />
                </svg>
              </WorldCardButton>
            )
          );
        })}

        {make24Operators.map((operator, index) => {
          const chosen = selection?.operator === operator;
          return (
            <WorldOperatorButton
              key={operator}
              operator={operator}
              className={cn(
                "absolute rounded-[40%] text-[#f6f4ea] transition duration-150 active:scale-95 motion-reduce:transition-none",
                clearing && "opacity-0",
              )}
              style={toBoxStyle(
                operatorCenters[index] ?? { x: 0, y: 0 },
                OPERATOR_WIDTH,
                OPERATOR_HEIGHT,
              )}
            >
              <svg
                aria-hidden="true"
                viewBox={operatorViewBox}
                className="size-full overflow-visible"
              >
                {operatorsReady && (
                  <>
                    {chosen && (
                      <path
                        d={operatorLoops[index]}
                        fill={getChalkPaint("pink", "dust")}
                        opacity={0.3}
                      />
                    )}
                    <ChalkStroke
                      path={operatorLoops[index] ?? ""}
                      color={chosen ? "pink" : "white"}
                      width={chosen ? 1.05 : 0.6}
                      opacity={chosen ? 1 : 0.8}
                    />
                  </>
                )}
                <g opacity={operatorsReady ? 1 : 0.4}>
                  <ChalkText
                    text={make24OperatorSymbols[operator]}
                    x={0}
                    y={0}
                    height={12.5}
                    color="white"
                    weight={0.13}
                  />
                </g>
              </svg>
            </WorldOperatorButton>
          );
        })}

        {event?.type === "undone" && !reducedMotion && (
          <div
            key={event.id}
            aria-hidden="true"
            className="pointer-events-none absolute inset-0"
          >
            <EraserWipe cell={event.secondIndex}>
              <svg viewBox={cellViewBox} className="size-full overflow-visible">
                <LiveNumber
                  card={event.undone}
                  cell={event.secondIndex}
                  joint={getAngleBetween(event.secondIndex, event.firstIndex)}
                  state="ready"
                />
              </svg>
            </EraserWipe>
          </div>
        )}

        <svg
          ref={overlayRef}
          aria-hidden="true"
          viewBox={`0 0 100 ${BOARD_HEIGHT}`}
          className="pointer-events-none absolute inset-0 size-full overflow-visible"
        >
          {event?.type === "merged" && !reducedMotion && (
            <MergingRings key={event.id} event={event} />
          )}
          {event?.type === "divided-by-zero" && (
            <RefusedLine
              key={event.id}
              from={event.firstIndex}
              to={event.secondIndex}
            />
          )}
          {clearing && finished && (
            <ClearMark
              cell={finished.cardIndex}
              expressionText={finished.card.expressionText ?? ""}
              tree={trees[finished.cardIndex] ?? { numbers: [], lines: [] }}
              reducedMotion={reducedMotion}
              layerRef={layerRef}
            />
          )}
        </svg>
      </div>
    </div>
  );
}

function Target({ stuck }: { stuck: boolean }) {
  return (
    <g data-part="target" style={{ transformOrigin: `50px ${TARGET_Y}px` }}>
      <ChalkText
        text="="
        x={TARGET_LEFT + 5}
        y={TARGET_Y}
        height={15}
        color="yellow"
        weight={0.14}
      />
      <ChalkText
        text="24"
        x={TARGET_LEFT + 30}
        y={TARGET_Y}
        height={17.5}
        color="yellow"
        weight={0.135}
      />
      {stuck && (
        // 「＝」に斜線を足して「≠」にする。
        <ChalkStroke
          path={`M${TARGET_LEFT + 1.5} ${TARGET_Y + 6.5}C${TARGET_LEFT + 3.5} ${TARGET_Y + 2} ${TARGET_LEFT + 6} ${TARGET_Y - 3} ${TARGET_LEFT + 8.5} ${TARGET_Y - 6.5}`}
          color="white"
          width={1.5}
        />
      )}
    </g>
  );
}

type TreeTraceProps = {
  tree: CalculationTree;
  root: number;
  bright: boolean;
};

/** 使った数の跡。囲みを消して小さく薄くし、線だけでつなぐので、囲みのある「今使える数」と紛れない。 */
function TreeTrace({ tree, root, bright }: TreeTraceProps) {
  const lastStep = Math.max(...tree.lines.map(({ step }) => step));
  return (
    <>
      {tree.numbers
        .filter(({ role }) => role === "first")
        .map(({ key, center: { x, y } }) => (
          <path
            key={key}
            d={`M${x - 11} ${y - 7}L${x + 12} ${y - 9}L${x - 12} ${y + 1}L${x + 12} ${y - 1}L${x - 10} ${y + 9}L${x + 9} ${y + 8}`}
            fill="none"
            strokeLinecap="round"
            strokeLinejoin="round"
            stroke={getChalkPaint("white", "core")}
            strokeWidth={9}
            opacity={0.055}
          />
        ))}
      {tree.lines.map(({ key, path, step, role, sign }) => (
        <g
          key={key}
          data-part={step === lastStep ? `line-${root}-${role}` : undefined}
        >
          <ChalkStroke path={path} color="white" width={0.75} opacity={0.62} />
          {sign && (
            <g data-used-step={step} opacity={bright ? 1 : 0.62}>
              <ChalkText
                text={sign.text}
                x={sign.center.x}
                y={sign.center.y}
                height={5.4}
                color="white"
              />
            </g>
          )}
        </g>
      ))}
      {tree.numbers.map(({ key, value, center, height, step, role }) => (
        <g
          key={key}
          data-part={step === lastStep ? `used-${root}-${role}` : undefined}
          data-used-step={step}
          opacity={bright ? 1 : 0.45}
          style={{ transformOrigin: `${center.x}px ${center.y}px` }}
        >
          <ChalkValue
            value={value}
            x={center.x}
            y={center.y}
            height={height}
            maxWidth={role === "first" ? 22 : 9}
            color="white"
          />
        </g>
      ))}
    </>
  );
}

/** 割れなかった姿を見せておく長さ。次の操作は待たせない。 */
const REFUSED_MS = 900;
const REFUSED_OPACITY = 0.4;

type DividedByZeroEvent = Extract<
  Make24WorldEvent,
  { type: "divided-by-zero" }
>;

/** 割れなかった2つの数の間の線。「≠」と同じ斜線で、つながらないことを示す。 */
function RefusedLine({ from, to }: { from: number; to: number }) {
  const start = getCellCenter(from);
  const end = getCellCenter(to);
  const middle = { x: (start.x + end.x) / 2, y: (start.y + end.y) / 2 };
  const length = Math.hypot(end.x - start.x, end.y - start.y);
  const along = {
    x: (end.x - start.x) / length,
    y: (end.y - start.y) / length,
  };
  const at = (forward: number, aside: number) =>
    `${middle.x + along.x * forward - along.y * aside} ${middle.y + along.y * forward + along.x * aside}`;
  // どの向きの線でも、斜線は「≠」と同じ右上がりにする。
  const lean = start.x === end.x ? { x: 5.5, y: -2.4 } : { x: 2.4, y: -5.5 };
  const reach = length / 2 - (start.x === end.x ? 15.6 : 19.8);
  return (
    <g data-part="refused" opacity={0}>
      <ChalkStroke
        path={`M${at(-reach, 0)}L${at(-1.6, 0.4)}M${at(1.6, -0.4)}L${at(reach, 0)}`}
        color="pink"
        width={1.3}
      />
      <g data-part="refused-slash">
        <ChalkStroke
          path={`M${middle.x - lean.x} ${middle.y - lean.y}Q${middle.x - 0.6} ${middle.y - 0.6} ${middle.x + lean.x} ${middle.y + lean.y}`}
          color="white"
          width={1.5}
        />
      </g>
    </g>
  );
}

type MergedEvent = Extract<Make24WorldEvent, { type: "merged" }>;

const dustOffsets: readonly Point[] = [
  { x: -9, y: 7 },
  { x: -6, y: 12 },
  { x: -3, y: 8 },
  { x: 1, y: 14 },
  { x: 4, y: 9 },
  { x: 7, y: 12 },
  { x: 10, y: 6 },
];

/** 2つの囲みがほどけて線に吸い込まれる途中の絵。動きが終わると見えない。 */
function MergingRings({ event }: { event: MergedEvent }) {
  const { firstIndex, secondIndex, first, second } = event;
  const towardResult = getAngleBetween(firstIndex, secondIndex);
  const towardFirst = getAngleBetween(secondIndex, firstIndex);
  const contact = getContactPoint(firstIndex, secondIndex);
  const renderRings = (
    card: Make24WorldCard,
    cell: number,
    joint: number,
    role: "first" | "second",
  ) => {
    const center = getCellCenter(cell);
    return (
      <g
        data-part={`unwind-${role}`}
        transform={`translate(${center.x} ${center.y})`}
      >
        {getLiveRings(cell, card.numbers.length, joint).map((path) => (
          <path
            key={path}
            d={path}
            pathLength={1}
            fill="none"
            stroke={getChalkPaint(role === "first" ? "pink" : "white", "core")}
            strokeWidth={0.9}
            strokeLinecap="round"
            opacity={0}
          />
        ))}
      </g>
    );
  };
  return (
    <>
      {renderRings(first, firstIndex, towardResult, "first")}
      {renderRings(second, secondIndex, towardFirst, "second")}
      {dustOffsets.map((offset, index) => (
        <circle
          key={offset.x}
          data-part="dust"
          cx={contact.x + offset.x * 0.35}
          cy={contact.y}
          r={0.35 + (index % 3) * 0.14}
          fill="#f6f4ea"
          opacity={0}
        />
      ))}
    </>
  );
}

function getContactPoint(firstIndex: number, secondIndex: number): Point {
  const from = getCellCenter(firstIndex);
  const to = getCellCenter(secondIndex);
  const angle = getAngleBetween(secondIndex, firstIndex);
  return {
    x: from.x === to.x ? to.x : to.x + Math.cos(angle) * liveLoop.halfWidth,
    y: from.y === to.y ? to.y : to.y + Math.sin(angle) * liveLoop.halfHeight,
  };
}

type EventStage = {
  layer: SVGSVGElement | null;
  overlay: SVGSVGElement | null;
  cards: ReadonlyMap<number, SVGSVGElement>;
};

function playEvent(
  event: Make24WorldEvent,
  { layer, overlay, cards }: EventStage,
): Animation[] {
  switch (event.type) {
    case "merged":
      return playMerge(event, layer, overlay, cards.get(event.secondIndex));
    case "undone": {
      const second = cards.get(event.secondIndex);
      const first = cards.get(event.firstIndex);
      return [
        second?.animate(wipedNumberKeyframes, wipedNumberTiming),
        first?.animate(
          [
            { opacity: 0.45, scale: "0.7" },
            { opacity: 1, scale: "1" },
          ],
          { duration: 200, easing: "ease-out" },
        ),
      ].filter((animation) => animation !== undefined);
    }
    case "restarted":
      return [...cards.values()].map((card) =>
        card.animate(wipedNumberKeyframes, wipedNumberTiming),
      );
    case "divided-by-zero":
      return playRefusedDivision(event, overlay, cards);
    case "refused":
      return [...cards.values()].flatMap((card) =>
        card
          ? [
              card.animate(
                [
                  { translate: "0" },
                  { translate: "-2.5% 0" },
                  { translate: "2.5% 0" },
                  { translate: "-1.5% 0" },
                  { translate: "0" },
                ],
                { duration: 240, easing: "ease-out" },
              ),
            ]
          : [],
      );
  }
}

/** 動きを減らす設定で、割れなかったことを、線が切れて2つの数が薄くなった姿だけで示す。 */
function showEventStill(
  event: Make24WorldEvent,
  { overlay, cards }: EventStage,
): Animation[] {
  if (event.type !== "divided-by-zero") {
    return [];
  }
  const timing = { duration: REFUSED_MS };
  const line = overlay?.querySelector("[data-part=refused]");
  return [
    line?.animate([{ opacity: 1 }, { opacity: 1 }], timing),
    ...[event.firstIndex, event.secondIndex].map((cell) =>
      cards
        .get(cell)
        ?.animate(
          [{ opacity: REFUSED_OPACITY }, { opacity: REFUSED_OPACITY }],
          timing,
        ),
    ),
  ].filter((animation) => animation !== undefined);
}

/** 2つの数が寄ろうとして弾かれ、間の線が切れる。色が薄れるのは、押せない記号と同じ「使えない」姿。 */
function playRefusedDivision(
  { firstIndex, secondIndex }: DividedByZeroEvent,
  overlay: SVGSVGElement | null,
  cards: EventStage["cards"],
): Animation[] {
  const animations: Animation[] = [];
  const from = getCellCenter(firstIndex);
  const to = getCellCenter(secondIndex);
  const length = Math.hypot(to.x - from.x, to.y - from.y);
  for (const [cell, direction] of [
    [firstIndex, 1],
    [secondIndex, -1],
  ] as const) {
    const card = cards.get(cell);
    const shift = (amount: number) =>
      `${((to.x - from.x) / length) * amount * direction}cqw ${((to.y - from.y) / length) * amount * direction}cqw`;
    if (card) {
      animations.push(
        card.animate(
          [
            { translate: "0 0" },
            { translate: shift(3.4), offset: 0.22, easing: "ease-out" },
            { translate: shift(-3), offset: 0.45 },
            { translate: shift(1.6), offset: 0.66 },
            { translate: shift(-0.8), offset: 0.84 },
            { translate: "0 0" },
          ],
          { duration: 460, easing: "ease-in-out" },
        ),
        card.animate(
          [
            { opacity: 1 },
            { opacity: REFUSED_OPACITY, offset: 0.14 },
            { opacity: REFUSED_OPACITY, offset: 0.7 },
            { opacity: 1 },
          ],
          { duration: REFUSED_MS },
        ),
      );
    }
  }
  const line = overlay?.querySelector("[data-part=refused]");
  if (line) {
    animations.push(
      line.animate(
        [
          { opacity: 0 },
          { opacity: 1, offset: 0.1 },
          { opacity: 1, offset: 0.75 },
          { opacity: 0 },
        ],
        { duration: REFUSED_MS },
      ),
    );
    for (const slash of line.querySelectorAll("[data-part=refused-slash]")) {
      animations.push(...drawStroke(slash, { delay: 90, duration: 120 }));
    }
  }
  return animations;
}

function playMerge(
  { secondIndex }: MergedEvent,
  layer: SVGSVGElement | null,
  overlay: SVGSVGElement | null,
  result: SVGSVGElement | undefined,
): Animation[] {
  const animations: Animation[] = [];
  const find = (root: Element | null | undefined, part: string) => [
    ...(root?.querySelectorAll(`[data-part="${part}"]`) ?? []),
  ];
  for (const role of ["first", "second"] as const) {
    for (const ring of find(overlay, `unwind-${role}`)) {
      animations.push(...pullStroke(ring, { duration: JOIN_MS + 30 }));
    }
    for (const line of find(layer, `line-${secondIndex}-${role}`)) {
      animations.push(
        ...drawStroke(line, {
          delay: role === "first" ? 0 : 40,
          duration: JOIN_MS - (role === "first" ? 0 : 40),
          easing: "ease-in",
        }),
      );
    }
  }
  const from = getCellCenter(secondIndex);
  for (const used of find(layer, `used-${secondIndex}-first`)) {
    animations.push(
      animateIn(
        used,
        [
          { scale: "1.76", opacity: 1 },
          { scale: "1", opacity: 0.45 },
        ],
        { duration: 180 },
      ),
    );
  }
  for (const used of find(layer, `used-${secondIndex}-second`)) {
    const [x = 0, y = 0] = getComputedStyle(used)
      .transformOrigin.split(" ")
      .map(Number.parseFloat);
    animations.push(
      animateIn(
        used,
        [
          {
            transform: `translate(${from.x - x}px, ${from.y - y}px) scale(2.3)`,
            opacity: 1,
          },
          { transform: "translate(0, 0) scale(1)", opacity: 0.45 },
        ],
        { duration: 150 },
      ),
    );
  }
  for (let ring = 0; ring < 4; ring += 1) {
    for (const group of find(result, `ring-${ring}`)) {
      animations.push(
        ...drawStroke(group, { delay: JOIN_MS - 10, duration: 200 }),
      );
    }
  }
  for (const part of find(result, "rub")) {
    animations.push(
      animateIn(part, [{ opacity: 0 }, { opacity: 0.3 }], {
        delay: JOIN_MS + 60,
        duration: 120,
      }),
    );
  }
  for (const part of find(result, "value")) {
    animations.push(
      animateIn(
        part,
        [
          { opacity: 0, scale: "0.5" },
          { opacity: 1, scale: "1.14", offset: 0.55 },
          { opacity: 1, scale: "1" },
        ],
        { delay: JOIN_MS - 10, duration: 210 },
      ),
    );
  }
  for (const part of find(result, "formula")) {
    animations.push(
      animateIn(part, [{ opacity: 0 }, { opacity: 1 }], {
        delay: JOIN_MS + 50,
        duration: 140,
      }),
    );
  }
  for (const [index, dust] of find(overlay, "dust").entries()) {
    const offset = dustOffsets[index];
    if (offset) {
      animations.push(
        dust.animate(
          [
            { transform: "translate(0, 0)", opacity: 0.9 },
            {
              transform: `translate(${offset.x * 0.6}px, ${offset.y}px)`,
              opacity: 0,
            },
          ],
          { delay: JOIN_MS, duration: 380, easing: "ease-in" },
        ),
      );
    }
  }
  return animations;
}
