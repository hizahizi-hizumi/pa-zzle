import { KOTOBA_ATE_KEY_LABELS } from "@/games/kotoba-ate/ui/keyboard/key-labels";

// 濁点・半濁点の字の中での位置は書体で違い、文字で並べると離れたり重なったりするので、線で描く。
export function ChangeFormLabel() {
  return (
    <span className="flex items-start gap-[0.2em] pr-[0.28em] font-medium text-[length:calc(var(--action-height)*0.29)]">
      <span className="sr-only">{KOTOBA_ATE_KEY_LABELS.changeForm}</span>
      <svg
        viewBox="-1 -7 21 9"
        aria-hidden="true"
        className="-mt-px w-[1.5em] fill-none stroke-[1.6] stroke-current"
        strokeLinecap="round"
      >
        <path d="M0 -3.5l2.6 4M4.8 -5.5l2.6 4" />
        <circle cx="15.5" cy="-2.5" r="2.8" />
      </svg>
      <span aria-hidden="true">小</span>
    </span>
  );
}
