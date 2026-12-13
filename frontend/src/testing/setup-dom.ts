Object.defineProperty(document, "getAnimations", {
  configurable: true,
  value: () => [],
});
Object.defineProperty(Element.prototype, "getAnimations", {
  configurable: true,
  value: () => [],
});

afterEach(() => {
  for (let index = window.sessionStorage.length - 1; index >= 0; index--) {
    const key = window.sessionStorage.key(index);
    if (key?.startsWith("pa-zzle.active-play.v1.")) {
      window.sessionStorage.removeItem(key);
    }
  }
});
