# GISKnife

<p align="center">
  <a href="https://reed-soul.github.io/gisknife/zh.html">
    <img src="./site/assets/social.png" alt="GISKnife — 本地双引擎 GIS CLI 与 6 大 GeoAI Skill 套件" width="100%" />
  </a>
</p>

<p align="center">
  <a href="https://www.npmjs.com/package/gisknife"><img src="https://img.shields.io/npm/v/gisknife?color=0ea5e9&label=npm" alt="npm version" /></a>
  <a href="./LICENSE"><img src="https://img.shields.io/badge/license-MIT-10b981" alt="MIT License" /></a>
  <a href="https://reed-soul.github.io/gisknife/zh.html"><img src="https://img.shields.io/badge/%E5%9C%A8%E7%BA%BF%E4%BD%93%E9%AA%8C-CRS%20%E8%AF%95%E7%AE%97%20%26%20GeoAI-6366f1" alt="在线体验" /></a>
  <a href="./EVALS.md"><img src="https://img.shields.io/badge/skills-6%20Skill%20%C2%B7%2030%20Evals-f59e0b" alt="6 Skill · 30 Evals" /></a>
</p>

[中文交互官网](https://reed-soul.github.io/gisknife/zh.html) · [发给 AI 一键安装](#直接发给-ai-一键安装) · [Agent Skills 套件](#agent-skills-套件) · [功能索引](#gis-工具箱) · [运行样例](#用三行样例试一下) · [English](./README.md)

GISKnife 是一把开源、**100% 本地运行的 AI-Native GIS 引擎**：既有确定性的**双引擎 CLI（Node/TS + Python/`uv` + DuckDB + WASM）**，又配备覆盖全链路的 **6 大 GIS & GeoAI 专家 Skill 套件**——支持 6,985+ 全球 EPSG 投影（UTM、NAD83、ETRS89、BNG 及中国 CGCS2000 `4547`/`4526`、`GCJ-02`、`BD-09`）、QGIS 3/4 (Qt6) 无头批处理、有序空间分析与 PostGIS/DuckDB SQL、免账号 Sentinel-2 STAC 遥感、GeoAI 航拍目标检测质检、DEM 地形、SUMO 路网与制图出图。

**零云端上传 · 零配额限制 · 无需先装 QGIS 也能跑核心功能。** 所有命令将结果写回本地磁盘并仅返回紧凑 JSON 摘要，绝不撑爆 Agent 上下文窗口。

## 直接发给 AI 一键安装

不熟悉命令行或 Node.js？直接把下面这段话复制给 **Claude Code、Antigravity（反重力）、Codex、Grok Build 或 Gemini CLI**：

```text
帮我在本机安装 GISKnife（Node.js / npm CLI + Agent Skills，非 Python pip）：
1. 确保本机已安装 Node.js 24 LTS（最低 22.12+）；
2. 运行 npx skills add reed-soul/gisknife 安装 6 个 GIS & GeoAI Skill；
3. 运行 npm install -g gisknife 安装全局 CLI；
4. 运行 gisknife doctor 检查本地 GIS 环境，并用大白话告诉我哪些能力已就绪。
```

## Agent Skills 套件

也可以手动安装全套 6 个 GIS & GeoAI Skill（支持 **Claude Code、Antigravity、Codex、Grok Build、Gemini CLI、GitHub Copilot** 等主流智能体）：

```bash
npx skills add reed-soul/gisknife
# 或按需安装单个 Skill：
npx skills add reed-soul/gisknife --skill gisknife
npx skills add reed-soul/gisknife --skill gisknife-qgis
```

Claude Code 插件安装：

```text
/plugin marketplace add reed-soul/gisknife
/plugin install gisknife@gisknife
```

| Skill | 适用场景 |
|---|---|
| [`gisknife`](./skills/gisknife/SKILL.md) | **核心执行引擎**：坐标系查询/投影推荐/批量转换（WGS84、UTM、CGCS2000 4547/4526、GCJ-02、BD-09）、格式互转与拓扑 QA、DuckDB 空间 SQL、HTML 预览、GeoLibre 地图、DEM 地形、SUMO 路网 |
| [`gisknife-qgis`](./skills/gisknife-qgis/SKILL.md) | **QGIS 3 & 4 (Qt6)**：`qgis_process` 与 `qgis_python.sh` 无头跑批、PyQGIS 3/4 模板、可复现事实报告（`work_report`）、Qt6/GBK 乱码/CGCS2000/天地图偏移排错，与 `gisknife` 无缝衔接 |
| [`gisknife-analysis`](./skills/gisknife-analysis/SKILL.md) | **空间分析 & 空间 SQL**：有序连接/缓冲/叠加、多准则选址适宜性、DEM 地形与水文流域、洪水易发性、热点聚类、DuckDB Spatial & PostGIS 索引/查询护栏 |
| [`gisknife-rs`](./skills/gisknife-rs/SKILL.md) | **遥感与卫星影像**：附免账号 Sentinel-2 STAC 检索与波段裁剪下载脚本（`s2_search.py`/`s2_download.py`/`s2_offset_check.py`）、Landsat、SAR、GEE、NDVI/NDWI/NBR/EVI、云掩膜与变化检测 |
| [`gisknife-detect`](./skills/gisknife-detect/SKILL.md) | **GeoAI 目标检测与图斑提取**：建筑、单木树冠、光伏板、农业大棚、车辆、船舶——GSD 分辨率门槛拦截、16-bit 拉伸、重叠切片、附接缝去重与 IoU 精度打分脚本 |
| [`gisknife-carto`](./skills/gisknife-carto/SKILL.md) | **制图排版与视觉 QA**：分级设色归一化与色盲友好色带、QGIS 300 DPI 打印布局、MapLibre/Leaflet、可编辑 GeoLibre 地图、`gisknife preview` 与 `gis.taoliapp.com` 协同 |

每个 Skill 均配备 5 个针对高频 GIS 陷阱的评测用例（共 30 个），详见 [EVALS.md](./EVALS.md)。

## GIS 工具箱

| 想做什么 | CLI 命令 |
|---|---|
| 查询坐标系，转换点坐标、CSV 或 GeoJSON | [`crs`](./references/crs.md) |
| 转换 GeoJSON、CSV、KML、GPX 等矢量格式 | [`convert`](./references/convert-qa.md) |
| 查看图层信息，检查和修复几何 | [`inspect`、`qa`](./references/convert-qa.md#commands) |
| 做缓冲区、测量、叠加分析，或用 DuckDB 空间 SQL 查图层 | [`analyze`、`sql`](./references/analyze-sql.md) |
| 获取行政边界、OpenStreetMap 或 Overture 数据（Beta） | [`fetch`](./references/fetch.md) |
| 导出 HTML 地图，或在浏览器里选一个范围 | [`preview`、`pick`](./references/hitl-ui.md) |
| 从 MCP 客户端调用 GIS 工具，或生成网页工作台的操作链接 | [`mcp`、`handoff`](./references/hitl-ui.md) |

GeoPackage、Shapefile、GeoParquet、GeoTIFF 查看、空间 SQL 和 DEM `terrain` 通过 [`uv`](https://docs.astral.sh/uv/) 自动拉起 Python 引擎。可编辑 GeoLibre `map`、DEM `terrain` 和 SUMO `roadnet` 已包含在 `gisknife@0.2.1` 中。

## 用三行样例试一下

需要 **Node.js 24 LTS**（最低兼容 22.12+）。在空目录里运行下面的命令，`npx` 首次会下载 [npm 公开包](https://www.npmjs.com/package/gisknife)，不需要 Python 或 API 密钥。

```bash
cat > survey.csv <<'CSV'
id,x,y
P1,500000,2500000
P2,501000,2501000
P3,,2502000
CSV
npx --yes gisknife crs convert --csv survey.csv --from EPSG:4547 --to WGS84 -o survey-wgs84.csv
npx --yes gisknife convert survey-wgs84.csv -o survey.geojson
npx --yes gisknife preview survey.geojson -o survey.html
```

坐标转换会报告 `transformedCount: 2` 和 `skippedCount: 1`。缺坐标的那行保留在 CSV 里，新坐标为空。`survey.geojson` 包含两个点，P1 的坐标为 `[114, 22.5978229]`。打开 `survey.html` 可以查看图层，文件内嵌了要素，显示时会联网加载 MapLibre 和底图。

换成自己的 CSV 时，把 `--from` 设为数据来源记录的坐标系。如果坐标列叫 `easting` 和 `northing`，可以加上 `--x-col easting --y-col northing` 指定列名。其他输入格式见[坐标转换说明](./references/crs.md)。

### 检查样例点，生成缓冲区并导出 KML

在刚才的目录继续运行，输入是上一步生成的 `survey.geojson`。

```bash
npx --yes gisknife qa survey.geojson
npx --yes gisknife analyze buffer survey.geojson --distance 500 -o buffers.geojson
npx --yes gisknife convert buffers.geojson -o buffers.kml
```

几何检查会报告两个有效点。分析命令在每个点周围生成一个 500 米缓冲区，再把两个面导出到 `buffers.kml`。

## 安装到本机

```bash
npm install -g gisknife
```

运行 `gisknife --help` 查看命令。坐标转换、CSV 和 GeoJSON 互转、几何检查和生成 HTML 预览由 Node 完成。GeoPackage、Shapefile 和空间 SQL 需要 [`uv`](https://docs.astral.sh/uv/) 启动 Python 引擎，首次调用可能需要下载依赖。可以用 `gisknife doctor` 检查引擎是否就绪。

如果你用 Codex，也可以安装 Skill。它帮助 Codex 选命令、回报输出文件和警告。处理文件需要先安装上面的 CLI。

```bash
npx skills add reed-soul/gisknife --agent codex --skill gisknife --global --copy
```

## 试用 master 上的新功能

`0.2.1` 包含 `crs recommend` 投影推荐、`doctor` 外部工具探测（`qgis_process`/`gdalinfo`/`ogr2ogr`）、`roadnet` 路网、可编辑 GeoLibre `map` 和 DEM `terrain`。参见 [0.2.1 发布说明](docs/release/0.2.1.md)和 [GeoLibre 用法](references/geolibre.md)。联网取数处于 Beta，覆盖与可用性取决于数据源。

在源码目录使用 Node.js 22.12 或以上版本（推荐 Node 24）和 `pnpm` 构建。涉及 Python 的功能还需要 `uv`。

```bash
pnpm install --frozen-lockfile
pnpm build
node packages/cli/dist/index.js doctor
```

---

## 使用示例

示例使用已安装的 `gisknife` 命令。用源码构建的读者可在仓库根目录运行，将 `gisknife` 换成 `node packages/cli/dist/index.js`。

### 处理本地文件

图层示例使用你已有的 `parcels.geojson`：坐标系为 WGS84，几何为面，属性中有 `name` 字段。

```bash
# EPSG:4547 单点或 CSV 批量转 WGS84
gisknife crs convert "500000,2500000" --from EPSG:4547 --to WGS84
gisknife crs convert --csv survey_4547.csv -o survey_wgs84.csv --from EPSG:4547 --to WGS84

# 转换本地图层，检查几何并生成预览
gisknife convert ./parcels.geojson -o ./parcels.gpkg
gisknife qa ./parcels.geojson --fix -o ./parcels_clean.geojson
gisknife sql "SELECT name, ST_Area_Spheroid(geom) AS area_m2, geom FROM ST_Read('./parcels_clean.geojson')" -o ./areas.geojson
gisknife preview ./parcels_clean.geojson -o ./parcels_preview.html --open
```

### 联网取数（Beta）

以下示例需要联网。公共服务可能超时，返回的数据也可能不完整，尤其是街道边界。如何指定数据源、核对结果，见[取数说明](references/fetch.md)。

```bash
# 确认地点、获取美国行政边界并转为 GeoPackage
gisknife fetch boundary "Washington"                      # 自动返回州 vs 特区候选供确认
gisknife fetch boundary "Washington, D.C." -o ./dc.geojson
gisknife convert ./dc.geojson -o ./dc.gpkg

# 获取中国城市与深圳南山街道级边界
gisknife fetch boundary "佛山" --subdivisions --to-wgs84 -o ./foshan.geojson
gisknife fetch boundary "深圳南山区" --level street -o ./nanshan_streets.geojson

# 获取帕洛阿尔托的 OSM 路网与建筑，或硅谷的 Overture 路网
gisknife fetch osm --bbox "-122.18,37.41,-122.14,37.44" --layers roads,buildings -o ./palo_alto.geojson
gisknife fetch osm --place "Silicon Valley" --layers roads --source overture -o ./sv_roads.parquet

# 导出供 SUMO 使用的 OSM 交通路网
gisknife roadnet fetch --bbox "-122.18,37.41,-122.14,37.44" -o ./palo.roadnet.json --plain-dir ./palo_sumo
gisknife roadnet validate ./palo.roadnet.json
```

---

## 架构文档与分包结构

- [`docs/architecture/ARCHITECTURE.zh-CN.md`](./docs/architecture/ARCHITECTURE.zh-CN.md)（[English](./docs/architecture/ARCHITECTURE.md)）—— 总体架构与双引擎设计
- [`docs/architecture/PROTOCOLS.md`](./docs/architecture/PROTOCOLS.md) —— Skill / CLI / Ephemeral Picker / MCP Apps / A2UI 1.0 + AG-UI + `@ui-sdk/core` / WebMCP 分层规范
- [`docs/architecture/DATA_SOURCES_AND_COMPLIANCE.md`](./docs/architecture/DATA_SOURCES_AND_COMPLIANCE.md) —— 多源路由规则、远程静态索引规范与测绘合规说明
- [`docs/architecture/ROADMAP.md`](./docs/architecture/ROADMAP.md) —— 演进路线及与 `gis.taoliapp.com` 协同策略
- [`@gisknife/roadnet`](./packages/roadnet) —— 可仿真交通路网域引擎（自托管 `roadnet-core` WASM、`highway=traffic_signals` 与 `type=restriction` 解析、SUMO plain XML / GeoJSON 无头流水线与浏览器加载入口）

---

## 合规声明

本开源仓库**不内置**任何未经审图的中国国界或行政区划矢量数据。所有边界拉取工具均作为多源连接器运行，并在输出结果中强制标注数据来源、坐标系（如 `GCJ02` vs `WGS84`）及合规提示。用于公开出版、对外展示的中国地图，请务必使用自然资源部标准地图服务或官方天地图服务。

## 开源协议与致谢

[MIT](./LICENSE) © 2026 reed-soul。第三方致谢与许可声明见 [THIRD_PARTY_NOTICES.md](./THIRD_PARTY_NOTICES.md)。
