import { type LucideIcon, Play, RotateCcw, SkipBack } from "lucide-react";

import {
  PLAY_OPERATION_LABELS,
  type PlayOperation,
} from "@/games/play-vocabulary";

export const PLAY_MENU_TRIGGER_LABEL = "その他の操作";

export type PlayMenuOperationItem = {
  label: string;
  icon: LucideIcon;
  destructive: boolean;
};

export const playMenuOperationItems = {
  restart: {
    label: PLAY_OPERATION_LABELS.restart,
    icon: SkipBack,
    destructive: true,
  },
  replay: {
    label: PLAY_OPERATION_LABELS.replay,
    icon: RotateCcw,
    destructive: true,
  },
  startNewProblem: {
    label: PLAY_OPERATION_LABELS.startNewProblem,
    icon: Play,
    destructive: false,
  },
} as const satisfies Partial<Record<PlayOperation, PlayMenuOperationItem>>;
