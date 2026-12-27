import type { ProblemId } from "@pa-zzle/shared/problem-id";
import { useMemo } from "react";
import { useLocation } from "react-router";
import type {
  GameCatalogEntry,
  GameNavigation,
  RecordProblemPlayDestination,
} from "@/app/game-integration/game-catalog-entry";
import { toZukanGameSource } from "@/app/game-integration/game-catalog-entry";
import { createProblemIdSearch } from "@/app/navigation/problem-id-query";
import {
  selectAnyRandomProblemId,
  selectRandomProblemId,
} from "@/features/random-play/random-problem-selection";
import { randomProblemUnavailable } from "@/features/random-play/random-problem-unavailable";
import { parseDifficultyLevel } from "@/games/difficulty";
import { useNavigate } from "@/router";

type Navigate = ReturnType<typeof useNavigate>;

type GameNavigationTarget = GameCatalogEntry;

function cameFromGameHome(state: unknown): boolean {
  return (
    typeof state === "object" &&
    state !== null &&
    "fromGameHome" in state &&
    state.fromGameHome === true
  );
}

type GameNavigationOptions = {
  locationState?: unknown;
  openRandomTargetsScreen?: () => void;
};

export function createGameNavigation(
  navigate: Navigate,
  game: GameNavigationTarget,
  { locationState, openRandomTargetsScreen }: GameNavigationOptions = {},
): GameNavigation {
  return {
    openGameHome(selectedProblemId, options) {
      if (options?.replacesHistory && cameFromGameHome(locationState)) {
        navigate(-1);
        return;
      }
      navigate(
        {
          pathname: "/puzzles/:game",
          search:
            selectedProblemId === undefined
              ? ""
              : createProblemIdSearch(selectedProblemId),
        },
        {
          params: { game: game.id },
          replace: options?.replacesHistory ?? false,
          flushSync: true,
        },
      );
    },
    backToAppHome() {
      navigate("/", { replace: true });
    },
    startNewProblem(difficulty, avoidedProblemId, options) {
      function openProblem(problemId: ProblemId) {
        navigate(
          { pathname: "/puzzles/:game/play/:problemId" },
          {
            params: { game: game.id, problemId },
            state: cameFromGameHome(locationState)
              ? { fromGameHome: true }
              : null,
            replace: options?.replacesHistory ?? false,
            flushSync: game.synchronousProblemNavigation ?? false,
          },
        );
      }
      const level = parseDifficultyLevel(difficulty);
      const problemId =
        level &&
        selectRandomProblemId(toZukanGameSource(game), level, avoidedProblemId);
      if (!problemId) {
        const anyProblemId =
          level &&
          selectAnyRandomProblemId(
            toZukanGameSource(game),
            level,
            avoidedProblemId,
          );
        randomProblemUnavailable.show({
          gameId: game.id,
          avoidsCurrentProblem: true,
          onPlayAny: anyProblemId ? () => openProblem(anyProblemId) : undefined,
          openTargetsScreen: openRandomTargetsScreen,
        });
        return;
      }
      openProblem(problemId);
    },
  };
}

export function useGameNavigation(game: GameNavigationTarget): GameNavigation {
  const navigate = useNavigate();
  const location = useLocation();
  return useMemo(
    () =>
      createGameNavigation(navigate, game, { locationState: location.state }),
    [navigate, game, location.state],
  );
}

export function openRecordProblemPlay(
  navigate: Navigate,
  destination: RecordProblemPlayDestination,
  options?: { fromGameHome: boolean },
): void {
  navigate("/puzzles/:game/play/:problemId", {
    params: { game: destination.gameId, problemId: destination.problemId },
    state: options?.fromGameHome ? { fromGameHome: true } : null,
  });
}
