import type { ReactNode } from "react";
import { HowToPlayCaptionLayers } from "@/components/HowToPlayCaptionLayers";
import { HowToPlayExample } from "@/components/HowToPlayExample";
import { HowToPlayPressHint } from "@/components/HowToPlayPressHint";
import {
  HowToPlayVerdict,
  type HowToPlayVerdictLabels,
} from "@/components/HowToPlayVerdict";
import { HowToPlayVerdictLine } from "@/components/HowToPlayVerdictLine";
import { HowToPlayVerdictMark } from "@/components/HowToPlayVerdictMark";
import { PlayToolButton } from "@/components/PlayToolButton";
import { getPlaySceneAttributes } from "@/components/play-scene";
import { MEMO_INPUT_LABEL } from "@/games/play-vocabulary";
import { createSkyscrapersCityView } from "@/games/skyscrapers/session/city-view";
import {
  canInputSkyscrapersSessionHeight,
  type SkyscrapersSession,
} from "@/games/skyscrapers/session/session";
import {
  moveSkyscrapersCellByKey,
  type SkyscrapersKeyCommand,
} from "@/games/skyscrapers/ui/board/keyboard-input";
import { SKYSCRAPERS_CLUE_BAND_PX } from "@/games/skyscrapers/ui/board/SkyscrapersBoard";
import { SkyscrapersHeightPad } from "@/games/skyscrapers/ui/SkyscrapersHeightPad";
import {
  ExampleCity,
  SKYSCRAPERS_EXAMPLE_CELL,
  SKYSCRAPERS_EXAMPLE_GROUND_PADDING,
} from "@/games/skyscrapers/ui/SkyscrapersHowToPlayDialog/ExampleCity";
import {
  isExampleViewBlockedBySameHeight,
  judgeSkyscrapersExampleHeights,
  judgeSkyscrapersExampleView,
  SKYSCRAPERS_EXAMPLE_SIZE,
} from "@/games/skyscrapers/ui/SkyscrapersHowToPlayDialog/example-city";
import { findSelectedExampleCity } from "@/games/skyscrapers/ui/SkyscrapersHowToPlayDialog/example-group";
import type { SkyscrapersHowToPlayExample } from "@/games/skyscrapers/ui/SkyscrapersHowToPlayDialog/figure-boards";
import { ExampleKeyArea } from "@/games/skyscrapers/ui/SkyscrapersHowToPlayDialog/TouchableExample/ExampleKeyArea";
import { useTouchableExample } from "@/games/skyscrapers/ui/SkyscrapersHowToPlayDialog/use-touchable-example";
import { skyscrapersGroundDesign } from "@/games/skyscrapers/ui/skyscrapers-ground-design";

type ExampleRule = "view" | "heights";

type TouchableExampleProps = {
  example: SkyscrapersHowToPlayExample;
  /** 街の下に判定を出すルール。操作の例では渡さない。 */
  rule?: ExampleRule;
};

const scene = getPlaySceneAttributes(skyscrapersGroundDesign);

const heightLabels: HowToPlayVerdictLabels = {
  allowed: "全部違う高さ",
  disallowed: "同じ高さがある",
};

const viewLabels: HowToPlayVerdictLabels = {
  allowed: "数字と合う",
  disallowed: "数字と合わない",
};

function renderVerdict(rule: ExampleRule, session: SkyscrapersSession) {
  if (rule === "heights") {
    return (
      <HowToPlayVerdict
        {...judgeSkyscrapersExampleHeights(session)}
        labels={heightLabels}
      />
    );
  }
  const blocked = isExampleViewBlockedBySameHeight(session);
  return (
    <HowToPlayCaptionLayers
      layers={[
        {
          id: "view",
          shown: !blocked,
          content: (
            <HowToPlayVerdict
              {...judgeSkyscrapersExampleView(session)}
              labels={viewLabels}
            />
          ),
        },
        {
          id: "same-height",
          shown: blocked,
          content: (
            <HowToPlayVerdictLine
              mark={<HowToPlayVerdictMark verdict="disallowed" />}
            >
              {heightLabels.disallowed}
            </HowToPlayVerdictLine>
          ),
        },
      ]}
    />
  );
}

/** 左右に札のある街と、プレイ画面と同じ大きさの高さのボタンが、どちらも収まる幅。 */
const exampleGroundWidth = `max(18rem, ${SKYSCRAPERS_EXAMPLE_SIZE} * ${SKYSCRAPERS_EXAMPLE_CELL} + ${SKYSCRAPERS_CLUE_BAND_PX * 2}px + ${SKYSCRAPERS_EXAMPLE_GROUND_PADDING})`;

/** 屋根の数字とメモに指を重ねず、枠はマスの縁に置く。街はテーマで色が変わらない。 */
const lotHint = (
  <HowToPlayPressHint
    frame="edge"
    outline="square"
    pointer="bottom-edge"
    ground="light"
  />
);

const clueHint = (
  <HowToPlayPressHint
    frame="edge"
    outline="slightly-rounded"
    pointer="bottom-edge"
    ground="light"
  />
);

