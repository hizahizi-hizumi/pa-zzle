import { HowToPlayVerdict } from "@/components/HowToPlayVerdict";
import { wadoKaichinPlaces } from "@/games/wado-kaichin/puzzle/rules";

type WordsVerdictProps = {
  /** できている熟語。真ん中が空いている間は null。 */
  words: readonly string[] | null;
};

/** 4つとも熟語になったかの判定に、できている熟語を添える。 */
export function WordsVerdict({ words }: WordsVerdictProps) {
  const count = words?.length ?? 0;
  return (
    <HowToPlayVerdict
      verdict={
        words === null
          ? "incomplete"
          : count === wadoKaichinPlaces.length
            ? "allowed"
            : "disallowed"
      }
      labels={{
        allowed: "4つとも熟語",
        disallowed: count === 0 ? "熟語は無い" : `熟語は${count}つ`,
      }}
      ruleReason={count === 0 ? undefined : words?.join("・")}
    />
  );
}
