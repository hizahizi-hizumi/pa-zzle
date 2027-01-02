import { useCallback, useLayoutEffect, useRef, useState } from "react";

import { useReportHowToPlayExampleChange } from "@/components/HowToPlayExamplePanel";
import { useHowToPlayExampleSelection } from "@/components/how-to-play-example-selection";
import { completePlayClearAnimation } from "@/games/play";
import {
  dropPlayEnd,
  pressPlayHole,
  type RopeUntangleBoardPlayState,
  releasePlaySelection,
} from "@/games/rope-untangle/play/board-play-state";
import { isSameRopeArrangement } from "@/games/rope-untangle/puzzle/rules";
import { createRopeUntangleSession } from "@/games/rope-untangle/session/session";
import type { RopeUntangleHowToPlayExample } from "@/games/rope-untangle/ui/RopeUntangleHowToPlayDialog/figure-boards";
import { useRopeUntangleSoundEffects } from "@/games/rope-untangle/ui/use-rope-untangle-sound-effects";

type ExampleState = {
  play: RopeUntangleBoardPlayState;
  /** 手がかりのとおりに押した数。手がかりから外れたら `null`。 */
  followedHintCount: number | null;
};

function createExampleState({
  figure: { board, ropes },
}: RopeUntangleHowToPlayExample): ExampleState {
  return {
    play: {
      // 例は時間を数えないので、始めた時刻を使わない。
      session: createRopeUntangleSession({ board, initialRopes: ropes }, 0),
      progress: "playing",
      selectedHole: null,
      notice: null,
    },
    followedHintCount: 0,
  };
}

function isStartArrangement({
  session,
  selectedHole,
}: RopeUntangleBoardPlayState): boolean {
  return (
    selectedHole === null &&
    isSameRopeArrangement(session.puzzleState, session.problem.initialRopes)
  );
}

/** 手がかりから外れても、始めの盤に戻ったら、また始めから出す。 */
function countFollowedHints(
  { hint }: RopeUntangleHowToPlayExample,
  count: number | null,
  pressedHoles: readonly number[],
  play: RopeUntangleBoardPlayState,
): number | null {
  const followed =
    hint.gesture === "press" &&
    count !== null &&
    pressedHoles.every((hole, index) => hint.holes[count + index] === hole)
      ? count + pressedHoles.length
      : null;
  return followed === null && isStartArrangement(play) ? 0 : followed;
}

export function useTouchableExample(example: RopeUntangleHowToPlayExample) {
  const [state, setState] = useState(() => createExampleState(example));
  // 続けて届く操作を、描き直しを待たずに今の姿へ当てる。
  const stateRef = useRef(state);
  useLayoutEffect(() => {
    stateRef.current = state;
  }, [state]);
  const noticeIdRef = useRef(0);
  const reportChange = useReportHowToPlayExampleChange();
  const { play, followedHintCount } = state;

  // 例は解き終える問題ではないので、全部ほどけてもクリア音は鳴らさない。
  useRopeUntangleSoundEffects(play.notice, "playing");
  useHowToPlayExampleSelection(play.selectedHole !== null, releaseSelection);

  function update(next: ExampleState): void {
    stateRef.current = next;
    setState(next);
    reportChange(
      next.followedHintCount !== 0 || !isStartArrangement(next.play),
    );
  }

  /** 手がかりのとおりに選んだ端の選びを外したら、手がかりをその端へ戻す。 */
  function deselect(current: ExampleState): ExampleState {
    const { selectedHole } = current.play;
    const count = current.followedHintCount;
    const play = releasePlaySelection(current.play);
    const isHinted =
      example.hint.gesture === "press" &&
      count !== null &&
      example.hint.holes[count - 1] === selectedHole;
    return {
      play,
      followedHintCount: isHinted
        ? count - 1
        : isStartArrangement(play)
          ? 0
          : count,
    };
  }

  function releaseSelection(): void {
    const current = stateRef.current;
    if (current.play.selectedHole !== null) {
      update(deselect(current));
    }
  }

  function pressHole(hole: number): void {
    const current = stateRef.current;
    if (hole === current.play.selectedHole) {
      releaseSelection();
      return;
    }
    noticeIdRef.current += 1;
    const play = pressPlayHole(current.play, hole, 0, noticeIdRef.current);
    if (play === current.play) {
      return;
    }
    update({
      play,
      followedHintCount: countFollowedHints(
        example,
        current.followedHintCount,
        [hole],
        play,
      ),
    });
  }

  function dropEnd(fromHole: number, toHole: number | null): void {
    const current = stateRef.current;
    noticeIdRef.current += 1;
    const play = dropPlayEnd(
      current.play,
      fromHole,
      toHole,
      0,
      noticeIdRef.current,
    );
    if (play.session === current.play.session) {
      update({ ...deselect(current), play });
      return;
    }
    const isSelected = current.play.selectedHole === fromHole;
    update({
      play,
      followedHintCount: countFollowedHints(
        example,
        current.followedHintCount,
        isSelected ? [toHole!] : [fromHole, toHole!],
        play,
      ),
    });
  }

  const completeClearAnimation = useCallback(() => {
    setState((current) => ({
      ...current,
      play: completePlayClearAnimation(current.play),
    }));
  }, []);

  return {
    play,
    followedHintCount,
    pressHole,
    dropEnd,
    releaseSelection,
    completeClearAnimation,
  };
}
