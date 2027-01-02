/** マスの真ん中を原点、マスの一辺を1とする。回す前と後でパイプが通らない、マスの四隅だけを塗る。 */
const cornerPath =
  "M-.5 -.5h.19l-.19 .19zM.5 -.5v.19l-.19 -.19zM.5 .5h-.19l.19 -.19zM-.5 .5v-.19l.19 .19z";

/** パイプを四隅から押さえる留め具。色は、置いた所の字の色で決まる。 */
export function LockMark() {
  return <path d={cornerPath} fill="currentColor" />;
}
