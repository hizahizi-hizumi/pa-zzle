import { HowToPlayVerdict } from "@/components/HowToPlayVerdict";
import { wadoKaichinPlaces } from "@/games/wado-kaichin/puzzle/rules";
import { describeWordCount } from "@/games/wado-kaichin/ui/WadoKaichinHowToPlayDialog/MadeWords";

type WordsVerdictProps = {
  /** 真ん中の漢字でできている熟語。 */
  words: readonly string[];
};

/** 4つとも熟語になったかの判定に、できている熟語を添える。 */
export function WordsVerdict({ words }: WordsVerdictProps) {
  return (
    <HowToPlayVerdict
      verdict={
        words.length === wadoKaichinPlaces.length ? "allowed" : "disallowed"
      }
      labels={{
        allowed: "4つとも熟語",
        disallowed: describeWordCount(words.length),
      }}
      ruleReason={words.length === 0 ? undefined : words.join("・")}
    />
  );
}
