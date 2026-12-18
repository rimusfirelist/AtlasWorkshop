# Atlas 本地协作

Windows 和 macOS 安装包已包含协作组件。普通绘图不需要 Node.js。启用协作需安装 Node.js 22.16 或更高版本，安装后重启绘图室。Windows 支持默认安装目录下的 Node.js 和 Edge。macOS 支持 `/opt/homebrew/bin/node` 或 `/usr/local/bin/node`，建议配合「应用程序」里的 Google Chrome 使用。

在作品库打开「本地协作」。建议先打开「潮门列岛」示例，手动保存到单独的文件夹。协作窗口使用临时浏览器环境，请以磁盘上的工程为准。命令行使用 `node "<安装目录>/automation/atlas.mjs" --help`。Mac 的安装目录指 `/Applications/Atlas Workshop.app/Contents/Resources/app`。网页版和 Android 版可通过导出和导入 .atlas 与桌面协作。

1. 选择「打开协作画布」，指定磁盘上的工程。完成一笔后会直接写回原文件。右下角的协作面板可以框选保护区、查看和还原快照。保护区只限制通过本工具进行的自动编辑，手绘仍可进行。
2. 再从作品库选择「复制只读配置」或「复制读写配置」，选择工程所在的专用目录。把配置合并到支持标准输入输出的 MCP 客户端。无需启动 HTTP 服务。客户端可能会把读取的内容发给模型提供方，只选择愿意分享的工程。
3. 让助手先调用 `atlas_inspect`，再用 `atlas_query` 和 `atlas_render` 查看局部。用 `atlas_preview` 看完效果后，对同一 revision 提交 `atlas_apply`。协作窗口在空闲时读取新版本。若双方同时改图，停止写入并保留窗口内的编辑，请另存副本再合并。

## 从源码启动

需要 Node.js 22.16 以上，在仓库根目录运行。Windows 默认使用 Edge，其他系统运行 `npm --prefix automation run browser` 安装 Chromium。可用 ATLAS_BROWSER 指定 chromium、msedge 或 chrome。Windows 图形入口的构建脚本为 `automation/windows-snapshot.ps1`，要求 .NET 8 SDK 和默认路径安装的 Node.js。

```sh
npm ci --prefix automation --ignore-scripts
node automation/atlas.mjs create coast.atlas '{"example":"coast"}'
node automation/atlas.mjs inspect coast.atlas
node automation/atlas.mjs live coast.atlas
```

在另一个终端使用 CLI。Windows PowerShell 7 和常见 Unix shell 可以直接传单引号包围的 JSON，也可传 `@plan.json` 或用 `-` 从标准输入读取。

```sh
node automation/atlas.mjs query coast.atlas '{"id":"tide","geometry":true}'
node automation/atlas.mjs render coast.atlas '{"box":[680,100,320,340],"pixels":900,"output":"east.png"}'
node automation/atlas.mjs protect coast.atlas '{"add":{"name":"西岸","box":[60,30,510,500]}}'
node automation/atlas.mjs preview coast.atlas @plan.json
node automation/atlas.mjs apply coast.atlas @plan.json
node automation/atlas.mjs audit coast.atlas
node automation/atlas.mjs history coast.atlas
node automation/atlas.mjs schema apply
```

把下面的计划保存为 plan.json，替换 revision 为 inspect 返回的完整值。示例在东岬画出一条山脊。坐标向右、向下递增。box 表示左、上、宽、高。query 返回的对象 box 为左、上、右、下。

```json
{
  "revision": "替换为当前工程的 SHA-256",
  "label": "东岬补画山脊",
  "operations": [
    {"op":"ridge","id":"east-ridge","pts":[[772,184],[810,209],[852,197],[887,211]],"r":24,"steep":0.8,"high":[0.3,0.8,0.95,0.4]}
  ]
}
```

## MCP 配置示例

将两个路径替换为绝对路径。仅支持目录第一层的 .atlas 文件。只读会话仍可模拟修改，不会写入。移除最后一项 `--readonly` 可允许新建、提交、还原和另存图像。

```json
{"mcpServers":{"atlas":{"command":"node","args":["/path/to/AtlasWorkshop/automation/atlas.mjs","mcp","--root","/path/to/maps","--readonly"]}}}
```

每个工具名由 `atlas_` 和下列命令组成，除 projects 外均传入 file 文件名。

| 命令 | 用法 |
| --- | --- |
| projects / create | 列表、新建空白或 coast、district、river、trains、eras 示例 |
| inspect / query | 读取分区、符号、图层和比例。按 id、名称、矩形或点查询。@land 获取海岸。offset、limit 分页 |
| render | 以像素长边和 box 取图，可用 focus 聚焦某政区。默认返回 PNG，写文件可选 SVG |
| audit | 同级重叠、越界、河源、下游衔接及高程回升检查。无数字高程时不能判断逆流。推演高程只是参考 |
| preview / apply | 预演或一次提交最多 256 步。任一步失败就取消整批。冲突后重新读取并核对，不要仅替换版本号 |
| history / restore | 查看历史。restore 传当前 revision，省略 target 撤销上次操作，指定 target 还原对应快照。还原本身也会留档 |

用 `node automation/atlas.mjs schema` 查看完整参数。land、sea、warp 编辑海岸，region、area 编辑政区和面，river、ridge、border、road、path 编辑线，biome、lake 绘制地表，marker、label、legend 管理标注，layer、vector 处理矢量图层，properties、move、delete 处理对象，elevation、streams 推演高程和汇流。河流 pts 从上游到下游，width 为河口直径，radii 为各点半径。地表需要陆地，先画父区再画子区。同级新绘范围优先。保护区会保守拦截包围盒相交的线段。

## 保存与回退

独立工程的历史保存在同目录 `.atlas-history`，按文件名分开。内容相同的版本共用数据。请连同这个目录一起备份，改名会断开历史关联。历史会占用磁盘空间。锁在 CLI 和协作窗口管理，MCP 不提供解锁命令。具有其他文件访问工具的助手仍可能直接写文件。避免同时在其他应用中覆盖同一文件。

测试使用 `npm --prefix automation test`。本地开发版本封存步骤见 [发布流程](../RELEASING.md)。
