type NumberSnakePadNumberProps = { number: number; selected: boolean };

/** まだ置いていない、胴の1切れ。親の大きさいっぱいに描く。 */
export function NumberSnakePadNumber({
  number,
  selected,
}: NumberSnakePadNumberProps) {
  return (
    <span aria-hidden="true" className="absolute inset-0">
      <span className="absolute inset-[13%] flex items-center justify-center rounded-full bg-(--snake-body) font-bold font-sans text-(--snake-body-ink) text-lg tabular-nums leading-none tracking-tighter">
        {number}
      </span>
      {selected && (
        <span
          data-ring=""
          className="absolute inset-[2%] rounded-full inset-ring-(--snake-ring) inset-ring-[2.5px]"
        />
      )}
    </span>
  );
}
