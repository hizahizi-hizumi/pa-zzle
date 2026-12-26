import { cleanup, render, screen } from "@testing-library/react";

import { AboutApp } from "@/components/AboutApp";

const diagnostics = vi.hoisted(() => ({
  buildRevision: null as string | null,
}));
vi.mock("@/lib/internal-diagnostics", () => diagnostics);

afterEach(() => {
  cleanup();
  diagnostics.buildRevision = null;
});

describe("AboutApp", () => {
  describe("ビルドの版が分かる場合", () => {
    beforeEach(() => {
      diagnostics.buildRevision = "abcdef1234567890";
      render(<AboutApp onOpenLicenses={vi.fn()} />);
    });

    test("版の先頭7文字をバージョンとして出すこと", () => {
      const version = screen.getByText("abcdef1");

      expect(version).toBeTruthy();
    });
  });

  describe("ビルドの版が分からない場合", () => {
    beforeEach(() => {
      render(<AboutApp onOpenLicenses={vi.fn()} />);
    });

    test("バージョンの項目を出さないこと", () => {
      const version = screen.queryByText("バージョン");

      expect(version).toBeNull();
    });
  });
});
