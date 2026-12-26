import {
  findRefutedTsumeShogiCheck,
  type TsumeShogiPlayedMove,
} from "@/games/tsume-shogi/play/use-tsume-shogi-play";
import type { TsumeShogiSquare } from "@/games/tsume-shogi/puzzle/position";
import type { TsumeShogiSessionPhase } from "@/games/tsume-shogi/session/session";
import { formatTsumeShogiMoveNotation } from "@/games/tsume-shogi/ui/move-notation";
import { SideMark } from "@/games/tsume-shogi/ui/TsumeShogiPlayStatus/SideMark";
import { tsumeShogiToneClassNames } from "@/games/tsume-shogi/ui/tsume-shogi-tone";
import { cn } from "@/lib/utils";

type TsumeShogiPlayStatusProps = {
  plies?: number;
  phase: TsumeShogiSessionPhase;
  shownMoves: readonly TsumeShogiPlayedMove[];
  /** 表示する最初の手でも、直前の手と同じ升なら棋譜を「同」と表記するために使う。 */
  precedingMoveTo: TsumeShogiSquare | null;
  layout?: "stacked" | "row";
};

const layoutClassNames = {
  // 手が増えても初めの行が動かないよう、2行分の高さを保ち、3行目は下へはみ出させる。
  stacked: "h-[2lh] flex-col leading-[1.125rem]",
  row: "h-5 items-center gap-2",
} as const;

export function TsumeShogiPlayStatus({
  plies,
  phase,
  shownMoves,
  precedingMoveTo,
  layout = "stacked",
}: TsumeShogiPlayStatusProps) {
  const wrongCheck = findRefutedTsumeShogiCheck(shownMoves);
  const refutedPlies = phase === "refuted" ? plies : undefined;
  return (
    <p
      role="status"
      className={cn(
        "flex min-w-0 font-medium text-[0.875rem] tabular-nums",
        layoutClassNames[layout],
        tsumeShogiToneClassNames.boardLettering,
      )}
    >
      {shownMoves.map((played, index) => {
        const refutation = wrongCheck !== null && played.side === "defender";
        const notation = formatTsumeShogiMoveNotation(
          played,
          index === 0 ? precedingMoveTo : shownMoves[index - 1]?.move.to,
        );
        return (
          <span
            key={played.side}
            className={cn(
              "flex items-center",
              played === wrongCheck && tsumeShogiToneClassNames.wrongCheckText,
            )}
          >
            <SideMark side={played.side} character={notation.charAt(0)} />
            <span className="relative -top-px whitespace-nowrap">
              {notation.slice(1)}
              {refutation && phase === "attacker" && "で逃れる"}
            </span>
          </span>
        );
      })}
      {refutedPlies !== undefined && (
        <span
          className={cn(
            "relative -top-px whitespace-nowrap",
            tsumeShogiToneClassNames.wrongCheckText,
          )}
        >
          {refutedPlies}手では詰みません
        </span>
      )}
    </p>
  );
}
