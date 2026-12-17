# Atlas Workshop 1.1.0-preview.1

这条预览分支共用 `web/` 下的编辑器，工程格式沿用 AtlasWorkshop/3。原生预览包只在本地构建。GitHub Pages 从 `gh-pages` 分支根目录发布。

## 网页与触控

[在线绘图室](https://rimusfirelist.github.io/AtlasWorkshop/) 首次打开使用触控界面。点左上角地图名，在「界面设置」中选择「切换到桌面端界面」。桌面端点左上「触控界面」，或在首选项中更改。偏好保存在当前浏览器，切换不刷新工程。测试时可用 `?touch=1` 或 `?touch=0` 临时指定启动模式。

- 单指绘制，长按地图取样。两指拖动或缩放，两指轻点撤销，三指轻点重做。接入笔后可打开「仅用笔绘制」，让单指负责移动。
- 手机竖屏的笔刷栏可横滑，横屏小窗口移到右侧。平板左侧两条滑杆控制笔径和平滑度。夹在中间的吸管用于取样。较宽的窗口可边看图层边画图。
- 「保存工程」生成可编辑的 `.atlas` 文件。「导出地图」生成 PNG 或 SVG。部分浏览器允许「分享工程副本」，系统如需通用扩展名会收到 `.atlas.json`。两种扩展名都能用「打开工程」读入。
- 网页处理本地文件。更换设备前请确认文件已实际保存并自行传输。草稿、最近文件和界面偏好不会通过 GitHub 同步。

## 构建

从仓库根目录执行，构建输出位于忽略的 `dist/`。图标源是 `web/atlas.svg`。准备 Node.js 和 sharp 后执行 `node platforms/icons.cjs`，同时生成多尺寸 ICO、ICNS、网页图标和独立 PNG 素材。Android 的自适应图标使用同一条矢量路径。

### Windows

用 .NET 8 SDK 执行 `dotnet publish desktop/AtlasWorkshop.csproj -r win-x64 -c Release --self-contained true -o dist/AtlasWorkshop-Windows-preview`。运行仍需 WebView2。预览版使用独立的本地浏览器数据目录。不要将运行过的目录打包发给他人。

### Android

使用 PowerShell 7、JDK 17、Android SDK Platform 36 与 Build Tools 36。设置 JAVA_HOME 和 ANDROID_HOME 后运行 `./platforms/android/build.ps1`。也可以传入 `-Jdk`、`-Platform`、`-BuildTools` 指定目录。最低 Android API 26，需支持现代浏览器功能的 System WebView。

脚本使用本地预览密钥，保存在 `dist/preview-keys/`。同一安装升级需保留同一密钥。勿发布密钥或密码。离线资源由应用加载，通过系统文件选择器读取或写入用户选择的文档。发布前请在真机上测试触控笔、横竖屏切换和文档提供程序。

### macOS

将 [Electron 45.8.1](https://github.com/electron/electron/releases/tag/v45.8.1) 的 darwin-arm64 和 darwin-x64 原始 ZIP 放进 `dist/cross/`。构建器校验 SHA-256，保留框架符号链接和执行权限。

```powershell
npm install --prefix dist/cross --ignore-scripts yazl@3.3.1 yauzl@3.2.0 plist@3.1.0
$env:NODE_PATH="$PWD/dist/cross/node_modules"
node platforms/macos/build.cjs
```

两个 ZIP 分别供 Apple 芯片和 Intel 机型试验。系统最低版本取自运行时的 Info.plist，当前为 macOS 13。产物未做 Developer ID 签名或公证，系统可能拒绝打开。发布前需在 Mac 上完成签名、公证及原生启动、打开、保存、导出和退出确认测试。

## 验证

安装 Playwright，准备 Edge 和 WebKit。运行 `node tests/touch.cjs`、`node tests/tablets.cjs`、`node tests/platforms.cjs` 和 `node tests/frames.cjs`。前三个脚本可传入站点根网址。WebKit 在部分 Windows 环境会取消 Blob 下载，此时测试会告警并检查下载内容能否回读，无法证明 iOS 文件系统写入成功。另可用 Electron 运行 `tests/electron.cjs` 检查桌面桥接，测试会创建独立目录并模拟保存位置。
