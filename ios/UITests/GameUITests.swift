import XCTest

/// Plays the real app in the simulator. Screenshots go to SHOTS_DIR (CI uploads them).
final class GameUITests: XCTestCase {
    private let app = XCUIApplication()

    override func setUp() {
        continueAfterFailure = false
        XCUIDevice.shared.orientation = .portrait
    }

    private func control(_ text: String) -> XCUIElement {
        app.webViews.descendants(matching: .any).matching(NSPredicate(format: "label CONTAINS[c] %@", text)).firstMatch
    }

    private func see(_ text: String, file: StaticString = #filePath, line: UInt = #line) {
        XCTAssertTrue(control(text).waitForExistence(timeout: 30), "no \"\(text)\" on screen", file: file, line: line)
    }

    private func tap(_ text: String, file: StaticString = #filePath, line: UInt = #line) {
        see(text, file: file, line: line)
        control(text).tap()
    }

    private func shot(_ name: String) throws {
        Thread.sleep(forTimeInterval: 1.5)
        guard let folder = ProcessInfo.processInfo.environment["SHOTS_DIR"] else { return }
        try XCUIScreen.main.screenshot().pngRepresentation.write(to: URL(fileURLWithPath: folder).appendingPathComponent("\(name).png"))
    }

    func testCompanyIsFoundedAndKept() throws {
        app.launch()
        see("Found a company")
        try shot("1-title")
        tap("Found a company")
        see("Sign the papers")
        try shot("2-charter")
        tap("Sign the papers")
        tap("Sow & restore")
        try shot("3-land")
        tap("The Factory")
        try shot("4-factory")

        XCUIDevice.shared.press(.home)
        app.activate()
        see("Company menu")
        app.terminate()
        app.launch()
        see("Continue company")
        try shot("5-continue")
    }
}
