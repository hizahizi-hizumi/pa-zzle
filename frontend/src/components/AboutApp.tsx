import { buildRevision } from "@/lib/internal-diagnostics";

const SHORT_REVISION_LENGTH = 7;

type AboutAppProps = {
  onOpenLicenses: () => void;
};

export function AboutApp({ onOpenLicenses }: AboutAppProps) {
  return (
    <dl className="grid gap-4 [&_dd]:mt-1 [&_dd]:text-pretty [&_dd]:text-supporting [&_dt]:text-body [&_dt]:font-medium">
      <div>
        <dt>プレイの記録</dt>
        <dd>
          この端末のブラウザに保存され、ほかの端末やブラウザには引き継がれません。iPhone
          では、Safari とホーム画面のアプリの記録も別々です。
        </dd>
        <dd>ブラウザのデータを消すと、記録も消えます。</dd>
      </div>
      <div>
        <dt>プライバシーポリシー</dt>
        <dd>プレイの記録は、どこにも送信していません。</dd>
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
            className="rounded-sm underline underline-offset-4 outline-none focus-visible:outline-2 focus-visible:outline-solid focus-visible:outline-offset-2 focus-visible:outline-ring"
          >
            第三者の著作権表示
          </button>
        </dd>
      </div>
      <div>
        <dt>連絡先</dt>
        <dd>招待してくれた人に、直接ご連絡ください。</dd>
      </div>
      {buildRevision !== null && (
        <div>
          <dt>バージョン</dt>
          <dd>{buildRevision.slice(0, SHORT_REVISION_LENGTH)}</dd>
        </div>
      )}
    </dl>
  );
}
