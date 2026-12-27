import {
  clearedSurroundingsClassName,
  markClearPart,
} from "@/games/kotoba-ate/ui/board/clear/clear-parts";
import { kanaAppearClassName } from "@/games/kotoba-ate/ui/board/kana-change-motion";
import { cn } from "@/lib/utils";

type BoardStatusProps = {
  guessesLeft: number;
  showsGuessesLeft: boolean;
  notice: string | null;
  /** 同じ文の知らせが続いても、出し直したと分かるようにする目印。 */
  noticeId: number | null;
  cleared: boolean;
};

export function BoardStatus({
  guessesLeft,
  showsGuessesLeft,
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
        // 下のキーとの間が空くよう、上の余りより少し広く取り、場所の決まらない文字のすぐ下に出す。
        "flex min-h-(--status-height) flex-[1_1_var(--status-extra-height)] items-start whitespace-nowrap text-play-given leading-4 *:mt-1.5 lg:landscape:*:mt-2.5",
        notice === null ? "font-medium" : "font-bold",
        guessesLeft === 0 ? "text-[1.0625rem]" : "text-[0.9375rem]",
        cleared && clearedSurroundingsClassName,
      )}
    >
      <span
        key={noticeId}
        className={cn(
          notice !== null && kanaAppearClassName,
          // 残りの回数は「決定」の中に見せるので、ここでは読み上げだけにする。
          notice === null && !showsGuessesLeft && "sr-only",
        )}
      >
        {notice ?? `あと${guessesLeft}回`}
      </span>
    </p>
  );
}
