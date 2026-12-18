# V8.1 字形来源与再生成

本目录仅说明独立字形集 **Qishan Sign Forms**。楼名、门牌、日晷与东门字模由本项目的脚本从以下字体提取轮廓，经栅格化、简化、三角剖分、排版或刻槽处理生成。东门四字采用普通排版。

- 楷书来自 LXGW WenKai Regular 1.530。Copyright 2021–2026 LXGW，Copyright 2020 The Klee Project Authors。见 [原始版权、保留名称和 SIL OFL 1.1 全文](lxgw-OFL.txt)。
- 黑体来自 Noto Sans SC Medium 2.004。© 2014-2021 Adobe (http://www.adobe.com/). 见 [SIL OFL 1.1 全文](notofonts-OFL.txt)。

字形集保留 SIL OFL 1.1 和上游版权声明。再分发时请一并保留声明、许可与原始来源，遵守保留名称要求，不得单独出售该字形集。仓库没有附带原字体文件。

## 涉及的文件

- `data/letters.json.gz`，12 个楼名字形。
- `data/dial.gz`，20 个日晷字符和刻槽。
- `data/fascia.gz`，两种字体各 226 个字符。
- `data/gate.json.gz`，8 个校训字和 1 组校名排版。
- `data/baseline.gz`、`data/campus.json.gz`、`data/quads.gz` 仅涉及 `inscription` 字段。

**许可边界**　上述处理仅针对独立字模和下一次建模的输入。原始 Blender 场景、已导出网格、网站静态资源、渲染图、全景和视频仍保留既有画面。其中的历史题字、校名标识及其他作品需独立核实。此处许可不涵盖上述内容、地图数据和程序代码。重新建模后，题字轮廓和原版可能不同。

## 在本机复算

已生成的独立字模可直接使用。需要复算时，参照 [固定版本、下载地址与 SHA-256](sources.json) 在本地准备两个原字体文件，分别将环境变量 `FZU_FONT_KAI`、`FZU_FONT_HEI` 指向文件。脚本先核对字体和许可原文的 SHA-256，不访问网络。

在仓库根目录运行 `python -B tools/font_check81.py`，脚本在临时目录重算 7 份数据，比较解压后的字节，不改工程。测试环境为 Python 3.12、Pillow 13.0.0、OpenCV 4.13.0、Shapely 2.1.2、NumPy 2.4.3。几何库或字体栅格器版本改变可能导致结果差异。

如需覆盖独立字形数据，先保留工作副本，再运行 `python -B tools/font_check81.py --rebuild`。此操作不重渲、不更新网页包、不回存 Blender 场景。
