# 工程接口 v3

Atlas Workshop v1.1.0 读取 AtlasWorkshop/1、AtlasWorkshop/2 和 AtlasWorkshop/3。保存时统一写入 AtlasWorkshop/3。以下最小结构中的必要字段沿用 v1。

`.atlas` 使用 UTF-8 JSON。可以在任意环境生成，再用文件选择器打开。下面是一个可直接保存为 .atlas 的例子。

```json
{
  "format": "AtlasWorkshop/3",
  "title": "石湾",
  "bounds": [0,0,500,360],
  "km": 2,
  "sea": "#bddfea",
  "land": "#f1eadb",
  "rings": [[[36,160],[170,60],[430,100],[360,245],[180,320],[75,244]]],
  "regions": [
    {"id":"a","parent":"","name":"南港","kind":"港区","x":211,"y":204,"color":"#e8bb90",
     "rings":[[[120,188],[290,170],[310,243],[180,320]]]}
  ],
  "features": [
    {"id":"b","type":"river","width":2,"pts":[[140,125],[182,168],[230,190],[360,245]]},
    {"id":"c","type":"marker","icon":"port","text":"石湾港","x":338,"y":245,"size":9}
  ],
  "bookmarks": [],
  "legend": true,
  "legendTitle": "石湾"
}
```

## 坐标与拓扑

- 坐标横向向右、纵向向下，角度用度。bounds 是左、上、宽、高，view 是中心横坐标、中心纵坐标、宽、高。km 是每单位千米数。坐标运算按一万倍整数化。
- rings 是轮廓环列表。环由至少三组数对组成，不必重复首点。奇偶规则确定岛、洞与内岛。输入时保持同级政区无重叠，子区位于父区内。导入只检查数据格式和层级循环，不能替代几何检查。
- regions 与 features 共用一个唯一 ID 空间。顶级政区 parent 为空字符串，下级指向现有政区 ID。区域标签坐标由 x、y 指定，扩展字段有 kind、seat、sx、sy、info、size 和 angle。focus 指定当前隔离区。
- bookmarks 数组每项为名称、中心 x、中心 y、可视宽度、高度和可选的焦点政区 ID。layers 省略时使用默认图层顺序。
- features 可使用 river、ridge、lake、border、marker、label 和 pattern。河流和边界线使用 pts 和 width，河流点序由上游指向下游。可变宽河流的 radii 与 pts 一一对应，单位为地图单位，存储半径。width 是平均直径。widthMode 标记 flow、pressure、flat、d8 或 sampled。屏幕与 SVG 从同一采样序列构造轮廓。旧 band 可读取，新编辑不再保存冗余面。湖泊和纹理用 rings。山脉用 pts、半径 r、相对高度 high、陡度 steep、坡向 side、随机种子 seed。符号和标签使用 x、y、text、size。标记 icon 可选内置符号键或当前工程的自定义键。
- 参考图 reference 通过 src 内嵌 PNG、JPEG 或 WebP，rect 指定左、上、宽、高。文件中不需要绝对路径。

## 扩展数据

- layers 按从上到下排序。缺省时创建内置图层。创建自定义图层时保留全部内置项，并插入 id 以 v_ 开头的图层对象。kind 取 point、line 或 polygon。必备显示属性有 name、visible、locked、opacity、color、stroke、width、fill。颜色为六位十六进制，opacity 取 0 至 1，fill 取 0 至 100。线型 style 可用 solid、dash、dot、road、rail、route。图层可以定义 fields 数组，每项含 name 和 type，类型使用 number 或 text。
- 自定义要素 type 为 vector，layerId 指向对应图层，点用 x 和 y，线用 pts，面用 rings。原始政区与内置地物也可携带 attrs 字典，值为文本、有限数字或布尔值。
- geo 可选，包含 x、y、lon、lat。grid 包含 show、step、export。page 包含 title、subtitle、frame、north、scale。theme 保存当前字段分级，包括 layer、scope、key、title、min，以及按上限升序排列的 bins，每个元素包含 limit 和 color。
- 使用交换数据时，一个要素的几何、名称和属性可单独导出。地理配准、图层样式、压感、图例与层级只有工程可完整保存。内置 SVG 装饰路径不参与空间运算。

## 第三版扩展

