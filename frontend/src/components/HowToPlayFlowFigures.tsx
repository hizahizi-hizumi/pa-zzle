import { ArrowLeft, ArrowRight } from "lucide-react";
import { Fragment, type ReactNode } from "react";

import { HowToPlayExamplePanel } from "@/components/HowToPlayExamplePanel";
import { HowToPlayPhrases } from "@/components/HowToPlayPhrases";


type HowToPlayFlowCount = {

  label: string;

  value: string;
};


type HowToPlayFlowFigure<Frame> = {

  frames: readonly Frame[];





  steps: readonly string[];




  returnStep?: string;

  caption: string;

  count: HowToPlayFlowCount;
};

type HowToPlayFlowFiguresProps<Frame> = {
  figures: readonly HowToPlayFlowFigure<Frame>[];





  renderFrame: (frame: Frame, previous: Frame | undefined) => ReactNode;
};











export function HowToPlayFlowFigures<Frame>({
  figures,
  renderFrame,
}: HowToPlayFlowFiguresProps<Frame>) {

  const columnCount = Math.max(
    ...figures.map(({ frames }) => frames.length * 2 - 1),
  );

  const columnTemplate = Array.from({ length: columnCount }, (_, column) =>
    column % 2 === 0 ? "auto" : "max-content",
  ).join(" ");

  const stepLines = figures.flatMap(({ steps, returnStep }) =>
    [...steps, ...(returnStep === undefined ? [] : [returnStep])].map((step) =>
      step.split("/"),
    ),
  );
  const stepNameBox = {
    minWidth: `${Math.max(...stepLines.flat().map((line) => [...line].length))}em`,
    minHeight: `${Math.max(...stepLines.map((lines) => lines.length))}lh`,
  };
  const spanAllColumns = { gridColumn: `span ${columnCount}` };
  const captionColumns = { gridColumn: `1 / span ${columnCount}` };
  return (
    <HowToPlayExamplePanel arrangement="stacked">
      <div
        className="grid justify-center gap-x-2 gap-y-10"
        style={{ gridTemplateColumns: columnTemplate }}
      >
        {figures.map(({ frames, steps, returnStep, caption, count }) => (
          <figure
            key={caption}
            className="grid grid-cols-subgrid items-center gap-y-3"
            style={spanAllColumns}
          >
            {frames.map((frame, index) => (
              // biome-ignore lint/suspicious/noArrayIndexKey: 操作の順の姿は、並び順そのものが識別になる
              <Fragment key={index}>
                {index > 0 ? (
                  <span
                    aria-hidden="true"
                    className="flex min-w-7 flex-col items-center text-muted-foreground text-supporting"
                  >
                    <span
                      className="flex flex-col items-center justify-end"
                      style={stepNameBox}
                    >
                      {(steps[index - 1] ?? "").split("/").map((line) => (
                        <span key={line} className="block whitespace-nowrap">
                          {line}
                        </span>
                      ))}
                    </span>
                    <ArrowRight className="size-5 shrink-0" strokeWidth={2.5} />
                    {returnStep !== undefined && index === frames.length - 1 ? (
                      <>
                        <ArrowLeft
                          className="size-5 shrink-0"
                          strokeWidth={2.5}
                        />
                        <span
                          className="flex flex-col items-center justify-start"
                          style={stepNameBox}
                        >
                          {returnStep.split("/").map((line) => (
                            <span
                              key={line}
                              className="block whitespace-nowrap"
                            >
                              {line}
                            </span>
                          ))}
                        </span>
                      </>
                    ) : null}
                  </span>
                ) : null}
                <span aria-hidden="true" className="flex">
                  {renderFrame(frame, frames[index - 1])}
                </span>
              </Fragment>
            ))}
            { }
            { }
            <figcaption
              className="grid w-0 min-w-full grid-cols-[minmax(0,1fr)_auto] items-baseline gap-x-3 text-supporting"
              style={captionColumns}
            >
              <span>
                <HowToPlayPhrases text={caption} />
              </span>
              { }{" "}
              <span className="whitespace-nowrap">
                {`→ ${count.label} `}
                <span className="font-semibold text-body">{count.value}</span>
              </span>
            </figcaption>
          </figure>
        ))}
      </div>
    </HowToPlayExamplePanel>
  );
}
