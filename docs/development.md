# Annivell の開発

要件と設計方針の正本はハンドオフ文書で、リポジトリには含めず手元で管理する。

M3（初期実用版）は完了。毎月のくり返し、記念日ごとのテーマカラーと表示文言は見送った。M4（リリース準備）は、バックアップと復元、全データの削除、アプリ情報まで実装した。残りは、性能などの実機での確認と、公開するかどうかの決定。

## 構成

- `src/domain/`：日付計算、写真の位置の計算、一覧の並べ替え・絞り込み・検索、星座・十干・干支、二十四節気・七十二候、月相。React Native に依存しない
- `src/anniversaries/`：記念日（SQLite）と写真（ファイル）の保存。iPhone の中だけに置く
- `src/notifications/`：端末内の通知の予約。何をいつ知らせるかの計算は `src/domain/notifications/`
- `src/contacts/`：連絡先の読み込みと変換。連絡先はアプリ内に保存しない。電話とメールは、人物の画面を開いたときにその人の分だけを読む
- `src/settings/`、`src/i18n/`：設定の保存、日英の文言と日付の書式
- `src/app/`：画面の経路（Expo Router）。中身は `src/screens/`、共通部品は `src/ui/`
- `modules/menu-button/`：一覧の右上のメニュー（Swift）。標準の `Stack.Toolbar.Menu` は、メニューの外をタップすると下の行まで反応するため、開いている間だけ画面を透明な覆いで守る
- `.github/workflows/ios-unsigned.yml`：未署名 IPA のビルド（手動実行のみ）
- `.github/workflows/screenshots.yml`：README 用のスクリーンショットの撮影（手動実行のみ）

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

## スクリーンショットを撮り直す

1. GitHub の Actions →「Screenshots」→ Run workflow で、ライトかダークを選ぶ
2. 完了後、成果物の `screenshots` をダウンロードし、幅603ピクセルに縮小して `docs/screenshots/` に置く

iOS シミュレータに架空の連絡先と記念日を入れ、Maestro で画面を開いて撮る（`scripts/screenshots/`）。撮影は約12分。アプリの中身が前回と違うときは、ビルドに約10分が加わる。

- 人物と記念日は `demo.ts` で変える。日付は撮影日から逆算する。記念日の写真には `photos/` の風景イラストを使う。
- 撮る画面は `flow.yaml` で変える。画面の文言を変えたら、ここも合わせる。
- 失敗したときは、最後の画面が `failed.png` として成果物に入る。

## 実装済みの要件

| 要件 | 実装 | 補足 |
|---|---|---|
| BD-01〜09 | `domain/people/lists.ts`、`screens/BirthdaysScreen.tsx` | 「N日以内」は今日とN日後の両端を含む。お気に入りでの絞り込みと、非表示の人の設定を含む |
| BD-11（一部） | `contacts/lists.ts`、`ui/useListTabs.tsx` | 「連絡先」アプリのリストを、誕生日と生年月日の一覧の上にタブで出す。読むだけで、保存も編集もしない。同じ名前のリストは1つにまとめる。設定でオフにできる。誕生日の手入力は未対応 |
| BT-01〜06 | `domain/people/lists.ts`、`screens/BirthdatesScreen.tsx` | 絞り込みは年代別 |
| PERSON-01〜08 | `screens/PersonScreen.tsx`、`screens/PersonItemsScreen.tsx`、`contacts/useContactMethods.ts` | 星座は一般的な月日の区切り、十干と干支（十二支）は西暦の年。次の節目は100日、500日、その後は1,000日ごと。長寿のお祝いは満年齢で数え、迎える1年前からその年齢でいる間だけ出す。誕生石は、日本語では2021年改訂の一覧、英語では Jewelers of America の一覧。季節（二十四節気と七十二候）は、太陽の位置から日本時間で計算し、名前と読みは国立天文台の暦Wikiに合わせる。月相も日本時間で計算し、新月・上弦・満月・下弦は、その瞬間を含む日だけに出す。和暦・数え年・長寿のお祝い・季節は日本語で表示しているときだけ出し、和暦（年と和風月名）は1873年より前は出さない。連絡先はアプリから書き換えず、iOS の連絡先の画面で編集する |
| AN-01〜09 | `domain/anniversaries/`、`anniversaries/repository.ts`、`screens/Anniversar*Screen.tsx` | 一覧は経過日数と近日の2つ |
| AN-10 | `anniversaries/photos.ts`、`ui/PhotoAnniversary.tsx`、`screens/AnniversaryShareScreen.tsx` | 写真は1件に1枚。メモと記念画像の共有を含む。テーマカラーと表示文言は見送り |
| AN-12 | `ui/PersonPicker.tsx`、`contacts/useLinkedPerson.ts`、`anniversaries/repository.ts` | 記念日1件に1人まで。誕生日のない連絡先も選べる |
| AN-13 | `domain/anniversaries/tags.ts`、`ui/TagPicker.tsx`、`screens/AnniversariesScreen.tsx` | お気に入り、タグ、人物で絞り込む。イベント種別はタグで代える |
| AN-11、NOT-01〜08、11 | `domain/notifications/`、`notifications/`、`screens/NotificationSettingsScreen.tsx` | 誕生日と記念日で別々に、7日前・前日・当日から選ぶ。個別の設定はオンとオフだけ |
| 12.3 データ管理 | `backup/`、`screens/BackupScreen.tsx`、`screens/SettingsScreen.tsx`、`screens/AboutScreen.tsx` | バックアップと復元、全データの削除、バージョンとプライバシーの説明 |
| I18N-01〜07 | `i18n/` | 表示言語は日本語と英語で、iOS の設定に合わせる。アプリ内では選ばず、設定アプリのアプリ別の言語で変える |

