import {
  palettes,
  selectPalette,
  usePalette,
} from "@/games/kotoba-ate/ui/prototype/concept";

/** 試作の色と今の画面を見比べるための切り替え。 */
export function ConceptSwitch() {
  const current = usePalette();
  return (
    <div className="fixed top-0.5 left-1 z-50 flex h-7 items-center rounded-full bg-black/75 px-1">
      {palettes.map(({ id, name, dot }) => (
        <button
          key={id}
          type="button"
          aria-pressed={current === id}
          onClick={() => selectPalette(id)}
          className="flex h-7 items-center gap-1 px-1.5 font-bold text-[0.625rem] text-white opacity-60 aria-pressed:opacity-100"
        >
          <i
            className="size-2.5 rounded-full ring-1 ring-white/50"
            style={{ background: dot }}
          />
          {name}
        </button>
      ))}
    </div>
  );
}
