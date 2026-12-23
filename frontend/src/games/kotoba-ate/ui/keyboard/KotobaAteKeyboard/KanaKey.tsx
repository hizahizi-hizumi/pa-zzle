import {
  getKotobaAteKanaForms,
  type KotobaAteKana,
} from "@/games/kotoba-ate/puzzle/kana";
import type { KotobaAteMark } from "@/games/kotoba-ate/puzzle/rules";
import {
  type KeyPressTiming,
  useTimedPressHandlers,
} from "@/games/kotoba-ate/ui/keyboard/key-press";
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
  pressTiming: KeyPressTiming;
};

function getAppearance(mark: KotobaAteMark | undefined) {
  return mark === undefined
    ? kotobaAteUnusedKeyAppearance
    : kotobaAteKeyMarkAppearances[mark];
}

export function KanaKey({
  kana,
  kanaMarks,
  disabled,
  onPress,
  pressTiming,
}: KanaKeyProps) {
  const pressHandlers = useTimedPressHandlers(() => onPress(kana), pressTiming);
  const forms = getKotobaAteKanaForms(kana);
  const otherForms = forms.slice(1);
  const formMarks = new Set(forms.map((form) => kanaMarks.get(form)));
  const [sharedMark] = formMarks.size === 1 ? formMarks : [];
  const keySurface = getAppearance(sharedMark).surface;

  // 丸は「ぽ」のように幅のある字の濁点・半濁点も収まる大きさにし、背の低いキーでは、キーの縁で欠けない大きさまで縮める。
  function renderKana(
    form: KotobaAteKana,
    className: string,
    discKanaClassName: string,
    discClassName: string,
  ) {
    const mark = kanaMarks.get(form);
    const appearance = getAppearance(mark);
    return (
      <span
        key={form}
        className={cn(
          "relative flex items-center justify-center rounded-[3px]",
          appearance.surface,
          appearance.kana,
          className,
          mark === undefined && form !== kana && "text-[#62666d]",
          appearance.disc && discKanaClassName,
        )}
      >
        {appearance.disc ? (
          <span
            className={cn(
              "absolute rounded-full",
              discClassName,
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
      aria-label={forms
        .filter((form) => form === kana || kanaMarks.has(form))
        .map((form) => describeKotobaAteKana(form, kanaMarks.get(form)))
        .join("。")}
      className={cn(
        "flex h-(--key-height) min-w-0 touch-manipulation select-none flex-col items-center justify-center gap-px overflow-hidden rounded-[4px] font-sans leading-none shadow-[0_1px_0_#a9a69c] active:brightness-90",
        keySurface,
      )}
      {...pressHandlers}
    >
      {renderKana(
        kana,
        "h-[54%] w-[calc(var(--key-text)*1.625)] font-bold text-[length:calc(var(--key-text)*1.0625)]",
        "text-(length:--key-text)",
        "size-[min(1.38em,calc(var(--key-height)*0.6))]",
      )}
      {otherForms.length > 0 ? (
        <span className="flex h-[38%] gap-px">
          {otherForms.map((form) =>
            renderKana(
              form,
              "w-[calc(var(--key-text)*0.9375)] font-semibold text-[length:calc(var(--key-text)*0.8125)]",
              "text-[length:calc(var(--key-text)*0.71875)]",
              "size-[min(1.38em,calc(var(--key-height)*0.42))]",
            ),
          )}
        </span>
      ) : null}
    </button>
  );
}
