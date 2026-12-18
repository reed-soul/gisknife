# Third-Party Notices & Acknowledgements

GISKnife is licensed under the MIT License (see [LICENSE](./LICENSE)).

## Methodology & Multi-Skill Architecture Inspiration

The multi-skill GIS analyst taxonomy, ordered workflow guardrail framing, Sentinel-2 Processing Baseline 04.00 offset check concept, GSD feasibility gates for imagery object detection, and per-skill `evals.json` evaluation format were inspired by **TerraLabAI/geoai-skills** (MIT License):

> MIT License
>
> Copyright (c) 2026 TerraLab
>
> Permission is hereby granted, free of charge, to any person obtaining a copy
> of this software and associated documentation files (the "Software"), to deal
> in the Software without restriction, including without limitation the rights
> to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
> copies of the Software, and to permit persons to whom the Software is
> furnished to do so, subject to the following conditions:
>
> The above copyright notice and this permission notice shall be included in all
> copies or substantial portions of the Software.
>
> THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
> IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
> FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
> AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
> LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
> OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
> SOFTWARE.

## Verification-First QGIS & Sentinel-2 STAC Workflow Inspiration

The cross-platform headless `qgis_python.sh` launcher pattern, numbered PyQGIS step script template, factual `work_report_template.md` discipline, and zero-account Earth Search STAC `s2_search.py` / `s2_download.py` workflow were inspired by **abdelaalimouid/qgis-agent** (MIT License):

> MIT License — Copyright (c) 2026 Abdelaali Mouid (`https://github.com/abdelaalimouid/qgis-agent`).

All skills, CLI commands (`gisknife crs recommend`, `gisknife doctor` external probes, TS/Python dual engine), China GIS support (CGCS2000 `4547`/`4526`, GCJ-02/BD-09, GBK Shapefile handling, Tianditu compliance), helper scripts, and evaluation suites in this repository were authored and tailored specifically for GISKnife.
