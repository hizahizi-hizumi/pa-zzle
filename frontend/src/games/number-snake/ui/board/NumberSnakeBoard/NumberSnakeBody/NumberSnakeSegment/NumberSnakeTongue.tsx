/** 右を向いた頭の座標で描く舌。 */
export function NumberSnakeTongue() {
  return (
    <path
      data-tongue=""
      d="M40 0H62M61 0l11-9M61 0l11 9"
      fill="none"
      stroke="var(--snake-tongue)"
      strokeWidth="6"
      strokeLinecap="round"
      className="origin-left [transform-box:fill-box]"
    />
  );
}
