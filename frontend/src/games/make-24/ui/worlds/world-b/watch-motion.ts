import { watchColors } from "@/games/make-24/ui/worlds/world-b/watch-colors";
import {
  DIAL_CENTER,
  GEAR_TEETH,
  getPlaceCenter,
  MESH_DISTANCE,
  PINION_TEETH,
  SEATED_SCALE,
} from "@/games/make-24/ui/worlds/world-b/watch-geometry";

const HOURS = 24;
const TOOTH_ANGLE = 360 / GEAR_TEETH;

/** 合わせる動き。噛み合うのは、合わさる音の鳴る約0.12秒。 */
const MERGE_MS = 340;
const MESHED_AT = 0.33;
const TURNED_AT = 0.62;
const JOINED_AT = 0.92;
/** 下に入る歯車の字を消し、上の板の数を刻み直す間。 */
const ENGRAVED_AT = 0.71;

/** クリア。0.7秒で中央に収まり、約1.0秒の仕上げの音で針が走り出す。 */
const SEATED_MS = 700;
const HAND_SET_MS = 880;
const SWEEP_START_MS = 930;
const SWEEP_MS = 1_000;
const SEATED_TURN = 90;

type Element2D = HTMLElement | SVGElement;

function list(root: ParentNode | null, selector: string): Element2D[] {
  return root ? [...root.querySelectorAll<Element2D>(selector)] : [];
}

function turn(
  root: ParentNode | null,
  angles: Keyframe[],
  options: KeyframeAnimationOptions,
): Animation[] {
  return list(root, "[data-teeth]").map((teeth) =>
    teeth.animate(angles, options),
  );
}

function shift(x: number, y: number): string {
  return `translate(${x}cqw, ${y}cqw)`;
}

/** 先に選んだ歯車が寄って噛み合い、互いに回ってから、後の歯車の下へ入って1つに重なる。 */
export function playMerge({
  firstIndex,
  secondIndex,
  firstGhost,
  secondGhost,
  result,
}: {
  firstIndex: number;
  secondIndex: number;
  firstGhost: HTMLElement | null;
  secondGhost: HTMLElement | null;
  result: HTMLElement | null;
}): Animation[] {
  const from = getPlaceCenter(firstIndex);
  const to = getPlaceCenter(secondIndex);
  const x = to.x - from.x;
  const y = to.y - from.y;
  const approach = 1 - MESH_DISTANCE / Math.hypot(x, y);
  const meshed = shift(x * approach, y * approach);
  const options = { duration: MERGE_MS };
  const settled = TOOTH_ANGLE * 2;
  return [
    firstGhost?.animate(
      [
        { transform: "none", opacity: 1, easing: "cubic-bezier(.4,0,.7,1)" },
        { transform: meshed, opacity: 1, offset: MESHED_AT },
        {
          transform: meshed,
          opacity: 1,
          offset: TURNED_AT,
          easing: "cubic-bezier(.4,0,.4,1)",
        },
        { transform: shift(x, y), opacity: 1, offset: JOINED_AT },
        { transform: shift(x, y), opacity: 0, offset: JOINED_AT },
        { transform: shift(x, y), opacity: 0 },
      ],
      options,
    ),
    secondGhost?.animate(
      [
        { scale: "1", opacity: 1 },
        { scale: "1", opacity: 1, offset: TURNED_AT },
        { scale: "0.91", opacity: 1, offset: JOINED_AT },
        { scale: "0.91", opacity: 0, offset: JOINED_AT },
        { scale: "0.91", opacity: 0 },
      ],
      options,
    ),
    // 歯の山と谷を合わせて噛み、互いに逆へ回る。
    ...turn(
      firstGhost,
      [
        { transform: "rotate(0deg)" },
        { transform: `rotate(${TOOTH_ANGLE / 2}deg)`, offset: MESHED_AT },
        {
          transform: `rotate(${TOOTH_ANGLE / 2 + settled}deg)`,
          offset: TURNED_AT,
        },
        { transform: `rotate(${settled + TOOTH_ANGLE}deg)` },
      ],
      options,
    ),
    ...turn(
      secondGhost,
      [
        { transform: "rotate(0deg)" },
        { transform: "rotate(0deg)", offset: MESHED_AT },
        { transform: `rotate(${-settled}deg)`, offset: TURNED_AT },
        { transform: `rotate(${-settled}deg)` },
      ],
      options,
    ),
    ...[firstGhost, secondGhost]
      .flatMap((ghost) => list(ghost, "[data-number],[data-tag]"))
      .map((face) =>
        face.animate(
          [
            { opacity: 1 },
            { opacity: 1, offset: TURNED_AT },
            { opacity: 0, offset: ENGRAVED_AT },
            { opacity: 0 },
          ],
          options,
        ),
      ),
    ...list(secondGhost, "[data-next-number]").map((face) =>
      face.animate(
        [
          { opacity: 0 },
          { opacity: 0, offset: ENGRAVED_AT },
          { opacity: 1, offset: 0.82 },
          { opacity: 1 },
        ],
        options,
      ),
    ),
    result?.animate(
      [
        { opacity: 0 },
        { opacity: 0, offset: JOINED_AT },
        { opacity: 1, offset: JOINED_AT },
        { opacity: 1 },
      ],
      options,
    ),
  ].filter((animation) => animation !== undefined);
}

