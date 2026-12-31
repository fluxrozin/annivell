import Foundation
import Security

/// アプリと共有する領域とキーチェーン。Sideloadly などは署名のときに名前を書き換えるので、付いてきた署名の情報から実際の名前を読む。
/// アプリの側は modules/shared-store/ios/SharedGroup.swift。直すときは両方を変える。
enum SharedGroup {
  static let original = "group.com.annivell.app"
  static let keychainName = "com.annivell.shared"

  /// 署名の情報。App Store から入れたときはファイルがなく、nil になる。
  static let entitlements: [String: Any]? = {
    guard let url = Bundle.main.url(forResource: "embedded", withExtension: "mobileprovision"),
      let data = try? Data(contentsOf: url),
      let start = data.range(of: Data("<?xml".utf8)),
      let end = data.range(of: Data("</plist>".utf8), in: start.lowerBound..<data.endIndex),
      let plist = try? PropertyListSerialization.propertyList(from: data[start.lowerBound..<end.upperBound], format: nil) as? [String: Any]
    else { return nil }
    return plist["Entitlements"] as? [String: Any]
  }()

  static var signed: [String] { entitlements?["com.apple.security.application-groups"] as? [String] ?? [] }

  /// 実際に使える領域の名前。どれも使えなければ nil。
  static var name: String? {
    (signed.filter { $0.contains("com.annivell.app") } + [original]).first {
      FileManager.default.containerURL(forSecurityApplicationGroupIdentifier: $0) != nil
    }
  }

  /// 試すキーチェーンの名前。「チーム.*」と書かれていたら、そのままの名前と、* を置き換えた名前の両方を試す。
  static var keychainGroups: [String] {
    let listed = entitlements?["keychain-access-groups"] as? [String] ?? []
    return listed.flatMap { $0.hasSuffix(".*") ? [String($0.dropLast(1)) + keychainName, $0] : [$0] }
  }

  private static func query(_ group: String) -> [CFString: Any] {
    [kSecClass: kSecClassGenericPassword, kSecAttrService: "annivell", kSecAttrAccount: "trial", kSecAttrAccessGroup: group]
  }

  /// 書けた名前の番号。どれにも書けなければ空。
  static func writeKeychain(_ value: String) -> [Int] {
    keychainGroups.enumerated().compactMap { index, group in
      SecItemDelete(query(group) as CFDictionary)
      var item = query(group)
      item[kSecValueData] = Data(value.utf8)
      item[kSecAttrAccessible] = kSecAttrAccessibleAfterFirstUnlock
      return SecItemAdd(item as CFDictionary, nil) == errSecSuccess ? index : nil
    }
  }

  static func readKeychain() -> String? {
    for group in keychainGroups {
      var item = query(group)
      item[kSecReturnData] = true
      var found: CFTypeRef?
      if SecItemCopyMatching(item as CFDictionary, &found) == errSecSuccess, let data = found as? Data {
        return String(data: data, encoding: .utf8)
      }
    }
    return nil
  }

  /// 名前やチームの番号は出さず、数だけを書く。
  static var summary: String {
    guard entitlements != nil else { return "署名情報なし" }
    return "署名 領域\(signed.count) 鍵\(keychainGroups.count)"
  }
}
