import { cn } from "@/lib/utils";

export const TUTORIAL_SPOTLIGHT_ATTRIBUTE = "data-tutorial-spotlight";

export const TUTORIAL_SPOTLIGHT_AREA_ATTRIBUTE = "data-tutorial-spotlight-area";

type TutorialSpotlightProps = {
  active: boolean;
  className: string;
};

export function TutorialSpotlight({
  active,
  className,
}: TutorialSpotlightProps) {
  if (!active) {
    return null;
  }
  return (
    <span
      aria-hidden="true"
      {...{ [TUTORIAL_SPOTLIGHT_ATTRIBUTE]: "" }}
      className={cn("pointer-events-none absolute", className)}
    />
  );
}
