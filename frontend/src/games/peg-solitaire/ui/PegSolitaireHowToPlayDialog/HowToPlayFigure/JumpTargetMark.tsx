import { HowToPlayVerdictMark } from "@/components/HowToPlayVerdictMark";

type JumpTargetMarkProps = {
  jumpable: boolean;
};

export function JumpTargetMark({ jumpable }: JumpTargetMarkProps) {
  return (
    <span className="pointer-events-none absolute inset-[28%]">
      <HowToPlayVerdictMark
        verdict={jumpable ? "allowed" : "disallowed"}
        placement="board-halo"
      />
    </span>
  );
}