/** 重なっていた2枚が離れ、元の場所へ戻る。 */
export function playUndo(
  firstIndex: number,
  secondIndex: number,
  first: HTMLElement | null,
): Animation[] {
  const from = getPlaceCenter(secondIndex);
  const to = getPlaceCenter(firstIndex);
  const options = { duration: 240, easing: "cubic-bezier(.3,0,.2,1)" };
  return [
    ...(first
      ? [
          first.animate(
            [
              { transform: shift(from.x - to.x, from.y - to.y) },
              { transform: "none" },
            ],
            options,
          ),
        ]
      : []),
    ...turn(
      first,
      [{ transform: "rotate(60deg)" }, { transform: "rotate(0deg)" }],
      options,
    ),
  ];
}

/** 歯が当たって回らない。 */
export function playJam(gears: (HTMLElement | null)[]): Animation[] {
  return gears.flatMap((gear) =>
    turn(
      gear,
      [
        { transform: "rotate(0deg)" },
        { transform: "rotate(5deg)" },
        { transform: "rotate(-4deg)" },
        { transform: "rotate(2deg)" },
        { transform: "rotate(0deg)" },
      ],
      { duration: 240 },
    ),
  );
}

/** 0で割ろうとした2枚は、噛み合わずに弾き合って戻る。 */
export function playBlocked(
  firstIndex: number,
  secondIndex: number,
  first: HTMLElement | null,
  second: HTMLElement | null,
): Animation[] {
  const from = getPlaceCenter(firstIndex);
  const to = getPlaceCenter(secondIndex);
  const x = to.x - from.x;
  const y = to.y - from.y;
  const distance = Math.hypot(x, y);
  const along = (length: number) =>
    shift((x / distance) * length, (y / distance) * length);
  const options = { duration: 340, easing: "ease-out" };
  return [
    first?.animate(
      [
        { transform: "none" },
        { transform: along(distance - MESH_DISTANCE - 1.5), offset: 0.3 },
        { transform: along(-3.5), offset: 0.6 },
        { transform: "none" },
      ],
      options,
    ),
    second?.animate(
      [
        { transform: "none" },
        { transform: "none", offset: 0.3 },
        { transform: along(3), offset: 0.55 },
        { transform: "none" },
      ],
      options,
    ),
    ...playJam([first, second]),
  ].filter((animation) => animation !== undefined);
}

/** 動きを減らす設定で、割れなかった2枚を少しの間だけ製図の線に替える。 */
export function showRefused(
  drawn: HTMLElement | null,
  gears: (HTMLElement | null)[],
): Animation[] {
  const options = { duration: 800 };
  return [
    drawn?.animate([{ opacity: 1 }, { opacity: 1 }], options),
    ...gears.map((gear) =>
      gear?.animate([{ opacity: 0 }, { opacity: 0 }], options),
    ),
  ].filter((animation) => animation !== undefined);
}

