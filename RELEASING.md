# 发布 Atlas Workshop

## 每轮更新先同步 GitHub

- 开始修改前确认仓库、分支和 `git status`，保留本地未提交的工作。运行 `git fetch origin --tags`，核对已合并和待审的 PR。在干净的 `main` 上执行 `git merge --ff-only origin/main`，从同步后的代码开始开发。待审 PR 单独评审。
- 提交和推送前再次获取远端更新，用 `git merge-base --is-ancestor origin/main HEAD` 确认当前分支已包含远端主线。如果历史分叉，保留双方提交，合并远端改动并解决冲突。若推送期间远端有新提交，同样先同步、再验证，不强推或改写已发布的历史。
- 合并后复查涉及同一功能的改动，运行对应 PR 的回归测试。若发布候选提交发生变化，从新提交重新测试并构建安装包、离线 HTML 和网站。

## 本地开发快照

每轮修改都在 `automation/package.json` 递增开发编号，例如 `1.2.0-snapshot.1`、`1.2.0-snapshot.2`。在 `SNAPSHOTS.md` 记录变化并完成回归测试。提交后执行 `npm --prefix automation run snapshot`，保留本地 Git 引用、源码 ZIP、提交号和 SHA-256。不得复用快照编号。开发快照不推送，不打正式标签，不部署 Pages，不更新本机正式安装版。

## 发布清单

仅在维护者明确要求上传 GitHub 发布正式版时执行。先确定正式版本号，汇总历次快照日志并将各端版本同步到正式号，复查快照与私人资料没有被纳入发行内容。

1. 确认已完成上述同步和回归验证。审查本轮新增文件，排除个人工程、签名材料、访问凭据、测试输出和缓存。
2. 更新 `CHANGELOG.md`，同步 README、使用说明、应用标题、桌面工程、Mac 包版本、Android versionName，递增 versionCode。每次发布都在 Release 正文写出更新内容、兼容性和签名状态。
3. 运行编辑器回归及 [各平台构建与测试](platforms/README.md)。用 `node platforms/standalone.cjs` 导出完整的单文件离线编辑器。将其单独放进空目录，验证断网打开、示例、手册、保存和重新导入。带 Guide 后缀的文件仅是手册。
4. 确认主分支提交，手动触发同一提交的 macOS 工作流。核对工作流 SHA、安装包内容和测试结果。用同一提交创建版本标签。不要移动已发布的标签。
5. 创建 GitHub Release 草稿，只附 Windows x64 MSI、macOS 通用 PKG、Android APK 和完整编辑器 HTML，逐一比对 SHA-256 和大小。发布后检查匿名访问。
6. 在已获取远端分支和标签的仓库中运行 `node platforms/publish-pages.cjs vX.Y.Z` 检查站点树，加 `--push` 同步网站。脚本从标签提取网页及许可，按版本更新静态资源地址，保留 gh-pages 历史。核对 Pages 构建状态及线上 `version.json`，使用公开网址运行 `tests/platforms.cjs` 和 `tests/tablets.cjs`，确认导出和回读。
7. 每次正式发布后，在已授权更新的本机完成 Windows 安装版升级和数据验证。预览版单独维护。

## 正式发布后的本机升级

- 从 Windows 安装记录确认已安装版本及实际路径。核对正式版 MSI 的 SHA-256，保留原安装位置和快捷方式选择。若工作区仍有未保存的编辑，先保护这些修改，避免强制关闭。
- 安装版通过 `installed.flag` 使用 `%LOCALAPPDATA%\AtlasWorkshop\View`。预览版通常使用程序旁的 `.atlas-local`，两者共用 `%LOCALAPPDATA%\AtlasWorkshop\recent-files.json`。升级前在仓库外备份安装版用户目录并校验。保留两套作品库，未经确认不要相互覆盖或合并。
- 用发布的 MSI 在原目录升级，核对退出码、安装记录、程序版本与用户数据。启动安装版进入作品库，不自动打开工程。核对首选项、面板、工作区、最近文件和草稿，区分缩略图缓存与工程内容。发现差异时保留备份和当前数据，查明原因再处理。个人工程、备份和安装日志不得进入仓库或发行包。
