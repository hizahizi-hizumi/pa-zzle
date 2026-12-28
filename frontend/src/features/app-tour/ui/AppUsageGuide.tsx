const usages = [
  {
    name: "ピース",
    description:
      "1つが1問で、押すと選べます。解いた問題は、成績に応じた色が付きます。",
  },
  {
    name: "ランダムに遊ぶ",
    description:
      "選んだレベルから1問出ます。解いた問題を出さないようにするなど、出す問題は設定の「ランダム出題」で選べます。",
  },
  {
    name: "パズルを開いた画面のメニュー",
    description:
      "遊び方（ルール・操作・採点・チュートリアル）、全レベルの進み具合、問題の絞り込み、そのパズルの成績があります。",
  },
  {
    name: "記録",
    description: "全パズルの成績を、パズルの一覧の下から見られます。",
  },
] as const;

export function AppUsageGuide() {
  return (
    <dl className="grid gap-4">
      {usages.map(({ name, description }) => (
        <div key={name}>
          <dt className="text-body font-medium">{name}</dt>
          <dd className="mt-1 text-supporting text-pretty">{description}</dd>
        </div>
      ))}
    </dl>
  );
}
