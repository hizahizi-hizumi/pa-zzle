import {
  type PrototypeWorldId,
  prototypeWorlds,
  selectPrototypeWorld,
  usePrototypeWorld,
} from "@/games/loop-puzzle/ui/prototype/world-store";

export function PrototypeWorldSwitcher() {
  const world = usePrototypeWorld();
  return (
    <select
      aria-label="試作の世界"
      value={world}
      onChange={(event) =>
        selectPrototypeWorld(event.currentTarget.value as PrototypeWorldId)
      }
      className="absolute bottom-3 left-3 h-10 w-36 truncate rounded-full border border-black/15 bg-white/85 px-3 text-base text-neutral-900"
    >
      {Object.entries(prototypeWorlds).map(([id, label]) => (
        <option key={id} value={id}>
          {label}
        </option>
      ))}
    </select>
  );
}
