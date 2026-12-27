import { tsumeShogiCatalogEntry } from "@/app/game-integration/tsume-shogi/tsume-shogi-catalog-entry";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Link } from "@/router";

export function ProblemPoolLoadingNotice() {
  return (
    // すぐ読み込めたときに一瞬だけ出て消えないよう、待たせてから出す。
    <div className="mx-auto max-w-xl animate-in fade-in fill-mode-backwards delay-(--duration-slow) duration-(--duration-normal) ease-enter motion-reduce:duration-0">
      <Alert role="status">
        <AlertTitle>問題を読み込んでいます</AlertTitle>
        <AlertDescription>
          <Button asChild variant="outline" className="mt-2">
            <Link
              to="/puzzles/:game"
              params={{ game: tsumeShogiCatalogEntry.id }}
            >
              問題選択へ戻る
            </Link>
          </Button>
        </AlertDescription>
      </Alert>
    </div>
  );
}
