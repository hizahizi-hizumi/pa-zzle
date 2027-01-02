import { createClearedSoundLayers } from "@/games/bridges/ui/use-bridges-sound-effects";
import { RULE_CLEAR_END_MS, RULE_CLEAR_LEAD_MS } from "@/games/rule-motion";

describe("createClearedSoundLayers", () => {
  test("境目が通り始めるときに最初の音を、通り終えたときに和音を鳴らすこと", () => {
    const layers = createClearedSoundLayers();

    expect(layers[0]?.offsetMs).toBe(RULE_CLEAR_LEAD_MS);
    expect(layers.at(-1)?.sound.url).toContain("cleared-chord.flac");
    expect(layers.at(-1)?.offsetMs).toBe(RULE_CLEAR_END_MS);
  });
});
