# Annivell

連絡先の誕生日と、自分で登録した記念日を管理する iPhone アプリ。要件と設計方針の正本はハンドオフ文書で、リポジトリには含めず手元で管理する。

現在は M1（誕生日の中核）。記念日の登録は M2 で実装する。

## 構成

- `src/domain/`：日付計算、一覧の並べ替え・絞り込み・検索、星座・十二支。React Native に依存しない
- `src/contacts/`：連絡先の読み込みと変換。連絡先はアプリ内に保存しない
- `src/settings/`、`src/i18n/`：設定の保存、日英の文言と日付の書式
- `src/app/`：画面の経路（Expo Router）。中身は `src/screens/`、共通部品は `src/ui/`
- `.github/workflows/ios-unsigned.yml`：未署名 IPA のビルド（手動実行のみ）

`ios/` は毎回生成するため、リポジトリに含めない。ネイティブ設定は `app.json` で変更する。

## 開発（WSL2）

```bash
npm ci
npm run check:native
npm run typecheck
npm test
```

## iPhone に入れる（Mac なし）

無料 Apple ID での導入は Expo 公式の案内にない経路だが、Release 版で導入と起動を確認済み（2026-12-30）。

1. GitHub の Actions →「iOS unsigned build」→ Run workflow。最初は `Release` を選ぶ
2. 完了後、成果物をダウンロードして展開し、`Annivell-unsigned.ipa` を取り出す
3. Windows の Sideloadly で iPhone に入れる
4. iPhone のデベロッパモードを有効にし、設定 → 一般 → VPN とデバイス管理で開発元を信頼する

無料 Apple ID の署名は7日で切れる。切れたら同じ IPA を入れ直す。

`Debug` 版は PC の開発サーバー（`npx expo start`）に接続して使い、画面やロジックの変更を再ビルドなしで反映できる。

## 実装済みの要件（M1）

| 要件 | 実装 | 補足 |
|---|---|---|
| BD-01〜08 | `domain/people/lists.ts`、`screens/BirthdaysScreen.tsx` | 「N日以内」は今日とN日後の両端を含む |
| BT-01〜06 | `domain/people/lists.ts`、`screens/BirthdatesScreen.tsx` | 絞り込みは年代別 |
| PERSON-01〜03 | `screens/PersonScreen.tsx` | 星座は一般的な月日の区切り、十二支は西暦の年 |
| I18N-01〜07 | `i18n/` | 表示言語は、iPhone の設定に合わせる・日本語・English |

旧暦などグレゴリオ暦以外の誕生日しかない連絡先は、変換せずに件数だけを知らせる。生年が1604年の場合は、生年なしを表す仮の年とみなして生年不明にする。

## 実機で確かめること

| 確認 | 期待する結果 |
|---|---|
| 4つのタブ、戻る操作 | 切り替えても、開いていた画面が保たれる |
| 右上のメニュー | 期間・年代・並び順が変わり、選択中の項目に印が付く。期間と並び順は再起動後も残る |
| 検索 | ふりがな・カタカナ・英字で見つかり、期間の絞り込みと併用できる |
| 連絡先の写真 | 一覧と詳細に出る。設定で一覧の写真を消せる |
| 一部の連絡先だけ許可 | 一覧の上に案内が出る。「設定で変更」から範囲を変えて戻ると反映される |
| 許可しない | 誕生日の2タブに案内が出て、記念日と設定は開ける |
| 連絡先アプリで編集して戻る | 内容が更新される |
| 表示言語 | 3つの選択肢がすぐに切り替わる |
| ダークモード、大きい文字 | 文字が読め、値が切れない |
| VoiceOver | 1行が「名前、日付、残り日数、年齢」と読まれる |

アプリ内で許可範囲を変える `Contact.presentAccessPicker()` は、実機で空白の画面になるため使わない（[iOS の不具合](https://github.com/expo/expo/issues/46977)）。

一覧と詳細には実際の氏名と生年月日が出る。画面を共有するときは、架空の連絡先だけを許可した状態で撮る。
