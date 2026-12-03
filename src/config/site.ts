/** サイト全体の設定。公開前にここを書き換える。 */
export const site = {
  name: 'みんなのミニツール集',
  /** 例: 'https://example.com'（末尾スラッシュなし）。OGP等で使う場合に設定 */
  url: 'https://minitools-jp.com',
  /** お問い合わせフォームなど外部リンク（Googleフォーム等）。空ならフッターに「準備中」表示 */
  contactUrl: 'https://docs.google.com/forms/d/e/1FAIpQLSc1smy_2Ie-8BmH7zk4MGLejJWINLQ5wvJayJA0-mO_Sz8sBw/viewform',
  /** 運営者名（プライバシーポリシー等に表示） */
  operator: 'みんなのミニツール集 運営者',
  /** Google AdSense のパブリッシャーID（例: 'ca-pub-1234567890123456'）。空なら広告は表示されない */
  adsenseClient: 'ca-pub-8533158495728230',
  copyrightSince: 2026,
} as const
