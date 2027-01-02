import { wadoKaichinPlaces } from "@/games/wado-kaichin/puzzle/rules";
import { isCoinPlaceHorizontal } from "@/games/wado-kaichin/ui/board/coin-geometry";
import {
  MOTION_EASING,
  playAnimations,
  prefersReducedMotion,
} from "@/lib/motion";

/** 漢字の札が、硬貨の穴に落ちて収まるまで。押した瞬間に鳴る音とずれて見えない長さにする。 */
const KANJI_DROP_MS = 90;
/** 完成した熟語の帯を、漢字の札が収まってから伸ばし始める。 */
export const BANDS_START_MS = KANJI_DROP_MS;
/** 帯を1本ずつ伸ばし始める間隔。クリア音（`assets/sounds/cleared.flac`）の4つの響きの間隔とそろえる。 */
const BAND_INTERVAL_MS = 130;
const BAND_GROWTH_MS = 320;
/** つながった4つの熟語を読む間。 */
const SOLVED_HOLD_MS = 700;

export function playKanjiDrop(tile: HTMLElement | null): () => void {
  if (typeof tile?.animate !== "function" || prefersReducedMotion()) {
    return function cancelNothing() {};
  }
  const drop = tile.animate(
    [{ transform: "scale(1.3)" }, { transform: "scale(1)" }],
    { duration: KANJI_DROP_MS, easing: MOTION_EASING.exit },
  );
  return function cancel() {
    drop.cancel();
  };
}

/** 左・上・右・下の順に、熟語を読む向きへ帯を伸ばす。 */
export function playSolvedCoin(
  coin: HTMLElement | null,
  onFinished: () => void,
): () => void {
  return playAnimations({
    animate() {
      return wadoKaichinPlaces.flatMap((place, index) => {
        const band = coin?.querySelector(`[data-band="${place}"]`);
        if (typeof band?.animate !== "function") {
          return [];
        }
        const closed = isCoinPlaceHorizontal(place) ? "scaleX(0)" : "scaleY(0)";
        return [
          band.animate([{ transform: closed }, { transform: "none" }], {
            duration: BAND_GROWTH_MS,
            delay: BANDS_START_MS + index * BAND_INTERVAL_MS,
            easing: MOTION_EASING.celebrate,
            fill: "backwards",
          }),
        ];
      });
    },
    completion: { type: "after-animations", holdMs: SOLVED_HOLD_MS },
    reducedMotionHoldMs: SOLVED_HOLD_MS + BAND_GROWTH_MS,
    unanimatedHoldMs: SOLVED_HOLD_MS,
    onFinished,
  });
}
