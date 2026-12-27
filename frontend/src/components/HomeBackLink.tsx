import { BackLink } from "@/components/BackLink";
import { PuzzleBackIcon } from "@/components/PuzzleBackIcon";
import { Button } from "@/components/ui/button";
import { Link } from "@/router";

type HomeBackLinkProps = {
  iconOnly?: boolean;
};

export function HomeBackLink({ iconOnly = false }: HomeBackLinkProps) {
  if (iconOnly) {
    return (
      <Button asChild variant="ghost" size="icon-sm" touchTarget="expanded">
        <Link to="/" aria-label="戻る">
          <PuzzleBackIcon />
        </Link>
      </Button>
    );
  }
  return <BackLink to="/" />;
}
