import { isRecordObject } from "@pa-zzle/shared/type-guards";

/** 「戻る」で開いた元の画面へ戻る画面を、アプリの中から開くときに渡す。 */
export const openedFromScreenState = { openedFromScreen: true };

export function isOpenedFromScreen(state: unknown): boolean {
  return isRecordObject(state) && state.openedFromScreen === true;
}
