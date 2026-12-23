import {
  type PrototypeWorldId,
  prototypeWorlds,
  selectPrototypeWorld,
  usePrototypeWorldId,
} from "@/games/packing-puzzle/ui/world-prototype/world-store";

/** 試作の世界を切り替える。選んだ後に消す。 */
export function WorldSwitch() {
  const id = usePrototypeWorldId();
  return (
    <label className="fixed top-1 right-2 z-(--layer-overlay) rounded-sm bg-white text-[13px] text-black shadow">
      <span className="sr-only">世界</span>
      <select
        value={id}
        className="h-7 px-1"
        onChange={(event) =>
          selectPrototypeWorld(event.target.value as PrototypeWorldId)
        }
      >
        {prototypeWorlds.map((world) => (
          <option key={world.id} value={world.id}>
            {world.name}
          </option>
        ))}
      </select>
    </label>
  );
}
