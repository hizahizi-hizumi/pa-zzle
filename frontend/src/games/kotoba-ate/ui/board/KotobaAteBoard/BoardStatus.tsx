import {
  clearedSurroundingsClassName,
  markClearPart,
} from "@/games/kotoba-ate/ui/board/clear/clear-parts";
import { kanaAppearClassName } from "@/games/kotoba-ate/ui/board/kana-change-motion";
import { cn } from "@/lib/utils";

type BoardStatusProps = {
  guessesLeft: number;
  notice: string | null;
  /** 同じ文の知らせが続いても、出し直したと分かるようにする目印。 */
  noticeId: number | null;
  cleared: boolean;
};

export function BoardStatus({
  guessesLeft,
  notice,
  noticeId,
  cleared,
}: BoardStatusProps) {
  return (
    <p
      role="status"
      aria-label="お知らせ"
      {...markClearPart("surroundings")}
      className={cn(
        "grid h-(--status-height) shrink-0 place-items-center whitespace-nowrap text-(--kotoba-meta) text-[0.9375rem] tabular-nums leading-none",
        cleared && clearedSurroundingsClassName,
      )}
    >
      {notice === null ? (
        `あと${guessesLeft}回`
      ) : (
        <span
          key={noticeId}
          className={cn(
            "rounded-full bg-(--kotoba-submit) px-3.5 py-1.5 font-bold text-(--kotoba-on-known)",
            kanaAppearClassName,
          )}
        >
          {notice}
        </span>
      )}
    </p>
  );
}