export function playGather(
  gears: ReadonlyMap<number, HTMLElement>,
): Animation[] {
  return [...gears].map(([index, gear]) => {
    const { x, y } = getPlaceCenter(index);
    return gear.animate(
      [
        { transform: shift((DIAL_CENTER - x) * 0.4, (DIAL_CENTER - y) * 0.4) },
        { transform: "none" },
      ],
      { duration: 220, easing: "cubic-bezier(.3,0,.2,1)" },
    );
  });
}

/** 24の歯車が中央に収まり、小歯車と噛み合って回り、針が24時間を一周する。 */
export function playClear(
  board: HTMLElement | null,
  gear: HTMLElement | null,
  finishedIndex: number,
): Animation[] {
  if (!board || !gear) {
    return [];
  }
  const from = getPlaceCenter(finishedIndex);
  const start = shift(from.x - DIAL_CENTER, from.y - DIAL_CENTER);
  const mergeEnd = (MERGE_MS * JOINED_AT) / SEATED_MS;
  const run: KeyframeAnimationOptions = {
    delay: SWEEP_START_MS,
    duration: SWEEP_MS + 260,
    easing: "cubic-bezier(.3,0,.6,1)",
    fill: "both",
  };
  const sweep: KeyframeAnimationOptions = {
    delay: SWEEP_START_MS,
    duration: SWEEP_MS,
    easing: "cubic-bezier(.37,0,.63,1)",
    fill: "both",
  };
  return [
    gear.animate(
      [
        { transform: `${start} scale(1)`, opacity: 0 },
        { transform: `${start} scale(1)`, opacity: 0, offset: mergeEnd },
        {
          transform: `${start} scale(1)`,
          opacity: 1,
          offset: mergeEnd + 0.001,
          easing: "cubic-bezier(.4,0,.3,1)",
        },
        {
          transform: `translate(0, -1cqw) scale(${SEATED_SCALE * 1.08})`,
          opacity: 1,
          offset: 0.88,
          easing: "ease-in",
        },
        { transform: `scale(${SEATED_SCALE})`, opacity: 1 },
      ],
      { duration: SEATED_MS },
    ),
    ...turn(
      gear,
      [
        { transform: "rotate(0deg)" },
        { transform: `rotate(${SEATED_TURN}deg)` },
      ],
      run,
    ),
    ...list(board, "[data-pinion]").map((pinion) =>
      pinion.animate(
        [
          { transform: "rotate(0deg)" },
          {
            transform: `rotate(${(-SEATED_TURN * GEAR_TEETH) / PINION_TEETH}deg)`,
          },
        ],
        run,
      ),
    ),
    ...list(board, "[data-hand]").flatMap((hand) => [
      hand.animate(
        [
          { opacity: 0, scale: "1.25" },
          { opacity: 1, scale: "1" },
        ],
        {
          delay: SEATED_MS + 40,
          duration: HAND_SET_MS - SEATED_MS - 40,
          easing: "ease-in",
          fill: "backwards",
        },
      ),
      hand.animate(
        [{ transform: "rotate(0deg)" }, { transform: "rotate(360deg)" }],
        sweep,
      ),
    ]),
    // 針が通った時刻から、目盛りが青く太く灯る。
    ...list(board, "[data-passed]").map((tick) => {
      const passed = Number(tick.dataset.passed) / HOURS || 1;
      const passedMs =
        SWEEP_START_MS + (SWEEP_MS * Math.acos(1 - 2 * passed)) / Math.PI;
      return tick.animate(
        [
          { opacity: 0, transform: "translate(0, 1.2px)" },
          { opacity: 1, transform: "none" },
        ],
        { delay: passedMs - 40, duration: 110, fill: "backwards" },
      );
    }),
    ...list(board, "[data-goal]").map((goal) =>
      goal.animate([{ fill: watchColors.ink }, { fill: watchColors.ink }], {
        duration: SWEEP_START_MS + SWEEP_MS,
      }),
    ),
  ];
}
