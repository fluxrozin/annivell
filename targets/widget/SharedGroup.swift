import Foundation

/// アプリと共有する領域の名前。Sideloadly などは署名のときに名前を書き換えるので、付いてきた署名の情報から実際の名前を読む。
/// アプリの側は modules/shared-store/ios/SharedGroup.swift。直すときは両方を変える。
enum SharedGroup {
  static let original = "group.com.annivell.app"

  /// 署名の情報に書かれた名前。App Store から入れたときは情報のファイルがなく、空になる。
  static var signed: [String] {
    guard let url = Bundle.main.url(forResource: "embedded", withExtension: "mobileprovision"),
      let data = try? Data(contentsOf: url),
      let start = data.range(of: Data("<?xml".utf8)),
      let end = data.range(of: Data("</plist>".utf8), in: start.lowerBound..<data.endIndex),
      let plist = try? PropertyListSerialization.propertyList(from: data[start.lowerBound..<end.upperBound], format: nil) as? [String: Any],
      let entitlements = plist["Entitlements"] as? [String: Any]
    else { return [] }
    return entitlements["com.apple.security.application-groups"] as? [String] ?? []
  }

  /// 実際に使える名前。どれも使えなければ nil。
  static var name: String? {
    (signed.filter { $0.contains("com.annivell.app") } + [original]).first {
      FileManager.default.containerURL(forSecurityApplicationGroupIdentifier: $0) != nil
    }
  }
}