const memoHint = (
  <HowToPlayPressHint
    frame="outside"
    outline="square"
    pointer="outside-corner"
  />
);

export function TouchableExample({ example, rule }: TouchableExampleProps) {
  const { group, hint, operation, press } = useTouchableExample(example);
  const { sessions, inputMode } = group;
  const selectedCity = findSelectedExampleCity(group);
  const selectedSession =
    selectedCity === null ? undefined : sessions[selectedCity];

  const hasMemo = example.controls === "memo";
  const hasControls = example.controls !== "none";

  function handleKeyCommand(command: SkyscrapersKeyCommand): void {
    switch (command.type) {
      case "height":
        press({ kind: "height", height: command.height });
        return;
      case "clear":
        press({ kind: "clear" });
        return;
      case "toggle-memo":
        if (hasMemo) {
          press({ kind: "memo" });
        }
        return;
    }
  }

  /** 高さのボタンを押した後も、プレイ画面と同じく矢印キーで選んだマスから動く。 */
  function handleArrowKey(key: string): void {
    const city = selectedCity ?? 0;
    const selectedCellIndex = selectedSession?.selectedCellIndex ?? null;
    const cellIndex =
      selectedCellIndex === null
        ? 0
        : moveSkyscrapersCellByKey(
            key,
            SKYSCRAPERS_EXAMPLE_SIZE,
            selectedCellIndex,
          );
    if (
      cellIndex !== null &&
      cellIndex < getRowCount(city) * SKYSCRAPERS_EXAMPLE_SIZE
    ) {
      press({ kind: "lot", city, cellIndex });
    }
  }

  function getRowCount(city: number): number {
    return Math.max(1, example.cities[city]?.rows.length ?? 1);
  }

  function renderCity(session: SkyscrapersSession, city: number) {
    return (
      <ExampleKeyArea onCommand={handleKeyCommand}>
        <ExampleCity
          session={session}
          shownRange={{
            rowCount: getRowCount(city),
            columnCount: SKYSCRAPERS_EXAMPLE_SIZE,
          }}
          groundWidth={exampleGroundWidth}
          operation={operation?.city === city ? operation.operation : null}
          renderLotOverlay={(cellIndex) =>
            hint?.kind === "lot" &&
            hint.city === city &&
            hint.cellIndex === cellIndex
              ? lotHint
              : null
          }
          renderClueOverlay={() =>
            hint?.kind === "clue" && hint.city === city ? clueHint : null
          }
          onSelectCell={(cellIndex) => press({ kind: "lot", city, cellIndex })}
          onViewFrom={() => press({ kind: "clue", city })}
        />
      </ExampleKeyArea>
    );
  }

  const controls: ReactNode = hasControls ? (
    <ExampleKeyArea onCommand={handleKeyCommand} onArrowKey={handleArrowKey}>
      <div
        {...scene}
        className="flex max-w-full flex-col items-end gap-4 bg-play-ground p-2"
        style={{
          ...scene.style,
          width: exampleGroundWidth,
        }}
      >
        <div className="w-full">
          <SkyscrapersHeightPad
            size={SKYSCRAPERS_EXAMPLE_SIZE}
            selectedLot={
              selectedSession === undefined ||
              selectedSession.selectedCellIndex === null
                ? null
                : (createSkyscrapersCityView(
                    selectedSession.problem.board,
                    selectedSession.puzzleState,
                  ).lots[selectedSession.selectedCellIndex] ?? null)
            }
            inputMode={inputMode}
            disabled={
              selectedSession === undefined ||
              !canInputSkyscrapersSessionHeight(selectedSession, inputMode)
            }
            renderHeightOverlay={(height) =>
              hint?.kind === "height" && hint.height === height ? lotHint : null
            }
            onInputHeight={(height) => press({ kind: "height", height })}
          />
        </div>
        {hasMemo && (
          <div className="w-1/4">
            <PlayToolButton
              active={inputMode === "memo"}
              overlay={hint?.kind === "memo" ? memoHint : null}
              onClick={() => press({ kind: "memo" })}
            >
              {MEMO_INPUT_LABEL}
            </PlayToolButton>
          </div>
        )}
      </div>
    </ExampleKeyArea>
  ) : null;

  if (rule === undefined) {
    return (
      <HowToPlayExample
        figure={
          <div className="flex flex-col items-center">
            {sessions.map(function renderOperationCity(session, city) {
              return (
                // biome-ignore lint/suspicious/noArrayIndexKey: 面の中の街は、並び順そのものが識別になる
                <div key={city}>{renderCity(session, city)}</div>
              );
            })}
            {controls}
          </div>
        }
      />
    );
  }

  return (
    <>
      {sessions.map(function renderRuleCity(session, city) {
        return (
          <HowToPlayExample
            // biome-ignore lint/suspicious/noArrayIndexKey: 面の中の街は、並び順そのものが識別になる
            key={city}
            figure={renderCity(session, city)}
            caption={renderVerdict(rule, session)}
          />
        );
      })}
      {controls}
    </>
  );
}
