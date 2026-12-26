import { cleanup, render, screen } from "@testing-library/react";

import type * as recordSyncStatus from "@/features/records/read-record-sync-status";
import { RecordSyncProblemNotice } from "@/features/settings/SettingsDialog/RecordSyncProblemNotice";

const syncStatus = vi.hoisted(() => ({
  problem: null as ReturnType<typeof recordSyncStatus.getRecordSyncProblem>,
}));
vi.mock("@/features/records/read-record-sync-status", () => ({
  getRecordSyncProblem: () => syncStatus.problem,
  subscribeRecordSyncStatus: () => () => {},
}));

afterEach(() => {
  cleanup();
  syncStatus.problem = null;
});

describe("RecordSyncProblemNotice", () => {
  describe("送れない理由が無い場合", () => {
    test("何も出さないこと", () => {
      const { container } = render(<RecordSyncProblemNotice />);

      expect(container.textContent).toBe("");
    });
  });

  describe("ログインが切れた場合", () => {
    beforeEach(() => {
      syncStatus.problem = "login-required";
      render(<RecordSyncProblemNotice />);
    });

    test("送れないことと、ログインし直すボタンを出すこと", () => {
      const notice = screen.getByText("ログインが切れ、記録を送れません。");
      const button = screen.getByRole("button", { name: "ログインし直す" });

      expect(notice).toBeTruthy();
      expect(button).toBeTruthy();
    });
  });

  describe("端末の記録が別のログインのものの場合", () => {
    beforeEach(() => {
      syncStatus.problem = "owner-mismatch";
      render(<RecordSyncProblemNotice />);
    });

    test("送れないことと、アプリのトップへ戻ってくるログアウトの入口を出すこと", () => {
      const notice = screen.getByText(
        "この端末の記録は別のログインのものなので、送れません。",
      );
      const link = screen.getByRole("link", { name: "ログインを替える" });
      const url = new URL(link.getAttribute("href") ?? "", window.origin);

      expect(notice).toBeTruthy();
      expect(url.pathname).toBe("/cdn-cgi/access/logout");
      expect(url.searchParams.get("returnTo")).toBe(`${window.origin}/`);
    });
  });
});
