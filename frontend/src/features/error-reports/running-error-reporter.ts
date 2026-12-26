import { startErrorReporter } from "@/features/error-reports/error-reporter";

// 画面のコードを読み込む間の例外も受けられるよう、読み込まれた時点で受け始める。
export const errorReporter = startErrorReporter();
