import {
  getKotobaAteKanaForms,
  type KotobaAteKana,
} from "@/games/kotoba-ate/puzzle/kana";
import type { KotobaAteMark } from "@/games/kotoba-ate/puzzle/rules";
import {
  createTouchDownHandlers,
  useReleaseHandlers,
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
  pressTiming?: "touch" | "release";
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
  pressTiming = "touch",
}: KanaKeyProps) {
  function press() {
    onPress(kana);
  }
  const releaseHandlers = useReleaseHandlers(press);
  const forms = getKotobaAteKanaForms(kana);
  const otherForms = forms.slice(1);
  const formMarks = new Set(forms.map((form) => kanaMarks.get(form)));
  const [sharedMark] = formMarks.size === 1 ? formMarks : [];
  const keySurface = getAppearance(sharedMark).surface;

  function renderKana(
    form: KotobaAteKana,
    className: string,
    discKanaClassName: string,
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
              // 「ぽ」のように幅のある字の濁点・半濁点も収まる大きさ。背の低いキーでは、キーの縁で欠けない大きさにする。
              "absolute size-[min(1.38em,calc(var(--key-height)*0.6))] rounded-full",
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
      {...(pressTiming === "touch"
        ? createTouchDownHandlers(press)
        : releaseHandlers)}
    >
      {renderKana(
        kana,
        "h-[54%] w-[1.625rem] font-bold text-[1.0625rem]",
        "text-[1rem]",
      )}
      {otherForms.length > 0 ? (
        <span className="flex h-[38%] gap-px">
          {otherForms.map((form) =>
            renderKana(
              form,
              "w-[0.9375rem] font-semibold text-[0.8125rem]",
              "text-[0.71875rem]",
            ),
          )}
        </span>
      ) : null}
    </button>
  );
}
