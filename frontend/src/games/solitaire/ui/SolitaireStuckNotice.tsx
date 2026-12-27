import { PhrasedText } from "@/components/PhrasedText";
import { SOLITAIRE_STUCK_NOTICE_LABEL } from "@/games/solitaire/ui/stuck-notice";

export function SolitaireStuckNotice() {
  return (
    <p
      role="status"
      className="text-right text-play-context [overflow-wrap:anywhere] [word-break:keep-all]"
    >
      <PhrasedText text={SOLITAIRE_STUCK_NOTICE_LABEL} />
    </p>
  );
}
