# Atlas Workshop 绘图室

用于制作虚构世界政治地图的离线矢量编辑器。工程带有海陆轮廓、任意层级的政区树、山脉线稿、水系、城市、地名、参考图和图例。桌面外壳使用 .NET 8 与 WebView2，网页端使用 Canvas 2D 和 SVG，几何运算在本机完成。

## 开始绘图

直接打开 `web/index.html` 即可从空白画布开始。桌面版提供 WinTab 接入和原生工程保存对话框。软件没有附带私人地图、画笔草稿或参考原图。

1. 点「新建」，输入宽高和每个地图单位对应的千米数。图层页的「参考图」可导入 PNG、JPEG 或 WebP，设置位置、尺寸、透明度与层序。
2. B 添加陆地，E 擦除陆地。P 进入沿边描绘，在顶部选择要加减的范围。单击添加控制点，曲线开关控制圆滑程度，退格键回退，双击或 Enter 闭合。W 拉动已有海岸。按方括号调笔径。
3. R 顺流画河，终点可吸附河、湖、岸。L 画湖，D 擦水，P 也能沿湖岸围合。点「图层 → 河道」可显示流向箭头。M 绘制山脉，按住 Alt 擦除山脊，单击可落独峰。P 支持湿地、旱区纹理。
4. 在当前层添加政区。G 用画笔划入或划出，P 用轮廓闭合划区。新范围仅取父区内的陆地。同层改隶时，旧辖区及下级辖区同步退界。可用「填满余地」建立最后一个辖区。点击政区行末的 › 可隔离本区并添加下一级。点击顶部的层级名返回。进入政区后用「导出 → 整个选中政区」出分图。每个政区能设置名称、填色、治所和说明。
5. S 添加符号，T 添加标注，V 选择对象并在属性面板编辑，拖动文字或城市可重新定位。独立线状边界可用 N 绘制。K 设置图例，勾选色块可列出当前层的分区。手绘边界线只作标记，分配领土需用 G 或 P。
6. 滚轮缩放，空格拖动平移，I 测距，F 回到当前范围。星标收藏视野。Ctrl+Z 撤销，Ctrl+Shift+Z 或 Ctrl+Y 重做。历史记录最多 50 步。
7. Ctrl+S 另存完整的 `.atlas` 工程。Ctrl+E 导出当前视野、单独政区或全图的 SVG 或 PNG。导出遵循可见图层。工程总是包含已导入的参考图，即使关闭了参考图层。

## 数位板

「数位板」提供轻重笔测试、最细比例和曲线控制。笔压在 Pointer Events 通道下随每个样点采集，支持浏览器提供的合并事件。Windows Ink 和能向系统报告标准笔事件的驱动可用这条通道。

桌面版「自动」优先使用标准笔事件。WinTab 读取系统上下文返回的压力范围，将压力归一化后与最近的系统光标事件匹配。驱动只输出鼠标位置时，可选择 WinTab，并保持驱动提供系统鼠标事件。单纯的鼠标事件不含笔压。切到「鼠标」可使用固定笔径。程序不修改全局驱动设置。

## 构建 Windows x64 版

需要 .NET 8 SDK。运行时使用 .NET 8 Desktop Runtime 和 Microsoft Edge WebView2 Runtime。

```powershell
dotnet publish desktop/AtlasWorkshop.csproj -c Release -o dist
```

发布时请保留整个 dist 目录。直接启动其中的 AtlasWorkshop.exe，或把 `.atlas` 拖到 exe 上。可在 exe 同目录新建 UTF-8 编码的 `startup.txt`，第一行填写同目录内一个工程的文件名，用作默认启动工程。桌面版优先把本机缓存放到安装目录下的 `.atlas-local`。只读安装目录会回退到用户应用数据目录。分享前只复制工程或重新构建软件，避免携带缓存。

使用 `AtlasWorkshop.exe --verify` 可自检实际 WebView2 窗口，并在应用目录生成 check.log 和 check.png。开发测试需 Node.js、Playwright 和 Edge，在仓库根目录运行以下命令。

```powershell
npm install --no-save --package-lock=false playwright
node tests/desktop.cjs
```

测试覆盖陆地、擦水、山脉、图例、政区三级嵌套、改隶、笔压样点、撤销、工程重放、导出及循环层级拒绝。测试使用独立浏览器上下文。

## 文件结构与边界

- [工程格式](FORMAT.md)描述可编辑文件、坐标、图元和模块接口。
- 画布按视野筛选对象，缓存不同缩放级别的轮廓、山形及路径。绘图中使用独立预览层，抬笔提交。大量点、很长的连续笔画和超大图幅仍可能阻塞主线程。
- 流向按河道点序读取。手绘岸线或移动山脉后需要人工检查水文关系。山形表达相对坡度和高度。地图使用平面比例尺。
- 自动暂存只保留最近一份本地草稿，不能代替主动保存。重开工程会恢复内容和视野，撤销栈仅在当前会话可用。SVG 用于成图，导出时裁切的图层可能保留画框外路径。只分享可见像素时请导出 PNG。

## 接口资料与组件

- [Wacom WinTab 参考](https://developer-docs.wacom.com/docs/icbt/windows/wintab/wintab-reference/)介绍压力轴、消息与数据包。[合并笔事件](https://developer.mozilla.org/en-US/docs/Web/API/PointerEvent/getCoalescedEvents)说明了浏览器支持条件。
- [WebView2 SDK](https://www.nuget.org/packages/Microsoft.Web.WebView2/1.0.3405.78) 在构建时由 NuGet 还原。
- `web/clipper.js` 使用 Angus Johnson 的 Clipper 及 Timo 的 JavaScript 移植，其中含 Tom Wu 的 JSBN。版权声明见源文件和 [第三方组件](THIRD_PARTY.md)。
