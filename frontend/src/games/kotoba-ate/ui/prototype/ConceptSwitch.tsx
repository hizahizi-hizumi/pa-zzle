import {
  toggleConcept,
  useConcept,
} from "@/games/kotoba-ate/ui/prototype/concept";

/** 試作と今の画面を見比べるための切り替え。 */
export function ConceptSwitch() {
  const concept = useConcept();
  return (
    <button
      type="button"
      onClick={toggleConcept}
      className="fixed top-1 left-1 z-50 h-7 rounded-full bg-black/70 px-3 font-bold text-[0.6875rem] text-white"
    >
      {concept === "now" ? "試作を見る" : "今の画面"}
    </button>
  );
}
