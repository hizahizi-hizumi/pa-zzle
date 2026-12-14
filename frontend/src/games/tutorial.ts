export type TutorialMessage = {
  headline: string;
  detail: string | null;
};

export type TutorialRule<RuleId extends string> = {
  id: RuleId;
  label: string;
};

export type TutorialStep<RuleId extends string> = {
  message: TutorialMessage;
  introducedRuleId: RuleId | null;
};

export type TutorialSituation<
  RuleId extends string,
  Step extends TutorialStep<RuleId>,
> = {
  step: Step | null;
  earnedRuleIds: readonly RuleId[];
};

// violated は盤面が変わった違反だけでなく、ルールにより操作が成り立たず盤面が変わらない違反も含む。手順外の操作は ignored。
export type TutorialMoveOutcome =
  | "ignored"
  | "continued"
  | "stepped"
  | "violated"
  | "solved";

export type TutorialIntro = {
  purpose: string;
  goalCaption: string;
  startCaption?: string;
};

export type TutorialEntry = "home" | "play";

export type Tutorial<
  RuleId extends string,
  Step extends TutorialStep<RuleId>,
  BoardState,
  Action,
> = {
  intro: TutorialIntro;
  // 解き終えたときの振り返りにこの並びを使うゲームは、この順で見せる。
  rules: readonly TutorialRule<RuleId>[];
  steps: readonly Step[];
  freePlay: TutorialMessage;
  completion: Record<TutorialEntry, TutorialMessage>;
  start: () => BoardState;
  goal: () => BoardState;
  perform: (
    situation: TutorialSituation<RuleId, Step>,
    state: BoardState,
    action: Action,
  ) => { state: BoardState; outcome: TutorialMoveOutcome };
  describeViolation: (
    situation: TutorialSituation<RuleId, Step>,
    state: BoardState,
  ) => TutorialMessage;
};

export type TutorialPhase = "intro" | "playing" | "solved" | "completed";

export type TutorialProgress<RuleId extends string, BoardState> = {
  boardState: BoardState;
  stepIndex: number;
  earnedRuleIds: readonly RuleId[];
  violated: boolean;
  phase: TutorialPhase;
};

function earnRule<RuleId extends string>(
  earnedRuleIds: readonly RuleId[],
  ruleId: RuleId | null,
): readonly RuleId[] {
  return ruleId === null || earnedRuleIds.includes(ruleId)
    ? earnedRuleIds
    : [...earnedRuleIds, ruleId];
}

function enterStep<
  RuleId extends string,
  Step extends TutorialStep<RuleId>,
  BoardState,
  Action,
>(
  tutorial: Tutorial<RuleId, Step, BoardState, Action>,
  progress: TutorialProgress<RuleId, BoardState>,
  stepIndex: number,
): TutorialProgress<RuleId, BoardState> {
  const step = tutorial.steps[stepIndex];
  return {
    ...progress,
    stepIndex,
    earnedRuleIds: earnRule(
      progress.earnedRuleIds,
      step?.introducedRuleId ?? null,
    ),
  };
}

export function startTutorial<
  RuleId extends string,
  Step extends TutorialStep<RuleId>,
  BoardState,
  Action,
>(
  tutorial: Tutorial<RuleId, Step, BoardState, Action>,
): TutorialProgress<RuleId, BoardState> {
  return enterStep(
    tutorial,
    {
      boardState: tutorial.start(),
      stepIndex: 0,
      earnedRuleIds: [],
      violated: false,
      phase: "intro",
    },
    0,
  );
}

export function getCurrentTutorialStep<
  RuleId extends string,
  Step extends TutorialStep<RuleId>,
  BoardState,
  Action,
>(
  tutorial: Tutorial<RuleId, Step, BoardState, Action>,
  progress: TutorialProgress<RuleId, BoardState>,
): Step | null {
  return progress.phase === "intro" || progress.phase === "playing"
    ? (tutorial.steps[progress.stepIndex] ?? null)
    : null;
}

export function getTutorialSituation<
  RuleId extends string,
  Step extends TutorialStep<RuleId>,
  BoardState,
  Action,
>(
  tutorial: Tutorial<RuleId, Step, BoardState, Action>,
  progress: TutorialProgress<RuleId, BoardState>,
): TutorialSituation<RuleId, Step> {
  return {
    step: getCurrentTutorialStep(tutorial, progress),
    earnedRuleIds: progress.earnedRuleIds,
  };
}

export function getTutorialMessage<
  RuleId extends string,
  Step extends TutorialStep<RuleId>,
  BoardState,
  Action,
>(
  tutorial: Tutorial<RuleId, Step, BoardState, Action>,
  progress: TutorialProgress<RuleId, BoardState>,
  {
    entry,
    // 違反が続いたか。切り替えの途中で一瞬だけ違反になる手で文言がちらつかないよう、出す側が確かめる。一瞬の違反が起きないゲームは常に `true` を渡す。
    violationSettled,
  }: { entry: TutorialEntry; violationSettled: boolean },
): TutorialMessage {
  if (progress.phase === "solved" || progress.phase === "completed") {
    return tutorial.completion[entry];
  }
  const situation = getTutorialSituation(tutorial, progress);
  if (progress.violated && violationSettled) {
    return tutorial.describeViolation(situation, progress.boardState);
  }
  return situation.step?.message ?? tutorial.freePlay;
}

export function performTutorialAction<
  RuleId extends string,
  Step extends TutorialStep<RuleId>,
  BoardState,
  Action,
>(
  tutorial: Tutorial<RuleId, Step, BoardState, Action>,
  progress: TutorialProgress<RuleId, BoardState>,
  action: Action,
): TutorialProgress<RuleId, BoardState> {
  if (progress.phase !== "playing") {
    return progress;
  }

  const { state, outcome } = tutorial.perform(
    getTutorialSituation(tutorial, progress),
    progress.boardState,
    action,
  );
  const moved = { ...progress, boardState: state, violated: false };
  switch (outcome) {
    case "ignored":
      return progress;
    case "continued":
      return moved;
    case "stepped":
      return enterStep(
        tutorial,
        moved,
        Math.min(progress.stepIndex + 1, tutorial.steps.length),
      );
    case "violated":
      return { ...moved, violated: true };
    case "solved":
      return { ...moved, phase: "solved" };
  }
}

export function finishTutorialIntro<RuleId extends string, BoardState>(
  progress: TutorialProgress<RuleId, BoardState>,
): TutorialProgress<RuleId, BoardState> {
  return progress.phase === "intro"
    ? { ...progress, phase: "playing" }
    : progress;
}

export function completeTutorial<RuleId extends string, BoardState>(
  progress: TutorialProgress<RuleId, BoardState>,
): TutorialProgress<RuleId, BoardState> {
  return progress.phase === "solved"
    ? { ...progress, phase: "completed" }
    : progress;
}
