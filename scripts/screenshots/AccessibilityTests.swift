import UIKit
import XCTest

@MainActor
final class AccessibilityTests: XCTestCase {
    func testJapaneseTabs() throws {
        try checkTabs("ja", "ja_JP", [
            ("誕生日", "名前やふりがなで検索"), ("生年月日", "名前やふりがなで検索"),
            ("記念日", "記念日を検索"), ("設定", nil),
        ])
    }

    func testEnglishTabs() throws {
        try checkTabs("en", "en_US", [
            ("Birthdays", "Search names"), ("Birthdates", "Search names"),
            ("Anniversaries", "Search anniversaries"), ("Settings", nil),
        ])
    }

    private func checkTabs(_ language: String, _ locale: String, _ tabs: [(String, String?)]) throws {
        let app = XCUIApplication()
        continueAfterFailure = false
        app.launchArguments = ["-AppleLanguages", "(\(language))", "-AppleLocale", locale]
        app.launch()
        for (label, placeholder) in tabs {
            let tab = app.tabBars.buttons[label]
            XCTAssertTrue(tab.waitForExistence(timeout: 60), label)
            tab.tap()
            XCTAssertTrue(app.navigationBars[label].waitForExistence(timeout: 15), label)
            try XCTContext.runActivity(named: label) { _ in
                try app.performAccessibilityAudit(for: [.hitRegion, .trait, .textClipped]) { issue in
                    // 標準の検索欄は空でも文字切れと判定されることがある。
                    // 既知のプレースホルダーが実際の欄に収まる場合だけ個別に扱う。
                    guard issue.auditType == .textClipped, let placeholder,
                          let field = issue.element, field.elementType == .searchField,
                          field.placeholderValue == placeholder, field.isHittable,
                          app.frame.contains(field.frame) else { return false }
                    let value = field.value as? String ?? ""
                    guard value.isEmpty || value == placeholder else { return false }
                    let text = (placeholder as NSString).size(withAttributes: [
                        .font: UIFont.preferredFont(forTextStyle: .body),
                    ])
                    // 左右の余白と検索アイコンの分を残す。
                    guard text.width + 80 <= field.frame.width, text.height <= field.frame.height else {
                        return false
                    }
                    print("AUDIT NOTE [\(label)] search placeholder \(text) in \(field.frame.size)")
                    return true
                }
            }
        }
    }
}
