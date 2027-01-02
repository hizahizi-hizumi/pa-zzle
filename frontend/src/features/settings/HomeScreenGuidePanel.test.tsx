import { cleanup, render } from "@testing-library/react";
import { HomeScreenGuidePanel } from "@/features/settings/HomeScreenGuidePanel";
import {
  _private,
  homeScreenGuide,
} from "@/features/settings/home-screen-guide";

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  window.localStorage.clear();
  _private.resetCache();
});

describe("HomeScreenGuidePanel", () => {
  beforeEach(() => {
    vi.spyOn(navigator, "userAgent", "get").mockReturnValue(
      "Mozilla/5.0 (iPhone; CPU iPhone OS 18_7 like Mac OS X)",
    );
  });

  test("手順を出したら、見たことにすること", () => {
    render(<HomeScreenGuidePanel platform="iphone" />);
    const isUnseen = homeScreenGuide.isUnseen();

    expect(isUnseen).toBe(false);
  });
});
