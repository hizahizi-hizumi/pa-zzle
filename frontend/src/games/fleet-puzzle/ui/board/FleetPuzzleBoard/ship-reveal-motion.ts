import type { FleetPuzzleOperation } from "@/games/fleet-puzzle/play/operation";
import type { FleetPuzzleShipDecision } from "@/games/fleet-puzzle/play/ship-decision";
import { listFleetPuzzleLineCells } from "@/games/fleet-puzzle/puzzle/board";
import { getMistClearedMs } from "@/games/fleet-puzzle/ui/board/FleetPuzzleBoard/mist-clearing";
import { MOTION_EASING } from "@/lib/motion";

/** 霧の影から船の姿へ替わる境い目が、船の端から端まで進む時間。長い船も1マスの船も同じにする。 */
const SHIP_REVEAL_DURATION_MS = 280;
/** 境い目を、船の端から端まで同じ速さで進める。 */
const SHIP_REVEAL_EASING = "linear";
const SHIP_WAVE_DELAY_MS = 110;
const SHIP_WAVE_DURATION_MS = 340;

type ShipCells = readonly number[];

/** 影を切り抜く形の、始めと終わり。盤面の絵と同じ大きさの箱に対する割合で表す。 */
type ShipRevealClip = { from: string; to: string };

function formatPercent(cells: number, size: number): string {
  return `${(cells / size) * 100}%`;
}

/** 続いた船は端から端へ、1マスの船はまわりから中心へ、影の残る所を狭める。 */
export function getShipRevealClip(
  size: number,
  ship: ShipCells,
): ShipRevealClip {
  const [first = 0, second] = ship;
  const last = ship.at(-1) ?? first;
  const column = first % size;
  const row = Math.floor(first / size);
  if (second === undefined) {
    const center = `${formatPercent(column + 0.5, size)} ${formatPercent(row + 0.5, size)}`;
    return {
      from: `circle(${formatPercent(0.5, size)} at ${center})`,
      to: `circle(0% at ${center})`,
    };
  }
  return second === first + 1
    ? {
        from: `inset(0% 0% 0% ${formatPercent(column, size)})`,
        to: `inset(0% 0% 0% ${formatPercent((last % size) + 1, size)})`,
      }
    : {
        from: `inset(${formatPercent(row, size)} 0% 0% 0%)`,
        to: `inset(${formatPercent(Math.floor(last / size) + 1, size)} 0% 0% 0%)`,
      };
}

/**
 * 波を広げ始めるまでの時間。同じ瞬間に数字を押して、行や列の霧がその船の所を晴れていくなら、
 * 霧に埋もれないよう、船の両どなりまで晴れ終えてから広げる。
 */
export function getShipWaveDelayMs(
  size: number,
  ship: ShipCells,
  decision: FleetPuzzleShipDecision,
  operation: FleetPuzzleOperation | null,
): number {
  if (
    operation?.type !== "line-filled" ||
    operation.id !== decision.operationId
  ) {
    return SHIP_WAVE_DELAY_MS;
  }
  const lineCells = listFleetPuzzleLineCells(size, operation.line);
  const lastOrder = lineCells.findLastIndex((cellIndex) =>
    ship.includes(cellIndex),
  );
  return lastOrder < 0
    ? SHIP_WAVE_DELAY_MS
    : getMistClearedMs(Math.min(lastOrder + 1, size - 1));
}

/** 波が広がり切り、薄れ始める時点。 */
const SHIP_WAVE_SPREAD_OFFSET = 0.55;

/** 決まった船の霧の影を、切り抜きを端から狭めて消し、船のまわりに波を1回だけ広げる。 */
export function animateShipReveal(container: HTMLElement): void {
  for (const shadow of container.querySelectorAll<SVGElement>(
    '[data-motion="ship-reveal"]',
  )) {
    const { clipFrom = "none", clipTo = "none" } = shadow.dataset;
    shadow.animate?.(
      [
        { opacity: 1, clipPath: clipFrom },
        { opacity: 1, clipPath: clipTo },
      ],
      { duration: SHIP_REVEAL_DURATION_MS, easing: SHIP_REVEAL_EASING },
    );
  }
  for (const wave of container.querySelectorAll<SVGElement>(
    '[data-motion="ship-wave"]',
  )) {
    const spread = `scale(${wave.dataset.waveScale})`;
    wave.animate?.(
      [
        { opacity: 1, transform: "scale(1, 1)" },
        { opacity: 1, transform: spread, offset: SHIP_WAVE_SPREAD_OFFSET },
        { opacity: 0, transform: spread },
      ],
      {
        duration: SHIP_WAVE_DURATION_MS,
        delay: Number(wave.dataset.waveDelay ?? 0),
        easing: MOTION_EASING.enter,
      },
    );
  }
}

export const _private = { SHIP_WAVE_DELAY_MS };
