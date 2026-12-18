# Atlas Workshop v1.1.1

各平台共用 `web/` 下的编辑器，工程格式沿用 AtlasWorkshop/3。GitHub Pages 从 `gh-pages` 分支根目录发布。

Windows 和 macOS 打包需要 Node.js 22.16+ 和 npm，使用 `automation/stage.mjs` 在独立目录中按锁文件安装生产依赖。Windows 离线打包前先运行 `npm ci --prefix automation --ignore-scripts` 缓存依赖。协作运行要求见[本地协作](../automation/README.md)。

## 作品库

普通启动先进入作品库。点空白地图直接绘制，点「＋」设置名称、大小及比例。桌面可从左侧打开磁盘文件，触控端点右上角「•••」查看最近文件。桌面编辑器上方的「作品库」或触控端左上角的应用图标可以返回，点「返回画布」继续编辑，保留当前撤销历史。

「导入」会把选中的工程作为独立副本加入作品库。卡片上的「•••」可重命名、复制、收藏、移动分组、导出或归档，触控端也可以长按。点「选择」可批量整理。已归档作品可以恢复。点「保存到作品库」或手动保存工程后，卡片才会出现在「全部作品」中。未保存的修改每 5 分钟或离开时覆盖一份备份，位于「恢复的」。永久删除作品时会清除该作品的本机版本、恢复备份和缩略图。仅删除恢复备份会保留手动保存的版本。它不会扫描硬盘或自动更新外部文件。清理应用数据、更换设备前，请导出需要保留的工程。

## 桌面版的触控布局

Windows 和 macOS 首次使用桌面布局。作品库左侧的「切换到触控布局」、编辑器顶栏的平板图标、首选项中的「界面布局」都能切换。点触控界面左上角的地图名，选择「切换到桌面布局」。在作品库中可以从右上角的「•••」切回。应用单独记住这台设备上的选择，不写入地图文件。

触控布局沿用平板端的横向笔刷栏和左侧滑杆。横向笔刷栏放不下全部工具时，鼠标滚轮也可横向浏览。键盘仍可用 B 和 E 切换画笔和橡皮，长按临时切换。F5 打开画笔设置，F7 和 F8 控制图层与属性浮窗，Tab 收起或显示画布周围的滑杆和笔刷栏。

## 网页与触控

[在线绘图室](https://rimusfirelist.github.io/AtlasWorkshop/) 首次打开使用触控界面。点左上角地图名，在「界面设置」中选择「切换到桌面端界面」。桌面端点左上「触控界面」，或在首选项中更改。偏好保存在当前浏览器，切换不刷新工程。测试时可用 `?touch=1` 或 `?touch=0` 临时指定启动模式。

- 单指绘制，长按地图取样。两指拖动或缩放，两指轻点撤销，三指轻点重做。接入笔后可打开「仅用笔绘制」，让单指负责移动。
- 手机竖屏的笔刷栏可横滑，横屏小窗口移到右侧。平板左侧两条滑杆控制笔径和平滑度。夹在中间的吸管用于取样。点顶部的图层按钮展开浮动面板，列表可上下滑动，面板打开时仍能在地图上绘制。再点一次图层按钮可收起，重新展开时会保留所在分类和滚动位置。
- 「保存工程」生成可编辑的 `.atlas` 文件。「导出地图」生成 PNG 或 SVG。部分浏览器允许「分享工程副本」，系统如需通用扩展名会收到 `.atlas.json`。两种扩展名都能用「打开工程」读入。
- 网页处理本地文件。更换设备前请确认文件已实际保存并自行传输。草稿、最近文件和界面偏好不会通过 GitHub 同步。

## 构建

从仓库根目录执行，构建输出位于忽略的 `dist/`。图标源是 `web/atlas.svg`。准备 Node.js 和 sharp 后执行 `node platforms/icons.cjs`，同时生成多尺寸 ICO、ICNS、网页图标和独立 PNG 素材。Android 的自适应图标使用同一条矢量路径。

### Windows

用 .NET 8 SDK 执行 `dotnet publish desktop/AtlasWorkshop.csproj -r win-x64 -c Release --self-contained true -o dist/AtlasWorkshop-Windows-preview`。运行仍需 WebView2。便携版使用独立的本地浏览器数据目录。不要将运行过的目录打包发给他人。

### Android

使用 PowerShell 7、JDK 17、Android SDK Platform 36 与 Build Tools 36。设置 JAVA_HOME 和 ANDROID_HOME 后运行 `./platforms/android/build.ps1`。也可以传入 `-Jdk`、`-Platform`、`-BuildTools` 指定目录。最低 Android API 26，需支持现代浏览器功能的 System WebView。

首次构建会在 Git 忽略的 `.signing/android/` 生成签名密钥和密码。发布者应单独安全备份，同一安装升级需保留同一签名。切勿上传密钥、口令或整个构建目录。正式应用与内部预览应用包名不同，可以同时保留并通过工程文件转移作品。

### macOS

正式发布使用 GitHub Actions 的「macOS universal installer」工作流，或在装有 Xcode 命令行工具的 Mac 上运行 `python3 platforms/macos/package.py`。脚本校验两套运行时，合并 Mach-O 架构，保留两个 V8 快照，进行本机临时签名，构建并解包验证通用 PKG。分发前需明确披露 Developer ID 签名和公证状态。

### 仅供开发测试的分架构 ZIP

将 [Electron 45.8.1](https://github.com/electron/electron/releases/tag/v45.8.1) 的 darwin-arm64 和 darwin-x64 原始 ZIP 放进 `dist/cross/`。构建器校验 SHA-256，保留框架符号链接和执行权限。

```powershell
npm install --prefix dist/cross --ignore-scripts yazl@3.3.1 yauzl@3.2.0 plist@3.1.0
$env:NODE_PATH="$PWD/dist/cross/node_modules"
node platforms/macos/build.cjs
```

两个 ZIP 分别供 Apple 芯片和 Intel 机型试验。系统最低版本取自运行时的 Info.plist，当前为 macOS 13。产物未做 Developer ID 签名或公证，系统可能拒绝打开。发布前需在 Mac 上完成签名、公证及原生启动、打开、保存、导出和退出确认测试。

## 验证

安装 Playwright，准备 Edge 和 WebKit。运行 `node tests/touch.cjs`、`node tests/tablets.cjs`、`node tests/platforms.cjs` 和 `node tests/frames.cjs`。前三个脚本可传入站点根网址。WebKit 在部分 Windows 环境会取消 Blob 下载，此时测试会告警并检查下载内容能否回读，无法证明 iOS 文件系统写入成功。运行 `node tests/gallery.cjs` 验证桌面、平板、手机的作品库、分组、导入和恢复。另可用 Electron 运行 `tests/electron.cjs` 检查桌面桥接，测试会创建独立目录并模拟保存位置。
