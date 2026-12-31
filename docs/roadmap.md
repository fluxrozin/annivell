# 1.0 までの予定

0.9.0（a4fa672）への外部レビュー3本を、2027-01-01 にコードと照らし合わせた。挙がった機能追加案は、すべて 1.0 に入れると決めた。終わった項目はここから消し、仕様は [development.md](development.md) に書く。

段階は番号の順に進める。データの形を変えるものを段階2に集め、データベースの移行とバックアップの版上げを何度も繰り返さないようにする。

## 段階1：不具合と説明を直す

実装済み。[device-checklist.md](device-checklist.md) での確認が残っている。署名の期限（7日）が切れた後に予約済みの通知が届くかも、早めに確かめる。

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

始める前に、無料 Apple ID と Sideloadly で拡張機能と App Group が動くかを、最小のウィジェットで確かめる。動かなければ、ここだけは有料の Apple Developer Program が前提になる。

- **ウィジェット**：ホーム画面、ロック画面、スタンバイ。次の誕生日と記念日、経過日数、写真、今日の暦。`expo-widgets` は App Group が必須。ロック画面では名前を伏せられるようにする。誕生日を出すと、連絡先の名前を共有の領域に書くことになるので、選んだときだけにし、説明も直す。
- **ショートカットと Siri**：「今日の節目」を答える。
- **Apple Watch**：次の誕生日と記念日。Expo の外で Swift の対象を足すことになり、実機の Watch も要る。

## 段階8：公開の前

- [device-checklist.md](device-checklist.md) に新しい機能を足し、すべて実機で確かめる。
- README、アプリ内のプライバシーの説明、スクリーンショットを、実際の動きに合わせる。
- 暗号化したバックアップがあるので、App Store に出すなら、輸出規制の質問への答え（`ITSAppUsesNonExemptEncryption`）を確かめる。
- 設定と画面が増えるので、4つのタブのまま、初めての人が迷わないかを見直す。

## 入れないもの

機能ではなく、直し方や実装の案。

- **氏名と誕生日のハッシュをバックアップに入れる**：候補が少なく、総当たりで元の氏名がわかる。人物の付け替えで代える。
- **圧縮し直した ZIP の読み込み**：フォルダーごと圧縮すると中の経路も変わり、展開に対応しても読めないことがある。
- **日付の確認を0時だけにする**：30秒ごとの確認は、表示中のタイムゾーンの変更も拾う。日付が同じなら描き直さない。
