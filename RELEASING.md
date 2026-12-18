# 发布 Atlas Workshop

1. 核对远端、待处理的 PR 和本地工作区。保留提交历史，审查本轮新增文件，排除个人工程、签名材料、访问凭据、测试输出和缓存。
2. 更新 `CHANGELOG.md`，同步 README、使用说明、应用标题、桌面工程、Mac 包版本、Android versionName，递增 versionCode。每次发布都在 Release 正文写出更新内容、兼容性和签名状态。
3. 运行编辑器回归及 [各平台构建与测试](platforms/README.md)。用 `node platforms/standalone.cjs` 导出完整的单文件离线编辑器。将其单独放进空目录，验证断网打开、示例、手册、保存和重新导入。带 Guide 后缀的文件仅是手册。
4. 确认主分支提交，手动触发同一提交的 macOS 工作流。核对工作流 SHA、安装包内容和测试结果。用同一提交创建版本标签。不要移动已发布的标签。
5. 创建 GitHub Release 草稿，只附 Windows x64 MSI、macOS 通用 PKG、Android APK 和完整编辑器 HTML，逐一比对 SHA-256 和大小。发布后检查匿名访问。
6. 在已获取远端分支和标签的仓库中运行 `node platforms/publish-pages.cjs vX.Y.Z` 检查站点树，加 `--push` 同步网站。脚本从标签提取网页及许可，按版本更新静态资源地址，保留 gh-pages 历史。核对 Pages 构建状态及线上 `version.json`，使用公开网址运行 `tests/platforms.cjs` 和 `tests/tablets.cjs`，确认导出和回读。
