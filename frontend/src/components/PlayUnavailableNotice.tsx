import { Link } from "react-router";

import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import type { Path } from "@/router";

type GameHomePath = Exclude<
  Extract<Path, `/puzzles/${string}`>,
  `${string}/:${string}`
>;

type PlayUnavailableNoticeProps = {
  title: string;
  onReload?: () => void;
  backTo: GameHomePath;
};

export function PlayUnavailableNotice({
  title,
  onReload,
  backTo,
}: PlayUnavailableNoticeProps) {
  return (
    <div className="mx-auto max-w-xl">
      <Alert>
        <AlertTitle>{title}</AlertTitle>
        <AlertDescription>
          <div className="mt-2 flex flex-wrap gap-2">
            {onReload && (
              <Button type="button" onClick={onReload}>
                再読み込み
              </Button>
            )}
            <Button asChild variant={onReload ? "outline" : "default"}>
              <Link to={backTo}>問題選択へ戻る</Link>
            </Button>
          </div>
        </AlertDescription>
      </Alert>
    </div>
  );
}
