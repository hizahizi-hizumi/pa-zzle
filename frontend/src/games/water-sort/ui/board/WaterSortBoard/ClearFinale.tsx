import {
  type RefObject,
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
} from "react";

import type { WaterSortState } from "@/games/water-sort/puzzle/state";
import {
  CLEAR_FINALE_HOLD_MS,
  CLEAR_FINALE_MARK_BOUNCE_DURATION_MS,
  CLEAR_FINALE_MARK_BOUNCE_EASING,
  CLEAR_FINALE_MARK_WAVE_SLOT_STAGGER_MS,
  CLEAR_FINALE_PUT_AWAY_DURATION_MS,
  CLEAR_FINALE_PUT_AWAY_EASING,
  CLEAR_FINALE_PUT_AWAY_STAGGER_MS,
  CLEAR_FINALE_REDUCED_MOTION_HOLD_MS,
  getClearFinaleMarkWaveStaggerMs,
  getClearFinaleMarkWaveStartMs,
} from "@/games/water-sort/ui/board/clear-finale-timing";
import { playAnimations, prefersReducedMotion } from "@/lib/motion";

type ClearFinaleProps = {
  state: WaterSortState;
  /** state の試験管の添字と同じ順。 */
  bottleRefs: RefObject<Array<HTMLElement | null>>;
  boardAreaRef: RefObject<HTMLElement | null>;
  skippableByTouch: boolean;
  onDone: () => void;
};

/** 空の試験管を片付け、そろった印を下から順に弾ませる。 */
export function ClearFinale({
  state,
  bottleRefs,
  boardAreaRef,
  skippableByTouch,
  onDone,
}: ClearFinaleProps) {
  const [skipAreaTop, setSkipAreaTop] = useState(0);
  const [done, setDone] = useState(false);
  const doneRef = useRef(false);
  const onDoneRef = useRef(onDone);
  useLayoutEffect(() => {
    onDoneRef.current = onDone;
  });

  // 演出が終わるのと触れて飛ばすのが重なっても、一度だけ終える。
  const finish = useCallback(() => {
    if (doneRef.current) {
      return;
    }
    doneRef.current = true;
    setDone(true);
    onDoneRef.current();
  }, []);

  useLayoutEffect(() => {
    setSkipAreaTop(
      Math.max(0, boardAreaRef.current?.getBoundingClientRect().top ?? 0),
    );
  }, [boardAreaRef]);

  useEffect(() => {
    function listBottles(empty: boolean): HTMLElement[] {
      return state.flatMap((contents, bottleIndex) => {
        const element = bottleRefs.current[bottleIndex];
        return (contents.length === 0) === empty && element ? [element] : [];
      });
    }
    const emptyElements = listBottles(true);
    const sealedElements = listBottles(false);
    const waveStartMs = getClearFinaleMarkWaveStartMs(emptyElements.length);
    const waveStaggerMs = getClearFinaleMarkWaveStaggerMs(
      sealedElements.length,
    );
    const hiddenEmpties = prefersReducedMotion()
      ? emptyElements.flatMap((element) => {
          const animation = element.animate?.([{ opacity: 0 }], {
            duration: 0,
            fill: "forwards",
          });
          return animation ? [animation] : [];
        })
      : [];
    const cancel = playAnimations({
      animate() {
        const putAway = emptyElements.flatMap((element, index) => {
          const animation = element.animate?.(
            [
              { transform: "translateY(0)", opacity: 1 },
              { transform: "translateY(-2.5%)", opacity: 1, offset: 0.35 },
              // 上の段でも見出しの文字にかからない高さまで上げる。
              { transform: "translateY(-9%)", opacity: 0 },
            ],
            {
              duration: CLEAR_FINALE_PUT_AWAY_DURATION_MS,
              delay: index * CLEAR_FINALE_PUT_AWAY_STAGGER_MS,
              easing: CLEAR_FINALE_PUT_AWAY_EASING,
              fill: "forwards",
            },
          );
          return animation ? [animation] : [];
        });
        const markBounces = sealedElements.flatMap((element, index) =>
          [...element.querySelectorAll("[data-reagent-mark]")].flatMap(
            (mark, slot) => {
              const animation = mark.animate?.(
                [{ scale: 1 }, { scale: 1.32, offset: 0.4 }, { scale: 1 }],
                {
                  duration: CLEAR_FINALE_MARK_BOUNCE_DURATION_MS,
                  delay:
                    waveStartMs +
                    index * waveStaggerMs +
                    slot * CLEAR_FINALE_MARK_WAVE_SLOT_STAGGER_MS,
                  easing: CLEAR_FINALE_MARK_BOUNCE_EASING,
                },
              );
              return animation ? [animation] : [];
            },
          ),
        );
        return [...putAway, ...markBounces];
      },
      completion: { type: "after-animations", holdMs: CLEAR_FINALE_HOLD_MS },
      reducedMotionHoldMs: CLEAR_FINALE_REDUCED_MOTION_HOLD_MS,
      unanimatedHoldMs: CLEAR_FINALE_REDUCED_MOTION_HOLD_MS,
      onFinished: finish,
    });
    return () => {
      cancel();
      for (const animation of hiddenEmpties) {
        animation.cancel();
      }
    };
  }, [bottleRefs, state, finish]);

  return (
    skippableByTouch &&
    !done && (
      <button
        type="button"
        aria-label="演出を飛ばす"
        data-clear-finale-skip=""
        className="fixed inset-x-0 bottom-0 z-10 cursor-default bg-transparent"
        style={{ top: skipAreaTop }}
        onClick={finish}
      />
    )
  );
}