旧暦などグレゴリオ暦以外の誕生日しかない連絡先は、変換せずに件数だけを知らせる。生年が1604年の場合は、生年なしを表す仮の年とみなして生年不明にする。

### バックアップ

- 設定の「バックアップ」で、記念日、写真、設定を1つの ZIP に書き出す（`src/backup/`）。圧縮はしないので、PC でも `annivell.json` と `photos/` を取り出せる。暗号化はしない。
- 連絡先は ID だけを入れる。別の iPhone では ID が合わないことがあり、その場合も記念日は残る。
- 読み込むときは、写真も含めて全体を検査してから、足すか置き換えるかを選ぶ。1か所でも壊れていれば何も変えない。
- 記念日はまとめて書き込み、失敗したら元のまま。設定と人物の印は保存場所が別なので最後に書き、失敗したら知らせる。
- 全データの削除は、空の内容への置き換えとして行う（`useReplaceData.ts`）。アプリ内に残っている共有用のバックアップも消す。連絡先の許可と、外に保存したバックアップはそのまま。
- 形を変えるときは `format.ts` の `FORMAT_VERSION` を増やし、古い版も読めるようにする。PC で圧縮し直した ZIP は読めない。

### 記念日のデータ

- 経過日数や次の節目は保存せず、表示のたびに計算する。
- 表の形を変えるときは、`repository.ts` の `MIGRATIONS` の末尾に足す。公開済みの項目は書き換えない。
- 読み取れない行は消さずに残し、一覧の下に件数を出す。
- 日付の選択は1600年から2999年まで。標準の日付選択が、古い日付をユリウス暦で扱うため。

### 人物との関連付け

- 表 `anniversary_contacts` に、記念日と連絡先の ID だけを保存する。名前などの写しは持たない。後から1件に複数の人物を付けられる形にしてある。
- 連絡先が削除されたり、アクセスの許可が変わったりしても、記念日と関連付けは消さない。許可を戻せば元どおり表示され、編集画面で選び直すこともできる。
- 人物と記念日の画面は4つのタブそれぞれに置き、タブを移らずに行き来する。経路は `ui/useTabPaths.ts` で決める。

### お気に入りとタグ

- 記念日のお気に入りは `anniversaries` の列、タグは表 `anniversary_tags` に名前のまま保存する。どの記念日にも使わないタグは残らない。
- 大小文字と全半角だけが違うタグは、同じものとして扱う。
- 人物のお気に入りは、連絡先の ID だけをアプリ内に保存する。
- 一覧の行の左スワイプ（`ui/SwipeRow.tsx`）は「メール」に合わせ、行の幅の半分を越えて払うとそのまま実行する。非表示は設定から戻せるので確認せず、元に戻せない削除だけ確認する。同じ操作は長押しのメニューにも置く。
- 一覧の複数選択は `ui/useSelection.ts`、ボタンと一括操作は `ui/SelectionBar.tsx`。選んだ後に検索で隠れたものも選んだままで、題名の数に含める。「すべて選択」の対象は、見えているものだけ。選択中は `ui/TabBarVisibility.tsx` でタブバーを隠す。
- 非表示の人も同じく ID だけを保存する。誕生日と生年月日の一覧、検索、誕生日の通知から外し、記念日と人物を選ぶ画面には影響しない。
- 絞り込みは保存せず、アプリを開き直すと解除する。

### 記念日の写真

- iOS 標準の選択画面で1枚を選ぶ。写真ライブラリへの許可は求めない。カメラとマイクの権限も付けない。
- 縮小した写し（全画面用と一覧用）をアプリ内に作り、記念日にはファイル名だけを保存する。元の写真は変えない。
- どの記念日からも使われていない写しは、記念日の保存・削除時と起動時に消す。記念日を読み込めなかったときは消さない。
- 写真の位置・大きさ・向きは、写しを切り抜かずに数値で保存する（`domain/photo/framing.ts`）。枠の形によらない値なので、全画面・正方形・一覧で同じ調整を使い、何度でもやり直せる。
- 写真がないときの色は `domain/photo/background.ts` で決める。色を選んでいない記念日（0.5.0 以前に登録したもの）は、id から決めた色になる。
- 記念画像は、共有するときだけ作る。正方形と画面サイズの2種類で、保存先や送り先は iOS の共有シートで選ぶ。
- 共有シートの「画像を保存」のために、写真への追加だけの許可（`NSPhotoLibraryAddUsageDescription`）の説明を入れている。許可を求めるのは、初めて保存するとき。
- `react-native-view-shot` の型をビルド済みの定義で読むため、`tsconfig.json` の `customConditions` を空にしている。

### 通知

- 端末内で予約する通知だけを使う。`enableRemoteNotifications` を `false` にし、プッシュ通知の権限を付けない。
- iOS が予約できるのは64件まで。同じ日の分を1件にまとめ、近い日から64日分（最長で約2年先まで）を予約する。
- 起動・復帰時と、連絡先・記念日・設定が変わったときに計算し直し、変わった分だけ予約を入れ替える。連絡先を読めなかったときは、今の予約を残す。
- 長い間アプリを開かないと、予約が尽きて届かなくなる。連絡先の変更も、次に開くまで反映されない。
- 通知しない人は、連絡先の ID だけをアプリ内に保存する。

### 既知の制約

アプリ内で許可範囲を変える `Contact.presentAccessPicker()` は、実機で空白の画面になるため使わない（[iOS の不具合](https://github.com/expo/expo/issues/46977)）。

`assets/splash-blank.png` は透明な画像。`expo-splash-screen` は画像がないと起動画面の背景色を反映しないため、ロゴができるまで置いておく。

実機での確認項目は [device-checklist.md](device-checklist.md) にまとめる。
