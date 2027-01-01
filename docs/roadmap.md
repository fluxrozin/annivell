# 1.0 までの予定

0.9.0（a4fa672）への外部レビュー3本を、2027-01-01 にコードと照らし合わせた。挙がった機能追加案は、すべて 1.0 に入れると決めた。その後、Apple Watch だけは外した（理由は「1.0 の後に回すもの」）。終わった項目はここから消し、仕様は [development.md](development.md) に書く。

段階は番号の順に進める。データの形を変えるものを段階2に集め、データベースの移行とバックアップの版上げを何度も繰り返さないようにする。

## 段階1：不具合と説明を直す

実装済み。[device-checklist.md](device-checklist.md) での確認が残っている。

## 段階2：データの土台

実装済み。仕様は [development.md](development.md) に書いた。[device-checklist.md](device-checklist.md) での確認が残っている。写真の撮影日を付加情報から自動で入れることは、していない。

## 段階3：時間の発見

実装済み。仕様は [development.md](development.md) に書いた。[device-checklist.md](device-checklist.md) での確認が残っている。

## 段階4：一覧とカレンダー

実装済み。仕様は [development.md](development.md) に書いた。[device-checklist.md](device-checklist.md) での確認が残っている。

## 段階5：通知

実装済み。仕様は [development.md](development.md) に書いた。[device-checklist.md](device-checklist.md) での確認が残っている。

## 段階6：写真と共有

実装済み。仕様は [development.md](development.md) に書いた。[device-checklist.md](device-checklist.md) での確認が残っている。

## 段階7：iOS との連携

ウィジェットとショートカットは実装済み。仕様は [development.md](development.md) に書いた。[device-checklist.md](device-checklist.md) での確認が残っている。

## 段階8：公開の前

説明、設定の並び、確認項目、README のスクリーンショットは、1.0 の機能に合わせて直した。暗号の申告は [development.md](development.md) にまとめた。残りは次のとおり。

- 実機確認は内部 TestFlight に一本化する。旧開発版のバックアップを先に確保し、0.9.0 で署名、送信、復元とウィジェットの共有を試す。手順は [development.md](development.md) にある。
- 公開に必要な修正を終えてから 1.0.0 に上げ、TestFlight で [実機確認](device-checklist.md) を行う。
- [公開手順](release.md) に沿って、確認に合格した同じビルドを審査に出す。一般配布は App Store に限る。

App Store に出す場合は、次のことも済ませる。

- 「ひとこよみ」と Hitokoyomi の、商標と App Store での重複を調べる（2027-01-01 の時点で未調査。改名前の Annivell の調査は使えない）。主に見るのは第9類（アプリ、ソフトウェア）で、読みの近いものも含める。調べる先は [J-PlatPat](https://www.j-platpat.inpit.go.jp/)、[USPTO](https://tmsearch.uspto.gov/)、[TMview](https://www.tmdn.org/tmview/)、[WIPO](https://branddb.wipo.int/)。迷うときは、公開や出願の前に専門家に相談する。
- プライバシーポリシーとサポートの連絡先を用意し、データ収集の申告を実装に合わせる。
- 英語の文言を、英語を母語とする人に見てもらう。

## 1.0 の後に回すもの

- **Apple Watch**：次の誕生日と記念日。1.0 公開後に TestFlight での実機確認を含めて再検討する。内容は WatchConnectivity で送る。
- **ウィジェットの保存先を App Group の共有コンテナに移す**：1.0 では App Group 名を使ってキーチェーンを共有する。将来は[共有コンテナ](https://developer.apple.com/documentation/foundation/filemanager/containerurl(forsecurityapplicationgroupidentifier:))に移し、キーチェーンの古い内容の消去、端末バックアップからの除外、ロック中の読み取りを確かめる。
- **iCloud Drive への自動バックアップ**（設計は未決）：同期より先に作る。今の書き出しと復元を使い、変更があったときだけ保存して、古い世代も残す案。自動で暗号化する方法（今はパスフレーズを保存しない）、全データの削除で iCloud の分も消すか、写真の容量の見せ方を、先に決める。App ID に iCloud を足し、プロファイルを作り直す。
- **iCloud での同期**（未決）：端末どうしで内容がぶつかったときの扱い、写真の同期、端末ごとに違う連絡先の ID を、先に設計する。
- **付けた人の表示名の保存**（未決）：連絡先が見つからなくなると、誰との記念日かわからなくなる。同意を得て名前だけを保存する案がある。今は保存せず、記念日の題名や記録を手がかりに付け替える。

## 入れないもの

シンプルに保つため、2027-01-01 の外部レビュー（962fb30）の機能追加案は、どれも入れない。旧暦、贈答のメモ、日付の逆算、祝う日の探索、喪中、一括登録、家族の年表、進捗の表示など、入力項目か画面が増えるため。

- **氏名と誕生日のハッシュをバックアップに入れる**：候補が少なく、総当たりで元の氏名がわかる。人物の付け替えで代える。
- **圧縮し直した ZIP の読み込み**：フォルダーごと圧縮すると中の経路も変わり、展開に対応しても読めないことがある。
- **日付の確認を0時だけにする**：30秒ごとの確認は、表示中のタイムゾーンの変更も拾う。日付が同じなら描き直さない。
- **大きな節目の準備の知らせ**：一度入れたが、設定、印、バックアップ、付け替えに広がる割に使う場面が少なく、前日と当日の通知の枠も減らすので外した。
- **共通点、節目が重なる日、カレンダーの1年表示**：一度入れたが、ほかの画面で足りるか、開く場面が少ないので外した。
