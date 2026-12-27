import { useMemo } from "react";

import type { TsumeShogiSession } from "@/games/tsume-shogi/session/session";
import {
  getTsumeShogiExampleView,
  type TsumeShogiExampleView,
} from "@/games/tsume-shogi/ui/TsumeShogiHowToPlayDialog/example-board";

export function useTsumeShogiExampleView(
  session: TsumeShogiSession,
): TsumeShogiExampleView {
  const lastTurn = session.turns.at(-1);
  const { defenderReplyPending } = session;
  const view = useMemo(() => getTsumeShogiExampleView(session), [session]);
  // 最後の手の組が同じ間は、升の着地演出を再開させないため参照を保つ。
  // biome-ignore lint/correctness/useExhaustiveDependencies: 見せる手は最後の手の組と応手を待つかだけで決まるので、駒を選ぶ・弾かれるなどで session が替わっても作り直さない
  const shownMoves = useMemo(
    () => view.shownMoves,
    [lastTurn, defenderReplyPending],
  );
  return useMemo(() => ({ ...view, shownMoves }), [view, shownMoves]);
}
