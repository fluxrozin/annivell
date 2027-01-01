import Foundation
import Security

/// アプリとウィジェットが共有するキーチェーン。App Group は無料の Apple ID では付かないので使わない。
/// Sideloadly は署名のときに名前を書き換えるので、付いてきた署名の情報から実際の名前を読む。
/// targets/widget と modules/shared-store/ios に同じ内容を置く。直すときは両方を変える。
enum SharedGroup {
  private static let service = "annivell"
  private static let keychainName = "com.annivell.shared"

  /// 署名の情報。拡張機能に付いていなければ、アプリ本体のもの (PlugIns の2つ上) を読む。
  private static let entitlements: [String: Any]? = {
    let app = Bundle.main.bundleURL.deletingLastPathComponent().deletingLastPathComponent()
    let files = [Bundle.main.bundleURL, app].map { $0.appendingPathComponent("embedded.mobileprovision") }
    guard let data = files.lazy.compactMap({ try? Data(contentsOf: $0) }).first,
      let start = data.range(of: Data("<?xml".utf8)),
      let end = data.range(of: Data("</plist>".utf8), in: start.lowerBound..<data.endIndex),
      let plist = try? PropertyListSerialization.propertyList(from: data[start.lowerBound..<end.upperBound], format: nil) as? [String: Any]
    else { return nil }
    return plist["Entitlements"] as? [String: Any]
  }()

  /// 名前を指定せずに書いたときに使われる名前
  private static let defaultGroup: String? = {
    let probe: [CFString: Any] = [kSecClass: kSecClassGenericPassword, kSecAttrService: "annivell-probe", kSecAttrAccount: "probe"]
    SecItemDelete(probe as CFDictionary)
    var item = probe
    item[kSecValueData] = Data("probe".utf8)
    item[kSecReturnAttributes] = true
    var added: CFTypeRef?
    guard SecItemAdd(item as CFDictionary, &added) == errSecSuccess else { return nil }
    SecItemDelete(probe as CFDictionary)
    return (added as? [CFString: Any])?[kSecAttrAccessGroup] as? String
  }()

  /// 試す名前。「チーム.*」と書かれていたら、* を置き換えた名前と、そのままの名前の両方を試す。
  private static let groups: [String] = {
    let listed = entitlements?["keychain-access-groups"] as? [String] ?? []
    let named = listed.flatMap { $0.hasSuffix(".*") ? [String($0.dropLast(1)) + keychainName, $0] : [$0] }
    return named + [defaultGroup].compactMap { $0 }.filter { !named.contains($0) }
  }()

  private static func query(_ group: String, _ account: String? = nil) -> [CFString: Any] {
    var query: [CFString: Any] = [kSecClass: kSecClassGenericPassword, kSecAttrService: service, kSecAttrAccessGroup: group]
    if let account { query[kSecAttrAccount] = account }
    return query
  }

  /// 使える最初の名前で書く。どれにも書けなければ false。
  static func write(_ value: Data, account: String) -> Bool {
    remove(account: account)
    return groups.contains { group in
      var item = query(group, account)
      item[kSecValueData] = value
      // ロック中の更新でも読めるようにし、ほかの端末やバックアップの復元先には移さない。
      item[kSecAttrAccessible] = kSecAttrAccessibleAfterFirstUnlockThisDeviceOnly
      return SecItemAdd(item as CFDictionary, nil) == errSecSuccess
    }
  }

  static func read(account: String) -> Data? {
    for group in groups {
      var item = query(group, account)
      item[kSecReturnData] = true
      var found: CFTypeRef?
      if SecItemCopyMatching(item as CFDictionary, &found) == errSecSuccess, let data = found as? Data { return data }
    }
    return nil
  }

  static func remove(account: String) {
    for group in groups { SecItemDelete(query(group, account) as CFDictionary) }
  }

  static func accounts() -> [String] {
    let all = groups.flatMap { group -> [String] in
      var item = query(group)
      item[kSecMatchLimit] = kSecMatchLimitAll
      item[kSecReturnAttributes] = true
      var found: CFTypeRef?
      guard SecItemCopyMatching(item as CFDictionary, &found) == errSecSuccess, let list = found as? [[CFString: Any]] else { return [] }
      return list.compactMap { $0[kSecAttrAccount] as? String }
    }
    return Array(Set(all))
  }
}
