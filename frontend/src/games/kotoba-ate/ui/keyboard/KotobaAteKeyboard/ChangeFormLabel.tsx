import { KOTOBA_ATE_KEY_LABELS } from "@/games/kotoba-ate/ui/keyboard/key-labels";

// 濁点・半濁点の字の中での位置は書体で違い、文字で並べると離れたり重なったりするので、線で描く。
export function ChangeFormLabel() {
  return (
    <span className="flex items-start gap-0.5">
      <span className="sr-only">{KOTOBA_ATE_KEY_LABELS.changeForm}</span>
      <svg
        viewBox="0 0 20 12"
        aria-hidden="true"
        className="mt-px h-[0.75em] fill-none stroke-2 stroke-current"
        strokeLinecap="round"
      >
        <path d="M1.5 3.5L4 7.5M6 1.5L8.5 5.5" />
        <circle cx="15.5" cy="4.5" r="2.75" />
      </svg>
      <span aria-hidden="true">小</span>
    </span>
  );
}