- elevation 是内置的高程图层。老工程补充此行时不产生高程数据。dem 保存左上角 x、y，格宽 cell，列行数 nx、ny 和逐行排列的 z 数组。空值为 null，高程单位为米。source 标明导入或推演，mode 可为 shade 或 height。等高线为独立矢量线，contourStep 标明间距。自动河流保存 generated 字段 d8。
- 交通图层的 style 可选 road、rail、route，其他线层设置 network 也可参与。图层 speed 为默认千米时速。对象 traffic 保存 speed、grade、closed、one。方向可为 both、forward、back。analysisResult 标记计算所得图层，防止重复纳入路网。
- epochs 按 year 从小到大排序。id 必须唯一，era 指向当前年份条目，当前条目的 scene 为 null，画面数据在顶层字段。其他条目在 scene 中保留地区、海陆、图层、地物、参考图、图例标题及附注、专题和高程。reuse 数组列出保存时与当前画面共享的字段名，在加载时还原。文档坐标、图幅和版面在各年代共享。
- sheet 的 paper 取 a4、a4p、a3、a3p。items 从后向前绘制，每个对象的位置和宽高单位为 0.25 毫米。map 的 cam 是中心 X、中心 Y、每地图单位在纸面上占用的排版单位数。root 可指向政区，era 可固定年代。legend 的 link 关联图框。text 保存文字、字级、对齐方式和颜色。
- legendPos 保存自由图例在剩余画布宽高中的相对位置。letter.mode 可为 auto、fixed、off 或 path。点标注的 x、y 为显示像素偏移，沿线标注的 x 是中心位置百分比，y 为法向偏移。pad 为避让边距，tracking 为沿线字距。
- workspaces.active 为打开时选中的标签键。tabs 按显示顺序保存 key、label、base、layout。布局描述面板组、当前面板、停靠、折叠、尺寸及工具栏模式，打开时重新验证。空缺时使用启动模板。
- symbols 是在各年代共享的自定义符号集，最多 512 项。每项有唯一的 u_ 前缀 key、名称 name、颜色 color、填充 fill 和 24 × 24 路径 d。工程只存储路径，排除脚本、外链和 SVG 文档。
- 界面首选项和输入设备保存在本机。撤销历史、临时路线和年代对照分隔线不写入工程。

## 项目模块

web/workspace.js 管理面板组与预设。web/terrain.js 管理高程和汇流。web/traffic.js 管理交通拓扑。web/epochs.js 管理年代切换与共享场景。web/lettering.js 实现标注设置、路径采样和图例拖动。web/layout.js 实现页面与多图框输出。web/example.js 定义可编辑的虚构示例。

web/toolbar.js 管理绘制入口和控制点操作，web/context.js 管理上下文菜单与悬停提示，web/rivers.js 负责河宽采样、编辑和渲染，web/signs.js 提供符号库与自定义图标。web/spatial.js 实现平面关系、缓冲、分析检查与分区。web/editing.js 实现点线面输入和直接编辑。web/exchange.js 负责本地与地理坐标交换。web/datatable.js 管理字段、表格和专题设色。web/workbench.js 管理菜单、导航、图层面板、快捷工作区与制图命令。

`web/geometry.js` 实现轮廓布尔运算、笔压轮廓和岸线变形。`web/studio.js` 管理工程版本和相机。`web/render.js` 共用屏幕、PNG 和 SVG 渲染流程。`web/input.js` 处理笔输入、擦除与行政区改隶。`web/files.js` 管理文件检查、持久化和恢复。桌面通信仅面向随程序打包的本地页面。

新增可选字段兼容 v3 的基础几何。旧程序会忽略其中的编辑状态。需要保留未完成路径时请在 0.5 或更新版本中继续工作。

- `projectId` 将草稿归入同一工程。复制文件或另存副本会沿用这个标识。本机 IndexedDB 用 mode 区分每个标识的手动保存版本（saved）和最近一次恢复备份（recovery）。每 5 分钟及离开工程时更新恢复备份。旧版缺少分类的作品仍留在库中。
- `pendingPath` 保存逐点绘制中的工具、预设、目标、控制点、可选手柄和笔触参数。手柄为相对锚点的二维偏移。成图导出仅包含完成的对象。
- `comparison` 记录世界对照是否开启及其相机。跨区绘制开关只在当前视图中有效。
- `flowHead` 是自然渐宽河道上游半径与基准半径的比值。汇合点跟随关系由编辑时的实际端点坐标确定。

工程对象从 snapshot() 导出，经 checkDocument() 检查后可交给 loadProject()。这些函数属于编辑器内部接口，后续版本可能调整。第三方工具建议交换带格式版本的 JSON。

## 示例讲解

示例工程可带 `lesson`，其中 `key` 对应内置主题，`steps` 为 `[x, y, 标题, 操作, 预期结果]` 数组，坐标用地图单位。讲解只作为纯文字显示。无法识别的主题或不合格式的讲解不会显示。讲解随工程保存，当前阅读进度只保留在本次打开期间。导出地图和版面均不包含提示。

## 画笔与归属

- 工程级可选字段 `annotationBrushes` 保存地表画笔定义。每个定义有 `id`、`name`、`style`、`color`、`spacing`、`diam`，以及可选的自绘 `tip`。笔尖为分笔记录的整数点列，坐标范围 0 至 32。图案以中心为原点生成相对路径。每支最多 24 笔、共 80 个点，每个工程最多 256 支。
- 自定义地表面仍为 `pattern`，通过 `brushId` 引用工程画笔。对象保留基础纹理、颜色和间距，便于旧版读取。旧版无法还原自绘笔尖。相同图案的画笔按 ID 区分。工程内所有年代共享画笔定义。
- 未归属陆地是海岸包络内没有被顶层政区覆盖的区域。棋盘格只在编辑器绘制，不写入地图颜色。未完成的陆地围合路径可通过 `pendingPath.landOwner` 保留当前归属。
- 工作区面板仍使用 `inkPanel` 作为持久标识。旧工作区可直接恢复为画笔面板。

- `boundaryStyles` 为工程级层号到线型的映射，层号从 1 开始。政区的 `childBorder` 可覆盖其直属下级的线型。每条设置含 `kind`、`color` 和 `width`。自动交界由可见政区共边派生，工程中不重复存线。独立手绘界线仍是 `border` 对象。
