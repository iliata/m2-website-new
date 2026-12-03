/**
 * Диск C: е почти пълен (CLAUDE.md, правило 8): браузърите на Playwright и временните файлове са на D:.
 * Импортира се ПРЕДИ playwright.
 */
process.env.PLAYWRIGHT_BROWSERS_PATH ??= "D:/dev-cache/ms-playwright";
process.env.TEMP = process.env.TMP = "D:/dev-cache/tmp";
