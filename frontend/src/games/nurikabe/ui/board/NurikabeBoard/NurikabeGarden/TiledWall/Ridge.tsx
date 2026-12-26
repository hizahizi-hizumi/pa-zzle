const ridgeClassNames = {
  calm: {
    bed: "stroke-(--nurikabe-wall)",
    top: "stroke-(--nurikabe-ridge)",
  },
  violating: {
    bed: "stroke-(--nurikabe-shu-tile)",
    top: "stroke-(--nurikabe-shu-ridge)",
  },
} as const;

type RidgeProps = {
  path: string;
  violating: boolean;
};

export function Ridge({ path, violating }: RidgeProps) {
  const classNames = ridgeClassNames[violating ? "violating" : "calm"];

  return (
    <>
      <path
        d={path}
        strokeWidth={24}
        strokeLinecap="square"
        className={classNames.bed}
      />
      <path
        d={path}
        strokeWidth={17}
        strokeLinecap="square"
        className={classNames.top}
      />
    </>
  );
}
