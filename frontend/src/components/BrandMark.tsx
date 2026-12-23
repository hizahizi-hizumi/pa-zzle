import { BrandLogo } from "@/components/BrandMark/BrandLogo";

type BrandMarkProps = {
  size?: "default" | "compact" | "title";
};

export function BrandMark({ size = "default" }: BrandMarkProps) {
  return (
    <span
      role="img"
      aria-label="pa-zzle"
      // ブランド色は暗い配色の値を持たないので、暗い面では前景色で示す。
      className="inline-flex items-center text-brand-foreground dark:text-foreground"
    >
      <BrandLogo size={size} />
    </span>
  );
}
