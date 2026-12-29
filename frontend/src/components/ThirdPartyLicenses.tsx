import { useCallback, useEffect, useLayoutEffect, useState } from "react";

import { Button } from "@/components/ui/button";

const LICENSES_URL = "/licenses.txt";
// 応答が来ないまま待たせ続けないための上限。
const LICENSES_LOADING_LIMIT_MS = 15_000;

type LicensesLoading =
  | { status: "loading" }
  | { status: "loaded"; text: string }
  | { status: "failed" };

async function fetchLicenses(): Promise<string> {
  const response = await fetch(LICENSES_URL, {
    signal: AbortSignal.timeout(LICENSES_LOADING_LIMIT_MS),
  });
  // ファイルが無いと、配信元と開発サーバーは成功の応答で index.html を返す。
  const isHtml = response.headers.get("content-type")?.includes("text/html");
  if (!response.ok || isHtml) {
    throw new Error(`Failed to load the licenses: ${response.status}`);
  }
  return response.text();
}

type LicenseSection = {
  heading: { Tag: "h2" | "h3"; title: string } | null;
  body: string;
};

function splitLicenses(text: string): LicenseSection[] {
  return text.split(/^(?=## )/m).map((section) => {
    const [line = "", marks, title] = /^(##?) (.+)/.exec(section) ?? [];
    return {
      heading: title ? { Tag: marks === "#" ? "h2" : "h3", title } : null,
      body: section.slice(line.length).trim(),
    };
  });
}

export function ThirdPartyLicenses() {
  const [loading, setLoading] = useState<LicensesLoading>({
    status: "loading",
  });

  const load = useCallback(async () => {
    setLoading({ status: "loading" });
    setLoading(
      await fetchLicenses().then(
        (text) => ({ status: "loaded" as const, text }),
        () => ({ status: "failed" as const }),
      ),
    );
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const { status } = loading;
  // 読み込めなかったと出してから通信の復帰を待ち始めるまでに間があると、その間の復帰を逃す。
  useLayoutEffect(() => {
    if (status !== "failed") return;
    window.addEventListener("online", load);
    return () => window.removeEventListener("online", load);
  }, [status, load]);

  if (loading.status === "failed") {
    return (
      <>
        <p className="text-supporting">読み込めませんでした</p>
        <Button type="button" className="mt-2" onClick={load}>
          再読み込み
        </Button>
      </>
    );
  }
  if (loading.status === "loading") {
    return (
      // すぐ読み込めたときに一瞬だけ出て消えないよう、待たせてから出す。
      <p
        role="status"
        className="animate-in text-supporting fade-in fill-mode-backwards delay-(--duration-slow) duration-(--duration-normal) ease-enter motion-reduce:duration-0"
      >
        読み込んでいます
      </p>
    );
  }
  return (
    <div className="grid gap-6 wrap-anywhere">
      {splitLicenses(loading.text).map(({ heading, body }, index) => (
        // biome-ignore lint/suspicious/noArrayIndexKey: 読み込んだ後は並びが変わらない。
        <section key={index}>
          {heading && (
            <heading.Tag className="mb-1 text-supporting font-semibold">
              {heading.title}
            </heading.Tag>
          )}
          {body && (
            <pre className="whitespace-pre-wrap font-ui text-meta">{body}</pre>
          )}
        </section>
      ))}
    </div>
  );
}
