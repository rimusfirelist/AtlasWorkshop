# Atlas Workshop 绘图室 0.4 · 开发中

本仓库提供源码、测试和开发文档。界面、工程格式与绘制行为仍可能调整。欢迎通过 Issue 报告问题或通过 Pull Request 贡献改进。请用虚构示例或最小复现说明测试过程，避免提交个人工程、构建产物或缓存。

[工作区与专业工具](STUDIO.md) · [绘图操作指南](WORKFLOW.md) · [工程格式](FORMAT.md) · [第三方组件](THIRD_PARTY.md)

这是一款面向虚构世界与本地平面地图的离线矢量编辑器。可绘制海岸、地貌和政区，管理空间数据，推演水文与交通，比较不同年代并制作多图框版面。支持 v1、v2 与 v3 工程，保存统一采用 v3。较旧的程序可能无法读取新增符号，请另存副本后再编辑。

## 这一版能做什么

- 左侧 7 组工具支持名称与图标、双列图标、单列图标三种显示方式。悬停查看用法，右键或长按带三角的按钮换画法。右键点地图对象、图层或未完成的路径，菜单随目标变化。
- 天然河流支持渐宽、固定宽度和纯笔压。用 Shift+W 在河岸横拖调宽，也可以输入上游、下游及单个节点的宽度。
- S 选择地图符号。点击顶栏符号按钮打开可搜索的符号库。K 管理成图图例。在图例之外单击画布，可直接为该位置挑选符号。
- 工作区标签、顺序和布局随工程保存。进入政区后，相邻陆地保留无标注的白色轮廓。

## 快速试用

点「文件 → 打开示例 · 双湾群岛」。在顶部选择「年代」，把左侧切到 1702 年，拖动分隔线比较铁路和地名。切到「交通」计算松津到望湾的路线。切到「排版」打开已有版面，主图与放大框引用不同年代。示例是软件附带的虚构数据。

## 开始绘图

直接打开 `web/index.html` 即可从空白画布开始。桌面版提供 WinTab 接入和原生工程保存对话框。软件没有附带私人地图、画笔草稿或参考原图。

1. 点「新建」，输入宽高和每个地图单位对应的千米数。图层页的「参考图」可导入 PNG、JPEG 或 WebP，设置位置、尺寸、透明度与层序。
2. B 添加陆地，E 擦除陆地。P 进入沿边描绘，在顶部选择要加减的范围。单击添加控制点，曲线开关控制圆滑程度，退格键回退，双击或 Enter 闭合。W 拉动已有海岸。按方括号调笔径。
3. R 顺流画河，终点可吸附河、湖、岸。L 画湖，D 擦水，P 也能沿湖岸围合。点「图层 → 河道」可显示流向箭头。M 绘制山脉，按住 Alt 擦除山脊，单击可落独峰。P 支持湿地、旱区纹理。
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

桌面版「自动」优先使用标准笔事件。WinTab 读取系统上下文返回的压力范围，将压力归一化后与最近的系统光标事件匹配。驱动只输出鼠标位置时，可选择 WinTab，并保持驱动提供系统鼠标事件。单纯的鼠标事件不含笔压。切到「鼠标」可使用固定笔径。程序不修改全局驱动设置。

## 构建 Windows x64 版

需要 .NET 8 SDK。运行时使用 .NET 8 Desktop Runtime 和 Microsoft Edge WebView2 Runtime。

```powershell
dotnet publish desktop/AtlasWorkshop.csproj -c Release -o dist/app
```

部署时请保留完整的 dist/app 目录。直接启动其中的 AtlasWorkshop.exe，或把 `.atlas` 拖到 exe 上。可在 exe 同目录新建 UTF-8 编码的 `startup.txt`，第一行填写同目录内一个工程的文件名，用作默认启动工程。桌面版优先把本机缓存放到安装目录下的 `.atlas-local`。只读安装目录会回退到用户应用数据目录。分享前只复制工程或重新构建软件，避免携带缓存。

使用 `AtlasWorkshop.exe --verify` 可自检实际 WebView2 窗口，并在应用目录生成 check.log 和 check.png。开发测试需 Node.js、Playwright 和 Edge，在仓库根目录运行以下命令。

```powershell
npm install --no-save --package-lock=false playwright
node tests/desktop.cjs
node tests/drawing.cjs
node tests/spatial.cjs
node tests/workspace.cjs
node tests/terrain.cjs
node tests/network.cjs
node tests/professional.cjs
```

测试覆盖陆地、擦水、山脉、图例、政区三级嵌套、改隶、笔压样点、撤销、工程重放、导出及循环层级拒绝。空间测试覆盖节点增删、点线面、选择集、图层锁、分区、专题设色和数据往返。其余测试检查浮动和停靠、布局与首选项、汇流方向与集水面积、路网通行、年代往返、跨年代出图与 SVG 结构。测试使用独立浏览器上下文。spatial、terrain 和 professional 另支持传入本机大型 .atlas 测试工程路径。

## 文件结构与边界

- [工程格式](FORMAT.md)描述可编辑文件、坐标、图元和模块接口。
- 画布按视野筛选对象，缓存不同缩放级别的轮廓、山形及路径。绘图中使用独立预览层，抬笔提交。大量点、很长的连续笔画和超大图幅仍可能阻塞主线程。
- 手绘河道以点序表达流向。高程可推演或从 ASC 导入。修改海岸、高程或山脉后需要重新提取水文结果或人工修整。山形表达相对坡度和高度。地图使用平面比例尺。
- 自动暂存只保留最近一份本地草稿，不能代替主动保存。重开工程会恢复内容和视野，撤销栈仅在当前会话可用。SVG 用于成图，导出时裁切的图层可能保留画框外路径。只分享可见像素时请导出 PNG。

## 符号设计参考

符号库提供 125 个内置点符号和 58 种线面画法或样式。符号按用途组织并独立绘制。分类参考 [USGS 地形图符号指南](https://www.usgs.gov/ngp-standards-and-specifications/us-topo-map-symbol-guide)和 [NOAA / NGA 海图符号资料](https://www.nauticalcharts.noaa.gov/publications/docs/us-chart-1/ChartNo1.pdf)。[ISO 19117](https://www.iso.org/standard/46226.html)描述地理信息表达、符号与目录的概念模型。这里使用常见制图约定，未做各专业规范的逐项符合性认证，不能用于实际导航。

## 接口资料与组件

- [Wacom WinTab 参考](https://developer-docs.wacom.com/docs/icbt/windows/wintab/wintab-reference/)介绍压力轴、消息与数据包。[合并笔事件](https://developer.mozilla.org/en-US/docs/Web/API/PointerEvent/getCoalescedEvents)说明了浏览器支持条件。
- [WebView2 SDK](https://www.nuget.org/packages/Microsoft.Web.WebView2/1.0.3405.78) 在构建时由 NuGet 还原。
- `web/clipper.js` 使用 Angus Johnson 的 Clipper 及 Timo 的 JavaScript 移植，其中含 Tom Wu 的 JSBN。版权声明见源文件和 [第三方组件](THIRD_PARTY.md)。
