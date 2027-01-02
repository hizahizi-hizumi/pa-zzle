/**
 * 「゛゜小」のボタンの絵。大きさは、ボタンの高さ `--action-height` に合わせる。
 * 濁点・半濁点の字の中での位置は書体で違い、文字で並べると離れたり重なったりするので、線で描く。
 */
export function KanaFormMark() {
  return (
    <span
      aria-hidden="true"
      // 濁点は字の行の上のほうに寄るので、上に余白を足して、絵の全体を丸の中央に置く。
      className="flex items-start gap-[0.2em] pt-[0.2em] font-medium text-[length:calc(var(--action-height,3rem)*0.29)]"
    >
      <svg
        viewBox="-1 -7 21 9"
        className="-mt-px w-[1.5em] fill-none stroke-[1.6] stroke-current"
        strokeLinecap="round"
      >
        <path d="M0 -3.5l2.6 4M4.8 -5.5l2.6 4" />
        <circle cx="15.5" cy="-2.5" r="2.8" />
      </svg>
      <span>小</span>
    </span>
  );
}
