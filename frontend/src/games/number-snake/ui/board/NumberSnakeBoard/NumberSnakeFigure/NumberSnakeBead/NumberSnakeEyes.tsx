type NumberSnakeEyesProps = {
  /** 大きくして先を短くした頭に載せるか。 */
  snoutShortened: boolean;
};

const eyeSides = [-1, 1] as const;

/** 右を向いた頭の座標で描く両目。 */
export function NumberSnakeEyes({ snoutShortened }: NumberSnakeEyesProps) {
  return eyeSides.map((side) => (
    <g
      key={side}
      transform={
        snoutShortened
          ? `translate(26 ${side * 10.5}) scale(0.78)`
          : `translate(33 ${side * 11.5})`
      }
    >
      <circle r="6.5" className="fill-play-touch" />
      <circle cx="1.5" r="3.4" className="fill-play-fixed" />
    </g>
  ));
}
