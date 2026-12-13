export function onHowToPlayScroll(
  target: Element,
  listener: () => void,
): () => void {
  function handleScroll(event: Event): void {
    if (event.target instanceof Node && event.target.contains(target)) {
      listener();
    }
  }
  document.addEventListener("scroll", handleScroll, {
    capture: true,
    passive: true,
  });
  return () => {
    document.removeEventListener("scroll", handleScroll, { capture: true });
  };
}
