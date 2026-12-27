import { Link, type LinkProps } from "react-router";
import { PuzzleBackIcon } from "@/components/PuzzleBackIcon";

type BackLinkProps = Pick<LinkProps, "to" | "replace" | "onClick">;

export function BackLink({ to, replace, onClick }: BackLinkProps) {
  return (
    <Link
      to={to}
      replace={replace}
      onClick={onClick}
      className="relative touch-target inline-flex items-center gap-1 text-supporting text-muted-foreground hover:text-foreground [&>svg]:size-4"
    >
      <PuzzleBackIcon />
      戻る
    </Link>
  );
}
