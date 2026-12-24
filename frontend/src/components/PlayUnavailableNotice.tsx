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
  recoverableByReload?: boolean;
  backTo: GameHomePath;
};

export function PlayUnavailableNotice({
  title,
  recoverableByReload = false,
  backTo,
}: PlayUnavailableNoticeProps) {
  return (
    <div className="mx-auto max-w-xl">
      <Alert>
        <AlertTitle>{title}</AlertTitle>
        <AlertDescription>
          <div className="mt-2 flex flex-wrap gap-2">
            {recoverableByReload && (
              <Button type="button" onClick={() => window.location.reload()}>
                再読み込み
              </Button>
            )}
            <Button
              asChild
              variant={recoverableByReload ? "outline" : "default"}
            >
              <Link to={backTo}>問題選択へ戻る</Link>
            </Button>
          </div>
        </AlertDescription>
      </Alert>
    </div>
  );
}
