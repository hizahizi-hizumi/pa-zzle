export type LoadableJson<Value> = {
  /** 失敗した後に呼ぶと、読み込み直す。 */
  load: () => Promise<void>;
  store: (json: unknown) => void;
  isLoaded: () => boolean;
  get: () => Value;
};

type LoadableJsonSource<Value> = {
  url: string;
  /** エラーの文で、何の読み込みかを示す名前。 */
  name: string;
  parse: (json: unknown) => Value;
};

// 応答が来ないまま待たせ続けないための上限。圧縮して150KBまでなら、100kbps ほどの遅い回線でも読み終わる。
const LOADING_LIMIT_MS = 15_000;

/** 配信物の入口に含めず、要るときに取りに行く JSON ファイル。 */
export function createLoadableJson<Value>({
  url,
  name,
  parse,
}: LoadableJsonSource<Value>): LoadableJson<Value> {
  let loaded: { value: Value } | undefined;
  let loading: Promise<void> | undefined;

  // 読み込み失敗後も再取得できるよう、動的importではなくfetchを使う。
  async function fetchJson(): Promise<unknown> {
    const response = await fetch(url, {
      signal: AbortSignal.timeout(LOADING_LIMIT_MS),
    });
    if (!response.ok) {
      throw new Error(`Failed to load the ${name}: ${response.status}`);
    }
    return response.json();
  }

  function store(json: unknown): void {
    loaded = { value: parse(json) };
  }

  return {
    load() {
      loading ??= fetchJson().then(
        store,
        function forgetFailedLoading(error: unknown) {
          loading = undefined;
          throw error;
        },
      );
      return loading;
    },
    store,
    isLoaded() {
      return loaded !== undefined;
    },
    get() {
      if (!loaded) {
        throw new Error(`The ${name} is not loaded`);
      }
      return loaded.value;
    },
  };
}
