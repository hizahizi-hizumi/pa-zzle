import { PuzzleBackIcon } from "@/components/PuzzleBackIcon";
import { Link } from "@/router";

type BackLinkProps = {
  to: "/" | "/about";
};

export function BackLink({ to }: BackLinkProps) {
  return (
    <Link
      to={to}
      className="relative touch-target inline-flex items-center gap-1 text-supporting text-muted-foreground hover:text-foreground [&>svg]:size-4"
    >
      <PuzzleBackIcon />
      戻る
    </Link>
  );
}
