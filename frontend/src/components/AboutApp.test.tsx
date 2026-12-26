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
      render(<AboutApp recordOwnerId={null} onOpenLicenses={vi.fn()} />);
    });

    test("版の先頭7文字をバージョンとして出すこと", () => {
      const version = screen.getByText("abcdef1");

      expect(version).toBeTruthy();
    });
  });

  describe("ビルドの版が分からない場合", () => {
    beforeEach(() => {
      render(<AboutApp recordOwnerId={null} onOpenLicenses={vi.fn()} />);
    });

    test("バージョンの項目を出さないこと", () => {
      const version = screen.queryByText("バージョン");

      expect(version).toBeNull();
    });
  });

  describe("記録の持ち主が決まっている場合", () => {
    beforeEach(() => {
      render(<AboutApp recordOwnerId="user-1" onOpenLicenses={vi.fn()} />);
    });

    test("記録ID を出すこと", () => {
      const terms = screen.getAllByRole("term").map((term) => term.textContent);
      const recordOwnerId = screen.getByText("user-1");

      expect(terms.at(-1)).toBe("記録ID");
      expect(recordOwnerId).toBeTruthy();
    });
  });

  describe("記録の持ち主が決まっていない場合", () => {
    beforeEach(() => {
      render(<AboutApp recordOwnerId={null} onOpenLicenses={vi.fn()} />);
    });

    test("記録ID の項目を出さないこと", () => {
      const term = screen.queryByText("記録ID");

      expect(term).toBeNull();
    });
  });
});
