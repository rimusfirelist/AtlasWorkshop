# Atlas Workshop 绘图室 v1.1.1 · 协作与恢复

桌面安装包附带 [CLI、MCP 与协作画布](automation/README.md)，启用时需要 Node.js 22.16+ 和支持的浏览器。所有平台都将手动保存的作品和「恢复的」备份分开。

[在线绘图室](https://rimusfirelist.github.io/AtlasWorkshop/) · [正式版下载与校验值](https://github.com/rimusfirelist/AtlasWorkshop/releases/latest) · [更新日志](CHANGELOG.md) · [图文手册](https://rimusfirelist.github.io/AtlasWorkshop/guide/)

**随处创作 · Create Anywhere**　从作品库打开地图，在桌面与平板布局间切换。要换一台设备继续绘制，请先导出 `.atlas` 工程，再到另一台设备导入。

| 平台 | 选择的文件 | 使用说明 |
| --- | --- | --- |
| Windows x64 | [MSI](https://github.com/rimusfirelist/AtlasWorkshop/releases/download/v1.1.1/AtlasWorkshop-v1.1.1-x64.msi) | 需要 WebView2。保存工程并退出应用后运行，可沿用旧目录或更改位置。 |
| macOS 13+ | [通用 PKG](https://github.com/rimusfirelist/AtlasWorkshop/releases/download/v1.1.1/AtlasWorkshop-v1.1.1-macOS-universal.pkg) | Apple 芯片与 Intel 共用一个安装包。 |
| Android 8+ | [APK](https://github.com/rimusfirelist/AtlasWorkshop/releases/download/v1.1.1/AtlasWorkshop-v1.1.1-Android.apk) | 使用系统文件选择器导入及导出工程。 |
| 浏览器 | [离线 HTML](https://github.com/rimusfirelist/AtlasWorkshop/releases/download/v1.1.1/AtlasWorkshop-v1.1.1.html) | 下载后单独打开，包含编辑器、示例和手册。iPhone、iPad 推荐使用在线版。 |

Windows 安装包未签名。Mac 安装包没有 Developer ID 签名和 Apple 公证。若系统阻止安装，可直接使用在线版。桌面版默认使用桌面布局，点平板图标切换到触控布局。在线版默认使用触控布局，点地图名可切回桌面布局。

作品库仅保存当前应用或浏览器中的作品，不会将地图传到 GitHub。更换设备、移动 HTML 文件或清理本机数据前，请先导出 `.atlas` 工程。使用过内部 Android 预览包的用户请先从旧应用导出，再在正式版中导入。

本仓库提供正式版源码、构建脚本、测试和图文说明。欢迎通过 Issue 报告问题或通过 Pull Request 贡献改进。请用虚构示例或最小复现说明测试过程，避免提交个人工程、构建产物或缓存。

[笔刷、取样与政区图层](BRUSHES.md) · [工作区与专业工具](STUDIO.md) · [绘图操作指南](WORKFLOW.md) · [CSV 点表格式](CSV.md) · [工程格式](FORMAT.md) · [第三方组件](THIRD_PARTY.md)

这是一款面向虚构世界与本地平面地图的离线矢量编辑器。可绘制海岸、地貌和政区，管理空间数据，推演水文与交通，比较不同年代并制作多图框版面。支持 v1、v2 与 v3 工程，保存统一采用 v3。较旧的程序可能无法读取新增符号，请另存副本后再编辑。

## 图文说明与练习地图

点「文件 → 打开示例工程…」，选择潮门列岛、岭北三郡、雾松河谷、三港联运或双湾群岛。图上有可收起的讲解和位置标记。可边练习边保存自己的副本。可在「帮助 → 图文使用说明」或本机浏览器中打开 `web/guide/index.html`，所有配图来自随附的虚构示例。

![示例工程选择界面](web/guide/selection.webp)

## 工具光标

- 画布光标跟随当前操作。按住 Alt 切到吸管，空格切到抓手。Caps Lock 可切换为精确十字。
- 用吸管尖端的小圈对准取样点。矢量落点或拖动节点吸附到附近线段时，蓝色菱形标出目标。详见[光标和落点](BRUSHES.md#光标和落点)。

## 笔刷与政区图层

- 「手绘」工作区和 F5 设置使用可搜索的分组笔刷列表。点击「＋ 标注」自绘纹理笔尖、调整颜色和疏密。自定义标注随工程保存。
- 新陆地默认无政治归属，编辑时显示棋盘格。Alt 吸取政区后可以填入无主地。已有边界用 G 调整。
- B 恢复笔刷，E 擦除。快捷键轻按切换，长按临时使用。F5 调出笔刷设置，选择画法、调整笔压或保存本机预设。
- 按住 Alt 查看当地属性，单击吸取。地理笔刷可以取到道路，标注笔刷可以取到同一位置的针叶林。
- 政区面板的「交界」可以设置每一级的类型、颜色和线宽，也可单独调整某个父区的下级样式。只有实际接壤的同级政区生成公共边。
- 同级政区、湖面、地表与用地各自处理覆盖。政区树可折叠、隐藏、锁定及排序。旧工程可在「政区 → 整理」中主动消除已有重叠，可撤销。

## 数位板输入兼容性

修复部分数位板驱动在启动或切换窗口时反复弹出 `OpenMem failed. Err=5` 的问题。默认模式使用 Windows 标准笔事件，启动和取消设置时不会主动连接 WinTab。需要 WinTab 时，在「数位板 → 输入来源」选择后确认。该选择只在本次运行有效，重新启动会恢复自动模式。

## 这一版能做什么

- 画布上方常驻道路交通、图例符号、地表群系、水系地貌和界线用地。右键收藏常用样式，滚动切换，点「全部」搜索。画线途中可以插入一个站点，再继续原路径。
- 用「重画海岸」替换一小段岸线。用贝塞尔钢笔拖出曲线手柄，单击保留尖角。Q 可在矩形和自由套索间切换。
- 移动干流节点时，几何上接合的支流末端随之移动。反转自然渐宽的河流时按新流向调整宽度。
- 进入政区后可设为仅本区、邻区参考或跨区绘制。打开世界对照视口，保留局部编辑与全局构图两个倍率。
- 导出预览会提示图例项数、列数和字号。同一符号的不同颜色各占一项。

- 左侧 7 组工具支持名称与图标、双列图标、单列图标三种显示方式。悬停查看用法，右键或长按带三角的按钮换画法。右键点地图对象、图层或未完成的路径，菜单随目标变化。
- 天然河流支持渐宽、固定宽度和纯笔压。用 Shift+W 在河岸横拖调宽，也可以输入上游、下游及单个节点的宽度。
- S 选择地图符号。点击顶栏符号按钮打开可搜索的符号库。K 管理成图图例。在图例之外单击画布，可直接为该位置挑选符号。
- 工作区标签、顺序和布局随工程保存。进入政区后，相邻陆地保留无标注的白色轮廓。

## 快速试用

点「文件 → 打开示例工程… → 双湾群岛」。在顶部选择「年代」，把左侧切到 1702 年，拖动分隔线比较铁路和地名。切到「交通」计算松津到望湾的路线。切到「排版」打开已有版面，主图与放大框引用不同年代。

## 开始绘图

直接打开 `web/index.html` 即可从空白画布开始。桌面版提供 WinTab 接入和原生工程保存对话框。软件没有附带私人地图、画笔草稿或参考原图。

1. 点「新建」，输入宽高和每个地图单位对应的千米数。图层页的「参考图」可导入 PNG、JPEG 或 WebP，设置位置、尺寸、透明度与层序。
2. B 恢复笔刷，选「陆地」围垦，「海洋」开海。E 可擦除当前属性。P 进入沿边描绘，在顶部选择要加减的范围。单击添加控制点，曲线开关控制圆滑程度，退格键回退，双击或 Enter 闭合。W 拉动已有海岸。按方括号调笔径。
3. R 顺流画河，终点可吸附河、湖、岸。L 画湖，D 擦水，P 也能沿湖岸围合。点「图层 → 河道」可显示流向箭头。M 绘制山脉，按住 E 擦除山脊，单击可落独峰。P 支持湿地、旱区纹理。
4. 在当前层添加政区。G 用画笔划入或划出，P 用轮廓闭合划区。新范围仅取父区内的陆地。同层改隶时，旧辖区及下级辖区同步退界。可用「填满余地」建立最后一个辖区。点击政区行末的 › 可隔离本区并添加下一级。点击顶部的层级名返回。进入政区后用「导出 → 整个选中政区」出分图。每个政区能设置名称、填色、治所和说明。
5. S 添加符号，T 添加标注，V 选择对象并在属性面板编辑，拖动文字或城市可重新定位。独立线状边界可用 N 绘制。K 设置图例，勾选色块可列出当前层的分区。手绘边界线只作标记，分配领土需用 G 或 P。
6. 滚轮缩放，空格拖动平移，I 测距，F 回到当前范围。星标收藏视野。Ctrl+Z 撤销，Ctrl+Shift+Z 或 Ctrl+Y 重做。历史记录默认保留 50 步，可在首选项调整。
7. Ctrl+S 另存完整的 `.atlas` 工程。Ctrl+E 导出当前视野、单独政区或全图的 SVG 或 PNG。导出遵循可见图层。工程总是包含已导入的参考图，即使关闭了参考图层。

## 地理数据与图层

- A 编辑节点，Q 框选，Shift 点击可增减选择。X 在没有下级的政区上画分界线，创建一对共边子区。J 画森林、草原、沙丘、冰原等纹理。
- 可在左侧直接选择道路、铁路或航路，首笔完成时创建图层。Ctrl+L 建立独立矢量图层。1 / 2 / 3 落点、画线和围面。图层可以排序、锁定和设置统一样式。F6 打开属性表，可以筛选数值、编辑字段与批量赋值。
- 分析菜单提供面积测量、空间选择、缓冲、面叠加、范围内统计、地理检查和数值分级。Ctrl+K 打开首选项，Ctrl+F 查找工具和命令，Tab 切换专注画布。
- 保存完整 .atlas 保留图层、画稿、属性和视野。导出属性 CSV、本地坐标 JSON，或配准后导出 GeoJSON。工程坐标和测量保持平面模型。
- 工具栏和图标为独立设计，布局借鉴桌面矢量绘图与 GIS 常用工作流。

## 数位板

「数位板」提供轻重笔测试、最细比例和曲线控制。笔压在 Pointer Events 通道下随每个样点采集，支持浏览器提供的合并事件。Windows Ink 和能向系统报告标准笔事件的驱动可用这条通道。

桌面版「自动」使用标准笔事件和鼠标输入。WinTab 读取系统上下文返回的压力范围，将压力归一化后与最近的系统光标事件匹配。驱动只输出鼠标位置时，可选择 WinTab，并保持驱动提供系统鼠标事件。单纯的鼠标事件不含笔压。切到「鼠标」可使用固定笔径。程序不修改全局驱动设置。

## 构建 Windows x64 版

需要 .NET 8 SDK。运行时使用 .NET 8 Desktop Runtime 和 Microsoft Edge WebView2 Runtime。

```powershell
dotnet publish desktop/AtlasWorkshop.csproj -c Release -o dist/app
```

部署时请保留完整的 dist/app 目录。直接启动其中的 AtlasWorkshop.exe，或把 `.atlas` 拖到 exe 上。普通启动会先进入[作品库](platforms/README.md#作品库)。如需使用同目录的 `startup.txt` 指向默认工程，请用 `--paint` 启动，文件内容是同目录下工程的文件名。便携版优先使用程序目录下的 `.atlas-local`，只读目录下回退到用户应用数据目录。分享前只复制工程或重新构建软件，避免携带缓存。

### 在本机构建安装包

使用 Windows x64、PowerShell 7 和 .NET 8 SDK。在仓库根目录运行以下命令。首次构建从 NuGet 还原本项目的依赖、WiX 5.0.2 和 UI 扩展。后续可在依赖齐备时加 `-Offline`。预构建的安装包随 [GitHub Releases](https://github.com/rimusfirelist/AtlasWorkshop/releases) 发布。

```powershell
./installer/build.ps1
./installer/verify.ps1 -Msi dist/AtlasWorkshop-v1.1.1-x64.msi
```

输出在 `dist/`，包含 MSI 和嵌图的离线 HTML 手册。MSI 包含 .NET 运行时，另需系统的 WebView2 Runtime。默认目标为 `D:\Program Files\AtlasWorkshop`，可在安装向导中更改。没有 D 盘时使用系统 Program Files。安装成功后按需勾选当前用户的桌面快捷方式，默认不勾选。开始菜单始终保留启动入口和说明。

后续 MSI 沿用现有 UpgradeCode 和主程序组件标识，正式更新必须递增三段版本号。写入前按 Windows Installer 的产品登记识别旧版，优先恢复 InstallDir，缺失时从程序组件恢复安装目录。更新页允许回退修改位置。独立解压目录和残留注册表项不会单独触发升级。禁止降级。构建会自动检查 MSI 表、执行顺序和模拟路径，不执行实际安装。

「文件 → 打开最近文件…」或 Ctrl+Shift+O 可查看近期工程。桌面版按完整路径去重，记录上限 10 条。安装版的界面配置位于 `%LOCALAPPDATA%\AtlasWorkshop\View`，文件记录在同级的 `recent-files.json`。网页版使用浏览器本机存储，访问原文件可能需要再次授权。记录不会写入地图或导出内容。

打开工程时可加 `--paint` 直接进入手绘工作区。使用框架依赖方式构建时可用 `dotnet AtlasWorkshop.dll --paint "map.atlas"` 启动。

使用 `AtlasWorkshop.exe --verify` 可自检实际 WebView2 窗口，并在应用目录生成 check.log 和 check.png。开发测试需 Node.js、Playwright 和 Edge，在仓库根目录运行以下命令。

```powershell
npm install --no-save --package-lock=false playwright
node tests/desktop.cjs
node tests/pen-input.cjs
node tests/drawing.cjs
node tests/brushes.cjs
node tests/cursors.cjs
node tests/lessons.cjs
node tests/library.cjs
node tests/boundaries.cjs
node tests/workflow.cjs
node tests/spatial.cjs
node tests/csv.cjs
node tests/workspace.cjs
node tests/terrain.cjs
node tests/network.cjs
node tests/professional.cjs
```

测试覆盖陆地、擦水、山脉、图例、政区三级嵌套、改隶、笔压样点、撤销、工程重放、导出及循环层级拒绝。空间测试覆盖节点增删、点线面、选择集、图层锁、分区、专题设色和数据往返。其余测试检查浮动和停靠、布局与首选项、汇流方向与集水面积、路网通行、年代往返、跨年代出图与 SVG 结构。测试使用独立浏览器上下文。spatial、terrain 和 professional 另支持传入本机大型 .atlas 测试工程路径。

若修改练习图或界面，可运行 `node tests/illustrate.cjs` 重新生成 `web/guide` 中的示例缩略图和手册配图。检查新截图后再提交。

## 文件结构与边界

- [工程格式](FORMAT.md)描述可编辑文件、坐标、图元和模块接口。
- 画布按视野筛选对象，缓存不同缩放级别的轮廓、山形及路径。绘图中使用独立预览层，抬笔提交。大量点、很长的连续笔画和超大图幅仍可能阻塞主线程。
- 手绘河道以点序表达流向。高程可推演或从 ASC 导入。修改海岸、高程或山脉后需要重新提取水文结果或人工修整。山形表达相对坡度和高度。地图使用平面比例尺。
- 仅在手动保存、导入或复制后将工程放入作品库。编辑时每 5 分钟及离开时更新「恢复的」中唯一一份备份。Ctrl+S 也会保存还没按 Enter 完成的逐点路径。请另存正式工程作备份。重开工程会恢复内容和视野，撤销栈仅在当前会话可用。SVG 用于成图，导出时裁切的图层可能保留画框外路径。只分享可见像素时请导出 PNG。

## 符号设计参考

符号库提供 125 个内置点符号和 58 种线面画法或样式。符号按用途组织并独立绘制。分类参考 [USGS 地形图符号指南](https://www.usgs.gov/ngp-standards-and-specifications/us-topo-map-symbol-guide)和 [NOAA / NGA 海图符号资料](https://www.nauticalcharts.noaa.gov/publications/docs/us-chart-1/ChartNo1.pdf)。[ISO 19117](https://www.iso.org/standard/46226.html)描述地理信息表达、符号与目录的概念模型。这里使用常见制图约定，未做各专业规范的逐项符合性认证，不能用于实际导航。

## 接口资料与组件

- [Wacom WinTab 参考](https://developer-docs.wacom.com/docs/icbt/windows/wintab/wintab-reference/)介绍压力轴、消息与数据包。[合并笔事件](https://developer.mozilla.org/en-US/docs/Web/API/PointerEvent/getCoalescedEvents)说明了浏览器支持条件。
- [WebView2 SDK](https://www.nuget.org/packages/Microsoft.Web.WebView2/1.0.3405.78) 在构建时由 NuGet 还原。
- `web/clipper.js` 使用 Angus Johnson 的 Clipper 及 Timo 的 JavaScript 移植，其中含 Tom Wu 的 JSBN。版权声明见源文件和 [第三方组件](THIRD_PARTY.md)。
