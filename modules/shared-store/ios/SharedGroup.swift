import Foundation
import Security

/// アプリとウィジェットが共有するキーチェーン。App Group は無料の Apple ID では付かないので使わない。
/// Sideloadly は署名のときに名前を書き換えるので、付いてきた署名の情報から実際の名前を読む。
/// targets/widget と modules/shared-store/ios に同じ内容を置く。直すときは両方を変える。
enum SharedGroup {
  private static let service = "hitokoyomi"
  private static let keychainName = "com.hitokoyomi.shared"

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
    let probe: [CFString: Any] = [kSecClass: kSecClassGenericPassword, kSecAttrService: "hitokoyomi-probe", kSecAttrAccount: "probe"]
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

  /// 使える最初の名前で書く。どれにも書けなければ false で、前の内容を残す。
  static func write(_ value: Data, account: String) -> Bool {
    // ロック中の更新でも読めるようにし、ほかの端末やバックアップの復元先には移さない。
    let content: [CFString: Any] = [kSecValueData: value, kSecAttrAccessible: kSecAttrAccessibleAfterFirstUnlockThisDeviceOnly]
    let written = groups.first { group in
      let item = query(group, account)
      let status = SecItemUpdate(item as CFDictionary, content as CFDictionary)
      guard status == errSecItemNotFound else { return status == errSecSuccess }
      return SecItemAdd(item.merging(content) { $1 } as CFDictionary, nil) == errSecSuccess
    }
    guard let written else { return false }
    // 前にほかの名前で書いた古い内容を、先に読まないようにする。
    for group in groups where group != written { SecItemDelete(query(group, account) as CFDictionary) }
    return true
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

  /// 保存してある名前のすべて。調べられなければ nil で、空とは区別する。
  static func accounts() -> [String]? {
    var found = Set<String>()
    var answered = false
    for group in groups {
      var item = query(group)
      item[kSecMatchLimit] = kSecMatchLimitAll
      item[kSecReturnAttributes] = true
      var result: CFTypeRef?
      let status = SecItemCopyMatching(item as CFDictionary, &result)
      // ロック中などで読めない場所には、内容が残っていることがある。
      if status == errSecInteractionNotAllowed || status == errSecNotAvailable { return nil }
      // 署名に合わない名前は、いつも断られる。ほかの名前で調べられればよい。
      guard status == errSecSuccess || status == errSecItemNotFound else { continue }
      answered = true
      for attributes in result as? [[CFString: Any]] ?? [] {
        if let account = attributes[kSecAttrAccount] as? String { found.insert(account) }
      }
    }
    return answered ? Array(found) : nil
  }
}
