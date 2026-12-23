import {
  getKotobaAteKanaForms,
  type KotobaAteKana,
} from "@/games/kotoba-ate/puzzle/kana";
import type { KotobaAteMark } from "@/games/kotoba-ate/puzzle/rules";
import { createTouchDownHandlers } from "@/games/kotoba-ate/ui/keyboard/key-press";
import {
  kotobaAteKeyMarkAppearances,
  kotobaAteUnusedKeyAppearance,
} from "@/games/kotoba-ate/ui/mark-appearance";
import { describeKotobaAteKana } from "@/games/kotoba-ate/ui/mark-names";
import { cn } from "@/lib/utils";

type KanaKeyProps = {
  kana: KotobaAteKana;
  kanaMarks: ReadonlyMap<KotobaAteKana, KotobaAteMark>;
  disabled: boolean;
  onPress: (kana: KotobaAteKana) => void;
};

export function KanaKey({ kana, kanaMarks, disabled, onPress }: KanaKeyProps) {
  const [, ...otherForms] = getKotobaAteKanaForms(kana);

  function renderKana(form: KotobaAteKana, className: string) {
    const mark = kanaMarks.get(form);
    const appearance =
      mark === undefined
        ? kotobaAteUnusedKeyAppearance
        : kotobaAteKeyMarkAppearances[mark];
    return (
      <span
        key={form}
        className={cn(
          "relative flex min-w-0 flex-1 items-center justify-center",
          appearance.surface,
          appearance.kana,
          className,
        )}
      >
        {appearance.disc ? (
          <span
            className={cn(
              "absolute inset-y-px aspect-square rounded-full",
              appearance.disc,
            )}
          />
        ) : null}
        <span className="relative">{form}</span>
      </span>
    );
  }

  return (
    <button
      type="button"
      disabled={disabled}
      aria-label={[kana, ...otherForms]
        .filter((form) => form === kana || kanaMarks.has(form))
        .map((form) => describeKotobaAteKana(form, kanaMarks.get(form)))
        .join("。")}
      className="flex h-(--key-height) min-w-0 touch-manipulation select-none flex-col overflow-hidden rounded-[4px] font-sans leading-none shadow-[0_1px_0_#a9a69c] active:brightness-90"
      {...createTouchDownHandlers(() => onPress(kana))}
    >
      {renderKana(kana, "basis-3/5 font-bold text-[1.0625rem]")}
      {otherForms.length > 0 ? (
        <span className="flex min-h-0 flex-1 basis-2/5">
          {otherForms.map((form) => renderKana(form, "text-[0.6875rem]"))}
        </span>
      ) : null}
    </button>
  );
}
