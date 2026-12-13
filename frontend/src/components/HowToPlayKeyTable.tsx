import { HowToPlayPhrases } from "@/components/HowToPlayPhrases";
import { howToPlayLabelColumnsClassName } from "@/components/how-to-play-layout";
import { Kbd } from "@/components/ui/kbd";
import { cn } from "@/lib/utils";

/** キーボード操作1つ。押すキーと、その操作の短い説明（`/` で区切った文節の間でだけ折り返す）。 */
export type HowToPlayKey = {
  keys: readonly string[];
  description: string;
};

type HowToPlayKeyTableProps = {
  keys: readonly HowToPlayKey[];
};

export function HowToPlayKeyTable({ keys }: HowToPlayKeyTableProps) {
  return (
    <dl
      className={cn(
        "grid items-center gap-y-3",
        howToPlayLabelColumnsClassName,
      )}
    >
      {keys.map(({ keys: keyNames, description }) => (
        <div key={keyNames.join("+")} className="contents">
          <dt className="flex gap-1 whitespace-nowrap">
            {keyNames.map((key) => (
              <Kbd key={key} size="body">
                {key}
              </Kbd>
            ))}
          </dt>
          <dd className="text-body">
            <HowToPlayPhrases text={description} />
          </dd>
        </div>
      ))}
    </dl>
  );
}
