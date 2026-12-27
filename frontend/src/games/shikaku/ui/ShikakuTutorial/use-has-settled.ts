import { useEffect, useState } from "react";

/** `subject` が今の物になってから `delayMs` が過ぎたか。`delayMs` が `null` の間は計らない。 */
export function useHasSettled(
  subject: object,
  delayMs: number | null,
): boolean {
  const [settledSubject, setSettledSubject] = useState<object | null>(null);

  useEffect(() => {
    if (delayMs === null) {
      return;
    }
    const timer = window.setTimeout(() => setSettledSubject(subject), delayMs);
    return () => window.clearTimeout(timer);
  }, [subject, delayMs]);

  return delayMs !== null && settledSubject === subject;
}
