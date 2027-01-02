import XCTest

@MainActor
final class AccessibilityTests: XCTestCase {
    func testJapaneseTabs() throws {
        try checkTabs("ja", "ja_JP", ["誕生日", "生年月日", "記念日", "設定"])
    }

    func testEnglishTabs() throws {
        try checkTabs("en", "en_US", ["Birthdays", "Birthdates", "Anniversaries", "Settings"])
    }

    private func checkTabs(_ language: String, _ locale: String, _ labels: [String]) throws {
        let app = XCUIApplication()
        continueAfterFailure = false
        app.launchArguments = ["-AppleLanguages", "(\(language))", "-AppleLocale", locale]
        app.launch()
        for label in labels {
            let tab = app.tabBars.buttons[label]
            XCTAssertTrue(tab.waitForExistence(timeout: 60), label)
            tab.tap()
            XCTAssertTrue(app.navigationBars[label].waitForExistence(timeout: 15), label)
            try XCTContext.runActivity(named: label) { _ in
                try app.performAccessibilityAudit(for: [.hitRegion, .trait, .textClipped])
            }
        }
    }
}
