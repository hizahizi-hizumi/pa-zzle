import { buildRevision } from "@/lib/internal-diagnostics";

const SHORT_REVISION_LENGTH = 7;

type AboutAppProps = {
  /** まだサーバーと送受信していなければ null。 */
  recordOwnerId: string | null;
  onOpenLicenses: () => void;
};

export function AboutApp({ recordOwnerId, onOpenLicenses }: AboutAppProps) {
  return (
    <dl className="grid gap-4 [&_dd]:mt-1 [&_dd]:text-pretty [&_dd]:text-supporting [&_dt]:text-body [&_dt]:font-medium">
      <div>
        <dt>プレイの記録</dt>
        <dd>
          ログインごとに保存され、同じログインのほかの端末にも引き継がれます。
        </dd>
        <dd>途中の盤面は、タブやアプリを閉じると消えます。</dd>
        <dd>まだ送れていない記録は、ブラウザのデータを消すと消えます。</dd>
      </div>
      <div>
        <dt>プライバシーポリシー</dt>
        <dd>
          プレイの記録（問題・成績・時刻・途中経過・端末を見分ける番号など）は、端末間の引き継ぎとパズルの改善のために、Cloudflare
          に保存します。
        </dd>
        <dd>
          不具合を直すために、端末の種類（OS・ブラウザなど）と起きたエラー（場所・問題など）も保存し、エラーは90日を過ぎると消します。
        </dd>
        <dd>
          配信に使う Cloudflare に、IP
          アドレスなどのアクセス情報が残ることがあります。
        </dd>
        <dd>
          ログインに使うメールアドレスは Cloudflare Access
          が管理し、このアプリは保存しません。
        </dd>
      </div>
      <div>
        <dt>著作権</dt>
        <dd>ソースコードと問題データの無断利用を禁じます。</dd>
        <dd>
          <button
            type="button"
            onClick={onOpenLicenses}
            className="relative touch-target rounded-sm underline underline-offset-4 outline-none focus-visible:outline-2 focus-visible:outline-solid focus-visible:outline-offset-2 focus-visible:outline-ring"
          >
            第三者の著作権表示
          </button>
        </dd>
      </div>
      <div>
        <dt>連絡先</dt>
        <dd>
          感想や不具合、記録の削除は、招待してくれた人に直接ご連絡ください。
        </dd>
      </div>
      {buildRevision !== null && (
        <div>
          <dt>バージョン</dt>
          <dd>{buildRevision.slice(0, SHORT_REVISION_LENGTH)}</dd>
        </div>
      )}
      {recordOwnerId !== null && (
        <div>
          <dt>記録ID</dt>
          <dd className="select-all">{recordOwnerId}</dd>
        </div>
      )}
    </dl>
  );
}
