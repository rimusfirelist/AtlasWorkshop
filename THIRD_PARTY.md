# Third-party components

- web/clipper.js — Clipper 6.4.2 by Angus Johnson and JavaScript port by Timo. The original notices are retained in the file. See [Boost Software License 1.0](notices/Boost.txt).
- The JSBN subset inside Clipper is by Tom Wu. See [JSBN notice](notices/JSBN.txt).
- The Windows project restores [Microsoft.Web.WebView2](https://www.nuget.org/packages/Microsoft.Web.WebView2/1.0.3405.78) from NuGet. Its SDK license and notices are included in that package.
- Windows and macOS include the local collaboration driver with Playwright Core, the Model Context Protocol TypeScript SDK, Zod and production dependencies. See automation/package-lock.json for pinned versions and automation/node_modules for package licenses and notices. Node.js and Playwright browser binaries are not bundled.
- macOS bundles Electron 45.8.1, with the Electron and Chromium notices included in the application resources. See [Electron](https://github.com/electron/electron/releases/tag/v45.8.1).
