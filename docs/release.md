# ひとこよみ 1.0 の公開手順案

**現時点では審査提出を保留する。** まず 0.9.0 で署名から内部 TestFlight までを通す。利用者に見える変更を終えてから 1.0.0 を作り、実機で合格したビルドをそのまま審査に出す。公開は承認後に手動で行う。

1.0.0 以降は開発中の実機確認にも内部 TestFlight を使い、一般配布は App Store に限る。[段階8](roadmap.md) の配信地域、価格、公開日は未決定。

## 確認できた範囲

- 手元ではネイティブ依存の版、型、lint、テストと、Expo 58.1.5 での iOS prebuild を確認した。本体とウィジェットに同じ App Group が生成された。
- 配布署名と IPA 検査の結果は対象コミットの [iOS TestFlight](https://github.com/fluxrozin/hitokoyomi/actions/workflows/ios-testflight.yml) で確認する。署名のみの実行では送信、Apple 側の処理、実機の動作は確認できない。[Apple の提出要件](https://developer.apple.com/support/upcoming-requirements/) は送信時にも照合する。

## 1. 最初の送信前に確認する

- [ ] 配信候補の国と地域、価格、公開される販売元名を決める。個人登録では[本人の法的氏名が表示される](https://developer.apple.com/help/app-store-connect/create-an-app-record/set-your-developer-name/)。[EU の取引事業者区分](https://developer.apple.com/help/app-store-connect/manage-compliance-information/manage-european-union-digital-services-act-trader-requirements/)は EU 配信の有無にかかわらず申告し、EU で事業者として配信する場合は公開される連絡先も確認する。
- [ ] 「ひとこよみ」「Hitokoyomi」と近い読みを、配信先のストアと[商標の検索先](roadmap.md)で調べる。一般のウェブ検索では同名アプリを特定できなかった。名称の使用可否や商標は未確認。改名が必要なら撮影や翻訳の前に対応する。
- [ ] App Store Connect で最新の契約と、`com.hitokoyomi.app` の[アプリレコード](https://developer.apple.com/help/app-store-connect/create-an-app-record/add-a-new-app/)の有無を確認する。未作成の場合は名称、主言語、SKU、アクセス範囲を決め、作成の承認を得る。[開発手順](development.md)にある Secrets 7件の登録名は確認済み。API キーの送信権限は送信時に確認する。
- [ ] 公開ログに証明書名、チーム ID、プロファイルや送信結果の生ログが出ないことを確認する。[自動マスクには限界がある](https://docs.github.com/en/actions/reference/security/secure-use)。署名済みファイルは成果物にしない。
- [ ] 両プロファイルのチーム、対象 ID、App Group の許可を確認する。ウィジェットは [App Group 名をキーチェーンに明示](https://developer.apple.com/documentation/security/sharing-access-to-keychain-items-among-a-collection-of-apps)する。
- [ ] `main` にワークフローと対象の変更がそろい、送信対象のコミットで「CI」が成功したことを確かめる。[手動実行には既定ブランチ上の定義が必要](https://docs.github.com/en/actions/how-tos/manage-workflow-runs/manually-run-a-workflow)。先に送信をオフにして署名と検査まで試す。

## 2. 0.9.0 で内部配布を試す

1. [旧開発版からの移行](development.md#旧開発版からの移行) を先に読み、アプリ外にバックアップを確保する。試験には架空のデータだけを使う。
2. [TestFlight の手順](development.md)で送信をオンにし、Apple 側の処理、警告、暗号の質問が出ないこと、内部グループへの配布を確認する。送信結果が曖昧なら再送前に処理状況と番号を確認する。外部テスターや公開リンクは使わない。
3. 初回起動、連絡先を拒否した状態での人物・記念日の追加、再起動、暗号化バックアップの復元、通知の受信を試す。ウィジェットは本体を閉じてから、ロック中の伏せ字、写真、日付変更、オフにした後の消去を確認する。
4. 署名版の Info.plist と実機で、不要なローカルネットワークの許可を求めないことを確認する。

## 3. 実機確認と並行して、ストア用の準備をする

- [ ] **問い合わせとプライバシー**　ログインなしで開けるサポートページとプライバシーポリシーを用意する。現状の `AboutScreen.tsx` は説明文のみ。アプリ内からも両方を開けるようにし、日本語・英語で問い合わせまで試す。公開の場に連絡先やバックアップを添付させない。[審査ガイドライン 1.5、5.1.1](https://developer.apple.com/app-store/review/guidelines/)
- [ ] **データの説明**　連絡先の利用目的と許可の変更、端末内の写真や記録、通知、ショートカットの回答、ウィジェット用キーチェーンがアンインストール後も残りうること、削除手順、端末バックアップと自分で共有したファイルの扱いを書く。削除前にアプリ内で全データを消す手順も示す。
- [ ] **申告**　本体のマニフェストでは追跡なし、収集項目は空。最終版で依存 SDK、通信、必要理由 API を照合してから[収集の有無](https://developer.apple.com/app-store/app-privacy-details/)を回答する。[暗号の書類](https://developer.apple.com/help/app-store-connect/reference/app-information/export-compliance-documentation-for-encryption)は Apple OS 内の暗号だけなら提出不要。バックアップは CommonCrypto と CryptoKit を使用。申告は `app.json` に書いた（2027-01-02）。依存物のソースでは、ハッシュの計算のほかに暗号の使用は見つからず、`expo-sqlite` の SQLCipher は無効。最終版で依存物が変わっていれば見直す。
- [ ] **掲載素材**　README の5枚は 603 × 1311。撮影スクリプトの既定は iPhone 17、日本語固定。大画面用に撮影機種を指定し、例えば [1320 × 2868](https://developer.apple.com/help/app-store-connect/reference/app-information/screenshot-specifications/) の原寸で保存する。英語版は端末言語と Maestro の操作対象も合わせる。人物・写真・記念日は架空のものだけにする。
- [ ] **商品情報**　日本語と英語の名称、サブタイトル、説明、キーワード、カテゴリ、年齢区分、コンテンツの権利、著作権表記、価格と地域を確認する。英語の校閲を依頼する。審査用連絡先は非公開の入力欄で管理する。

## 4. 1.0.0 で確認し、同じビルドを提出する

[Expo の version](https://docs.expo.dev/versions/v58.0.0/config/app/) は iOS の表示バージョンになり、Apple は[アップロード時の版と Bundle ID](https://developer.apple.com/help/app-store-connect/manage-builds/upload-builds/)でビルドを紐付ける。0.9.0 の確認だけで 1.0.0 の提出には進まない。

- [ ] アプリ内リンクと修正を含めて機能を確定する。`app.json`、`package.json`、`package-lock.json` の自アプリの版をそろえる。4つの検査を再実行し、1.0.0 を内部 TestFlight に配る。新規導入と 0.9.0 からの更新の両方を確認する。
- [ ] [実機確認表](device-checklist.md)に従う。各行について「版・ビルド番号／機種・OS／結果／再試験」を記録する。別の iPhone が要る共有試験と、一晩から数日置く試験の時間を確保する。削除試験は最後に行う。
- [ ] 連絡先の許可を取り消した後、本体に戻って再計算が終わった時点で、一覧・通知・ウィジェット・ショートカットに対象の情報が残らないことを確認する。全削除後と再インストール時も旧データの再表示を試す。
- [ ] 旧開発版からはバックアップでの移行、TestFlight のビルド間では更新を確認する。以前の開発版を入れ直す必要はない。実行不能な項目は理由を残し、合格に数えない。

**提出を止める条件**　起動不能、データ消失、復元失敗、意図しない個人情報の表示、通知・共有の重大な不具合、申告との不一致、必須の確認漏れ。修正したらビルド番号を変え、変更箇所と主要な操作を再試験する。

## 5. 審査から公開後まで

1. 審査メモに、ログイン不要、連絡先を許可しなくても左上の「+」で人物を追加できること、記念日作成、通知・ウィジェットを設定から有効にする方法、バックグラウンド処理の目的を書く。
2. [確認済みのビルドを選び](https://developer.apple.com/help/app-store-connect/manage-builds/choose-a-build-to-submit/)、[手動リリース](https://developer.apple.com/help/app-store-connect/manage-your-apps-availability/select-an-app-store-version-release-option/)を選んで保存する。提出の承認を得て審査に送る。差し戻し時は掲載情報だけで直せるか、再ビルドが必要かを切り分ける。
3. 審査承認後も、地域、価格、公開される情報、問い合わせ先を再確認し、公開の判断を別に行う。公開後にストアから導入して起動・保存・通知・ウィジェットを再確認し、README の公開状況を更新する。初期のクラッシュと問い合わせを確認し、データ損失や情報露出があれば配信停止の判断と修正版の準備を優先する。
