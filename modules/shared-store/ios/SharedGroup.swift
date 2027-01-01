import Foundation
import Security

/// 本体とウィジェットの両方で宣言した App Group を使う。両方に同じファイルを置く。
enum SharedGroup {
  private static func query(_ account: String? = nil) -> [CFString: Any] {
    var query: [CFString: Any] = [
      kSecClass: kSecClassGenericPassword,
      kSecAttrService: "hitokoyomi",
      kSecAttrAccessGroup: "group.com.hitokoyomi.app",
    ]
    if let account { query[kSecAttrAccount] = account }
    return query
  }

  static func write(_ value: Data, account: String) -> Bool {
    // 最初のロック解除後ならロック中でも読め、ほかの端末には移らない。
    let content: [CFString: Any] = [
      kSecValueData: value,
      kSecAttrAccessible: kSecAttrAccessibleAfterFirstUnlockThisDeviceOnly,
    ]
    let item = query(account)
    let status = SecItemUpdate(item as CFDictionary, content as CFDictionary)
    guard status == errSecItemNotFound else { return status == errSecSuccess }
    return SecItemAdd(item.merging(content) { $1 } as CFDictionary, nil) == errSecSuccess
  }

  static func read(account: String) -> Data? {
    var item = query(account)
    item[kSecReturnData] = true
    var found: CFTypeRef?
    guard SecItemCopyMatching(item as CFDictionary, &found) == errSecSuccess else { return nil }
    return found as? Data
  }

  static func remove(account: String) {
    SecItemDelete(query(account) as CFDictionary)
  }

  /// 読めないときの nil と、何も保存していないときの空の配列を区別する。
  static func accounts() -> [String]? {
    var item = query()
    item[kSecMatchLimit] = kSecMatchLimitAll
    item[kSecReturnAttributes] = true
    var result: CFTypeRef?
    let status = SecItemCopyMatching(item as CFDictionary, &result)
    if status == errSecItemNotFound { return [] }
    guard status == errSecSuccess, let items = result as? [[CFString: Any]] else { return nil }
    return items.compactMap { $0[kSecAttrAccount] as? String }
  }
}
