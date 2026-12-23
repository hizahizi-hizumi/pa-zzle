import type { NurikabeSolveWorkload } from "@/games/nurikabe/problem/problem";

export const NURIKABE_SEA_ERASURE_LABEL = "消した壁";

type WorkloadVocabulary = { label: string; unit: "マス" | "か所" };

export const NURIKABE_WORKLOAD_VOCABULARY = {
  seaCellCount: { label: "塗る壁", unit: "マス" },
  roundCount: { label: "海か島かを考えて決める所", unit: "か所" },
  hardRoundCount: { label: "盤面を広く見渡して決める所", unit: "か所" },
} as const satisfies Record<keyof NurikabeSolveWorkload, WorkloadVocabulary>;
