type ShuttleParkingPersonShapeProps = {
  fill: string;
};

/** 足元の中央を原点に、`PERSON_SIZE` の大きさで描く。 */
export function ShuttleParkingPersonShape({
  fill,
}: ShuttleParkingPersonShapeProps) {
  return (
    <g fill={fill}>
      <path d="M44 0V-36A44 42 0 0 0 -44 -36V0Z" />
      <circle cy="-114" r="30" />
    </g>
  );
}
