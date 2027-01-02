import { useCallback, useLayoutEffect, useRef, useState } from "react";

import { useReportHowToPlayExampleChange } from "@/components/HowToPlayExamplePanel";
import { useHowToPlayExampleSelection } from "@/components/how-to-play-example-selection";
import { completePlayClearAnimation } from "@/games/play";
import {
  createExampleState,
  dropExampleEnd,
  isExampleChanged,
  pressExampleHole,
  type RopeUntangleExampleState,
  releaseExampleSelection,
} from "@/games/rope-untangle/ui/RopeUntangleHowToPlayDialog/example-state";
import type { RopeUntangleHowToPlayExample } from "@/games/rope-untangle/ui/RopeUntangleHowToPlayDialog/figure-boards";
import { useRopeUntangleSoundEffects } from "@/games/rope-untangle/ui/use-rope-untangle-sound-effects";

export function useTouchableExample(example: RopeUntangleHowToPlayExample) {
  const [state, setState] = useState(() => createExampleState(example));
  // 続けて届く操作を、描き直しを待たずに今の姿へ当てる。
  const stateRef = useRef(state);
  useLayoutEffect(() => {
    stateRef.current = state;
  }, [state]);
  const noticeIdRef = useRef(0);
  const reportChange = useReportHowToPlayExampleChange();

  // 例は解き終える問題ではないので、全部ほどけてもクリア音は鳴らさない。
  useRopeUntangleSoundEffects(state.play.notice, "playing");
  useHowToPlayExampleSelection(
    state.play.selectedHole !== null,
    releaseSelection,
  );

  function operate(
    change: (
      current: RopeUntangleExampleState,
      noticeId: number,
    ) => RopeUntangleExampleState,
  ): void {
    noticeIdRef.current += 1;
    const next = change(stateRef.current, noticeIdRef.current);
    if (next === stateRef.current) {
      return;
    }
    stateRef.current = next;
    setState(next);
    reportChange(isExampleChanged(next));
  }

  function releaseSelection(): void {
    operate((current) => releaseExampleSelection(example, current));
  }

  function pressHole(hole: number): void {
    operate((current, noticeId) =>
      pressExampleHole(example, current, hole, noticeId),
    );
  }

  function dropEnd(fromHole: number, toHole: number | null): void {
    operate((current, noticeId) =>
      dropExampleEnd(example, current, fromHole, toHole, noticeId),
    );
  }

  const completeClearAnimation = useCallback(() => {
    setState((current) => ({
      ...current,
      play: completePlayClearAnimation(current.play),
    }));
  }, []);

  return {
    state,
    pressHole,
    dropEnd,
    releaseSelection,
    completeClearAnimation,
  };
}
