# GISKnife

[中文官网](https://reed-soul.github.io/gisknife/zh.html) · [功能索引](#gis-工具箱) · [运行样例](#用三行样例试一下) · [English](./README.md)

GISKnife 是一把开源 GIS 瑞士军刀。你可以转坐标、换格式、修几何、做空间分析、取数和看地图。相同的命令可以在终端里跑、写进批处理脚本，也可以交给编程助手。命令把结果写到本地文件，并返回 JSON 摘要，方便检查结果或接着处理。

## GIS 工具箱

| 想做什么 | npm 0.1.0 的命令 |
|---|---|
| 查询坐标系，转换点坐标、CSV 或 GeoJSON | [`crs`](./references/crs.md) |
| 转换 GeoJSON、CSV、KML、GPX 等矢量格式 | [`convert`](./references/convert-qa.md) |
| 查看图层信息，检查和修复几何 | [`inspect`、`qa`](./references/convert-qa.md#commands) |
| 做缓冲区、测量、叠加分析，或用 DuckDB 空间 SQL 查图层 | [`analyze`、`sql`](./references/analyze-sql.md) |
| 获取行政边界、OpenStreetMap 或 Overture 数据（Beta） | [`fetch`](./references/fetch.md) |
| 导出 HTML 地图，或在浏览器里选一个范围 | [`preview`、`pick`](./references/hitl-ui.md) |
| 从 MCP 客户端调用 GIS 工具，或生成网页工作台的操作链接 | [`mcp`、`handoff`](./references/hitl-ui.md) |

GeoPackage、Shapefile、GeoParquet、GeoTIFF 元数据查看和空间 SQL 需要 `uv`。可编辑的 GeoLibre 地图、DEM 坡度／坡向／山体阴影和 SUMO 路网可[从源码构建试用](#试用-master-上的新功能)。

## 用三行样例试一下

需要 Node.js 22.12 或以上版本。在空目录里运行下面的命令。`npx` 首次会下载 [npm 的公开版本](https://www.npmjs.com/package/gisknife/v/0.1.0)。这个例子不需要 Python 或 API 密钥。

```bash
cat > survey.csv <<'CSV'
id,x,y
P1,500000,2500000
P2,501000,2501000
P3,,2502000
CSV
npx --yes gisknife@0.1.0 crs convert --csv survey.csv --from EPSG:4547 --to WGS84 -o survey-wgs84.csv
npx --yes gisknife@0.1.0 convert survey-wgs84.csv -o survey.geojson
npx --yes gisknife@0.1.0 preview survey.geojson -o survey.html
```

坐标转换会报告 `transformedCount: 2` 和 `skippedCount: 1`。缺坐标的那行保留在 CSV 里，新坐标为空。`survey.geojson` 包含两个点，P1 的坐标为 `[114, 22.5978229]`。打开 `survey.html` 可以查看图层，文件内嵌了要素，显示时会联网加载 MapLibre 和底图。

换成自己的 CSV 时，把 `--from` 设为数据来源记录的坐标系。如果坐标列叫 `easting` 和 `northing`，可以加上 `--x-col easting --y-col northing` 指定列名。其他输入格式见[坐标转换说明](./references/crs.md)。

### 检查样例点，生成缓冲区并导出 KML

在刚才的目录继续运行，输入是上一步生成的 `survey.geojson`。

```bash
npx --yes gisknife@0.1.0 qa survey.geojson
npx --yes gisknife@0.1.0 analyze buffer survey.geojson --distance 500 -o buffers.geojson
npx --yes gisknife@0.1.0 convert buffers.geojson -o buffers.kml
```

几何检查会报告两个有效点。分析命令在每个点周围生成一个 500 米缓冲区，再把两个面导出到 `buffers.kml`。

## 安装到本机

```bash
npm install -g gisknife@0.1.0
```

运行 `gisknife --help` 查看命令。坐标转换、CSV 和 GeoJSON 互转、几何检查和生成 HTML 预览由 Node 完成。GeoPackage、Shapefile 和空间 SQL 需要 [`uv`](https://docs.astral.sh/uv/) 启动 Python 引擎，首次调用可能需要下载依赖。可以用 `gisknife doctor` 检查引擎是否就绪。

如果你用 Codex，也可以安装 Skill。它帮助 Codex 选命令、回报输出文件和警告。处理文件需要先安装上面的 CLI。

```bash
npx skills add reed-soul/gisknife --agent codex --skill gisknife --global --copy
```

## 试用 master 上的新功能

npm 公开版为 `0.1.0`。路网、可编辑的 GeoLibre 地图和 DEM 地形工具可从 `master` 源码构建后试用。参见 [0.2.0 候选发布说明](docs/release/0.2.0.md)和 [GeoLibre 用法](references/geolibre.md)。联网取数处于 Beta，覆盖与可用性取决于数据源。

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

# 需要 master 源码构建：导出供 SUMO 使用的路网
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

## 开源协议

[MIT](./LICENSE) © 2026 reed-soul
