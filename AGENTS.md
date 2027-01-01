# ひとこよみ（Hitokoyomi）

誕生日と記念日をまとめて見る iPhone アプリ。Expo（React Native）と TypeScript で作り、ウィジェットなどは Swift で書く。

- [docs/development.md](docs/development.md)：目的、構成、開発手順、仕様と設計の正本
- [docs/roadmap.md](docs/roadmap.md)：1.0 までの予定と、入れないと決めたもの
- [docs/device-checklist.md](docs/device-checklist.md)：実機での確認項目

## 作業の決まり

- 指示がない限り、コミット、プッシュ、タグ付け、リリース、公開、外部サービスへの登録をしない。Git の履歴も書き換えない。
- 実在の人の連絡先、氏名、生年月日、写真、電話番号、メールアドレスを、コード、テスト、画像、文書、ログ、外部サービスに入れない。実在の出来事に由来する日付も使わない。例には架空のものを使う。このリポジトリは公開している。
- ほかのアプリの画面、ロゴ、アイコン、配色、文言、コードを写さない。
- 分析や広告の SDK を入れない。ライブラリを足すときは、先に理由を示して確かめる。
- iOS や Expo の仕様は推測で決めず、公式の文書と、使っている版で確かめる。
- 仕様を変えたら、docs も同じ変更で直す。確かめられなかったことは、確かめていないと伝える。

## コミットメッセージ

- 件名は `type(scope): summary` の形で、72文字以内にする。summary は英語の動詞の原形で始める。
- 件名の後に空行を1行入れ、本文は日本語で次の項目を書く。
  - 目的
  - 変更要点
  - 検証
  - 未検証事項
  - 該当Feature（ある場合のみ）

## 確かめ方

```bash
npm run check:native
npm run typecheck
npm run lint
npm test
```

開発に使える Mac はない（WSL2）。iOS のビルドは GitHub Actions で行う。
