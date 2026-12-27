import type { ShikakuOperation } from "@/games/shikaku/play/shikaku-play-state";
import type { ShikakuRectangle } from "@/games/shikaku/puzzle/board";

type ShikakuStatusAnnouncementProps = {
  operation: ShikakuOperation | null;
  solved: boolean;
};

function describeRectangle(rectangle: ShikakuRectangle | null): string {
  return rectangle === null
    ? "四角"
    : `${rectangle.height}行${rectangle.width}列の四角`;
}

function describeOperation({ type, rectangle }: ShikakuOperation): string {
  switch (type) {
    case "drawn":
      return `${describeRectangle(rectangle)}を引いた。${rectangle?.isFitting === false ? "決まりに反している" : "数字とマスの数が合っている"}`;
    case "removed":
      return `${describeRectangle(rectangle)}を消した`;
    case "undone":
      return "1つ前の盤面に戻した";
    case "restarted":
      return "四角を全部消した";
  }
}

export function ShikakuStatusAnnouncement({
  operation,
  solved,
}: ShikakuStatusAnnouncementProps) {
  return (
    <p role="status" className="sr-only">
      {operation && (
        // 同じ文が続いても読み上げ直されるよう、操作ごとに文の要素を作り直す。
        <span key={operation.id}>
          {solved ? "完成。余りなく切り分けた" : describeOperation(operation)}
        </span>
      )}
    </p>
  );
}
