# 工程接口 v2

0.2 读取 AtlasWorkshop/1 和 AtlasWorkshop/2。保存时统一写入 AtlasWorkshop/2。以下最小结构中的必要字段沿用 v1。

`.atlas` 使用 UTF-8 JSON。可以在任意环境生成，再用文件选择器打开。下面是一个可直接保存为 .atlas 的例子。

```json
{
  "format": "AtlasWorkshop/2",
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
- features 可使用 river、ridge、lake、border、marker、label 和 pattern。河流和边界线使用 pts 和 width，河流点序由上游指向下游。可变宽笔迹另存每个点的 radii 与轮廓 band。湖泊和纹理用 rings。山脉用 pts、半径 r、相对高度 high、陡度 steep、坡向 side、随机种子 seed。符号和标签使用 x、y、text、size。标记 icon 可选 capital、city、port、ruin、star、peak、dot。
- 参考图 reference 通过 src 内嵌 PNG、JPEG 或 WebP，rect 指定左、上、宽、高。文件中不需要绝对路径。

## 扩展数据

- layers 按从上到下排序。缺省时创建内置图层。创建自定义图层时保留全部内置项，并插入 id 以 v_ 开头的图层对象。kind 取 point、line 或 polygon。必备显示属性有 name、visible、locked、opacity、color、stroke、width、fill。颜色为六位十六进制，opacity 取 0 至 1，fill 取 0 至 100。线型 style 可用 solid、dash、dot、road、rail、route。图层可以定义 fields 数组，每项含 name 和 type，类型使用 number 或 text。
- 自定义要素 type 为 vector，layerId 指向对应图层，点用 x 和 y，线用 pts，面用 rings。原始政区与内置地物也可携带 attrs 字典，值为文本、有限数字或布尔值。
- geo 可选，包含 x、y、lon、lat。grid 包含 show、step、export。page 包含 title、subtitle、frame、north、scale。theme 保存当前字段分级，包括 layer、scope、key、title、min，以及按上限升序排列的 bins，每个元素包含 limit 和 color。
- 使用交换数据时，一个要素的几何、名称和属性可单独导出。地理配准、图层样式、压感、图例与层级只有工程可完整保存。内置 SVG 装饰路径不参与空间运算。

## 项目模块

web/spatial.js 实现平面关系、缓冲、分析检查与分区。web/editing.js 实现点线面输入和直接编辑。web/exchange.js 负责本地与地理坐标交换。web/datatable.js 管理字段、表格和专题设色。web/workbench.js 管理菜单、导航、图层面板、快捷工作区与制图命令。

`web/geometry.js` 实现轮廓布尔运算、笔压轮廓和岸线变形。`web/studio.js` 管理工程版本和相机。`web/render.js` 共用屏幕、PNG 和 SVG 渲染流程。`web/input.js` 处理笔输入、擦除与行政区改隶。`web/files.js` 管理文件检查、持久化和恢复。桌面通信仅面向随程序打包的本地页面。

工程对象从 snapshot() 导出，经 checkDocument() 检查后可交给 loadProject()。这些函数属于编辑器内部接口，后续版本可能调整。第三方工具建议交换带格式版本的 JSON。
