import { Eraser } from "lucide-react";
import type { ReactNode, RefObject } from "react";
import { KanaFormMark } from "@/components/KanaFormMark";
import type { KanaRowSelection } from "@/components/kana-key-layout";
import type { KeyPressTiming } from "@/components/key-press";
import { PlayToolButton } from "@/components/PlayToolButton";
import type { Kana } from "@/games/kana";
import {
  CHANGE_KANA_FORM_INPUT_LABEL,
  ERASE_INPUT_LABEL,
} from "@/games/play-vocabulary";
import {
  canEraseWadoKaichinDraft,
  getChangeableWadoKaichinKana,
  type WadoKaichinReadingDraft,
} from "@/games/wado-kaichin/puzzle/reading-draft";
import { KanaKeys } from "@/games/wado-kaichin/ui/reading/ReadingPanel/KanaKeys";
import { KanjiCandidates } from "@/games/wado-kaichin/ui/reading/ReadingPanel/KanjiCandidates";
import { ReadingLine } from "@/games/wado-kaichin/ui/reading/ReadingPanel/ReadingLine";
import type { ReadingCue } from "@/games/wado-kaichin/ui/reading/reading-cue";
import { cn } from "@/lib/utils";

type ReadingPanelProps = {
  draft: WadoKaichinReadingDraft;
  candidates: readonly string[];
  /** 硬貨の真ん中に入っている漢字。 */
  placedKanji: string | null;
  disabled: boolean;
  ended: boolean;
  /** 背の低い置き場所で、読みの欄の左に並べる物。候補とキーの残りの高さいっぱいに置く。 */
  beside?: ReactNode;
  /** 背の低い置き場所に収める形。読みを直すボタンを省く。 */
  compact?: boolean;
  /** 候補の漢字を見せる段の数。 */
  candidateRows?: 1 | 2;
  cue?: ReadingCue | null;
  /** 文字のキーを並べるか。 */
  keysShown?: boolean;
  /** 文字のキーを受ける時。指で送る画面の中では、送り始めた指で入らないように離した時に受ける。 */
  pressTiming?: KeyPressTiming;
  /** 選んでいる文字の行を、外で持つときに渡す。 */
  rowSelection?: KanaRowSelection;
  candidatesRef?: RefObject<HTMLDivElement | null>;
  onPressKana: (kana: Kana) => void;
  onChangeKanaForm: () => void;
  onErase: () => void;
  onChooseKanji: (kanji: string) => void;
};

/** 読みを打つキーと、その読みの漢字を選ぶ所。 */
export function ReadingPanel({
  draft,
  candidates,
  placedKanji,
  disabled,
  ended,
  beside,
  compact = false,
  candidateRows = compact ? 1 : 2,
  cue = null,
  keysShown = true,
  pressTiming = "touch",
  rowSelection,
  candidatesRef,
  onPressKana,
  onChangeKanaForm,
  onErase,
  onChooseKanji,
}: ReadingPanelProps) {
  const readingLine = (
    <ReadingLine draft={draft} found={candidates.length > 0} />
  );
  const changeFormButton = (
    <PlayToolButton
      round
      accessibleName={CHANGE_KANA_FORM_INPUT_LABEL}
      disabled={disabled}
      unavailable={getChangeableWadoKaichinKana(draft) === null}
      overlay={cue?.target.type === "change-form" ? cue.content : null}
      onClick={onChangeKanaForm}
    >
      <KanaFormMark />
    </PlayToolButton>
  );
  const eraseButton = (
    <PlayToolButton
      round
      accessibleName={ERASE_INPUT_LABEL}
      disabled={disabled}
      unavailable={!canEraseWadoKaichinDraft(draft)}
      overlay={cue?.target.type === "erase" ? cue.content : null}
      onClick={onErase}
    >
      <Eraser aria-hidden="true" className="size-6" strokeWidth={1.5} />
    </PlayToolButton>
  );

  function renderReading(): ReactNode {
    if (beside !== undefined) {
      return (
        <div className="flex min-h-0 items-stretch gap-play-groups">
          {beside}
          <div className="flex min-w-0 flex-1 flex-col justify-end gap-play-groups">
            <div className="grid grid-cols-[3rem_3rem] justify-end gap-play-groups">
              {changeFormButton}
              {eraseButton}
            </div>
            {readingLine}
          </div>
        </div>
      );
    }
    return compact ? (
      readingLine
    ) : (
      // 読みの欄より背の高い丸いボタンで、欄の上下の隙間を広げない。
      <div className="grid h-10 grid-rows-1 grid-cols-[minmax(0,1fr)_3rem_3rem] items-center gap-play-groups">
        {readingLine}
        {changeFormButton}
        {eraseButton}
      </div>
    );
  }

  return (
    <div
      className={cn(
        "grid w-full",
        compact ? "gap-2" : "gap-play-groups",
        beside !== undefined && "h-full grid-rows-[minmax(0,1fr)_auto_auto]",
      )}
    >
      {renderReading()}
      <KanjiCandidates
        ref={candidatesRef}
        // 読みが変わったら、送った所から始めず、いちばん上の段から見せる。
        key={candidates.join("")}
        candidates={candidates}
        placedKanji={placedKanji}
        disabled={disabled}
        ended={ended}
        rows={candidateRows}
        cue={cue}
        onChoose={onChooseKanji}
      />
      {keysShown ? (
        <KanaKeys
          disabled={disabled}
          ended={ended}
          short={beside !== undefined}
          cue={cue}
          pressTiming={pressTiming}
          rowSelection={rowSelection}
          onPress={onPressKana}
        />
      ) : null}
    </div>
  );
}
