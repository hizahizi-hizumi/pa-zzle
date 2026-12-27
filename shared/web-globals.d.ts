// ブラウザと Worker のどちらにもある API のうち、shared が使うものだけを宣言する。
// lib に DOM を足すと、Worker に無い window なども型検査を通ってしまう。
declare class TextEncoder {
  encode(input: string): Uint8Array;
}
