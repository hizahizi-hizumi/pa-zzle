import type { ReactNode } from "react";
import { HowToPlayExample } from "@/components/HowToPlayExample";
import { HowToPlayPressHint } from "@/components/HowToPlayPressHint";
import {
  HowToPlayVerdict,
  type HowToPlayVerdictLabels,
} from "@/components/HowToPlayVerdict";
import { createSkyscrapersCityView } from "@/games/skyscrapers/session/city-view";
import {
  canInputSkyscrapersSessionHeight,
  type SkyscrapersSession,
} from "@/games/skyscrapers/session/session";
import { cityColorStyle } from "@/games/skyscrapers/ui/city-colors";
import { SkyscrapersHeightPad } from "@/games/skyscrapers/ui/SkyscrapersHeightPad";
import { ExampleCity } from "@/games/skyscrapers/ui/SkyscrapersHowToPlayDialog/ExampleCity";
import {
  judgeSkyscrapersExampleHeights,
  judgeSkyscrapersExampleView,
  SKYSCRAPERS_EXAMPLE_SIZE,
  type SkyscrapersExampleVerdict,
} from "@/games/skyscrapers/ui/SkyscrapersHowToPlayDialog/example-city";
import { findSelectedExampleCity } from "@/games/skyscrapers/ui/SkyscrapersHowToPlayDialog/example-group";
import type { SkyscrapersHowToPlayExample } from "@/games/skyscrapers/ui/SkyscrapersHowToPlayDialog/figure-boards";
import { useTouchableExample } from "@/games/skyscrapers/ui/SkyscrapersHowToPlayDialog/use-touchable-example";
import { SkyscrapersMemoToggle } from "@/games/skyscrapers/ui/SkyscrapersMemoToggle";

type ExampleRule = "view" | "heights";

type TouchableExampleProps = {
  example: SkyscrapersHowToPlayExample;
  /** 街の下に判定を出すルール。操作の例では渡さない。 */
  rule?: ExampleRule;
};

const rules = {
  view: {
    judge: judgeSkyscrapersExampleView,
    labels: { allowed: "数字と合う", disallowed: "数字と合わない" },
  },
  heights: {
    judge: judgeSkyscrapersExampleHeights,
    labels: { allowed: "全部違う高さ", disallowed: "同じ高さが並ぶ" },
  },
} as const satisfies Record<
  ExampleRule,
  {
    judge: (session: SkyscrapersSession) => SkyscrapersExampleVerdict;
    labels: HowToPlayVerdictLabels;
  }
>;

const exampleRange = { rowCount: 1, columnCount: SKYSCRAPERS_EXAMPLE_SIZE };

/** ゴールの盤面のマスとほぼ同じ大きさにする。 */
const exampleWidth = "min(100cqw, 21rem)";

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
    outline="round"
    pointer="outside-corner"
  />
);

export function TouchableExample({ example, rule }: TouchableExampleProps) {
  const { group, hint, operation, press } = useTouchableExample(example);
  const { sessions, inputMode } = group;
  const selectedCity = findSelectedExampleCity(group);
  const selectedSession =
    selectedCity === null ? undefined : sessions[selectedCity];

  function renderCity(session: SkyscrapersSession, city: number) {
    return (
      <ExampleCity
        session={session}
        shownRange={exampleRange}
        width={exampleWidth}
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
    );
  }

  const controls: ReactNode = (
    <div
      className="flex max-w-full flex-col items-center gap-2 bg-(--city-mat) p-2"
      style={{ ...cityColorStyle, width: exampleWidth }}
    >
      {example.memo && (
        <SkyscrapersMemoToggle
          active={inputMode === "memo"}
          disabled={false}
          overlay={hint?.kind === "memo" ? memoHint : null}
          onToggle={() => press({ kind: "memo" })}
        />
      )}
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
    </div>
  );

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

  const { judge, labels } = rules[rule];
  return (
    <>
      {sessions.map(function renderRuleCity(session, city) {
        return (
          <HowToPlayExample
            // biome-ignore lint/suspicious/noArrayIndexKey: 面の中の街は、並び順そのものが識別になる
            key={city}
            figure={renderCity(session, city)}
            caption={<HowToPlayVerdict {...judge(session)} labels={labels} />}
          />
        );
      })}
      {controls}
    </>
  );
}
