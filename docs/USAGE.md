# 使用说明

## 环境

- Python 3：启动本地 HTTP 服务。
- Node.js 20+：运行逻辑测试。
- 浏览器：最新版 Chrome、Edge 或 Firefox。
- 浏览器验收：`puppeteer-core` 与 Chromium/Edge。

## 启动

在项目根目录执行：

```bash
python -m http.server 8000 --bind 127.0.0.1
```

打开 <http://127.0.0.1:8000/>。STEP 的 WASM 内核必须通过 HTTP 加载，直接打开 HTML 文件无法完整工作。

本地依赖完整时，模型导入和拓扑处理不需要联网。程序保留 CDN 回退；离线环境请勿移动或删除本地依赖目录。

## 基本流程

1. 在配置管理中核对打印机、材料、喷嘴和组合工艺配置。
2. 导入 STEP 或 STL。测试模型位于 `tests/fixtures/`。
3. 在“几何与载荷”中选择 Face、Edge 或 Vertex，定义载荷与约束。
4. 查看兼容性门禁。BLOCK 项必须先处理，不能用成本或打印时间抵消。
5. 生成打印方向。被排除的姿态会给出具体原因。
6. 查看强度校核。数据不足时系统会降级为 L1，不给出定量 η。
7. 按建议调整填充和壁层，导出报告或工程 JSON。
8. 工程 JSON 恢复前必须重新导入同一模型；模型哈希不匹配时不会绑定旧载荷。

## 示例数据

“示例数据试算”仅在页面内存中生效，证据等级标为 L2*，报告会保留不可交付警示。刷新页面后不会写入材料档案。不得将示例数据结果用于选材、生产或安全判定。

## 自动化测试

### 逻辑回归

```bash
npm test
```

测试直接从 `index.html` 提取真实代码，覆盖拓扑指纹、边分类、装配实例、载荷推荐、孔识别、L2 静力学、方向许用值、压缩工况、L1 降级、构建空间、填充反推和报告声明。

### 浏览器验收

先启动本地服务，再在另一个终端运行：

```bash
npm install
npx puppeteer browsers install chrome
npm run test:browser
```

默认使用 `puppeteer-core` 下载的 Chrome。使用现有 Edge 时：

```bash
BROWSER_PATH="/path/to/msedge" npm run test:browser
```

Windows PowerShell：

```powershell
$env:BROWSER_PATH = "C:\Program Files (x86)\Microsoft\Edge\Application\msedge.exe"
npm run test:browser
```

可选环境变量：

| 变量 | 作用 |
|---|---|
| `BROWSER_PATH` | 浏览器可执行文件 |
| `TEST_BASE_URL` | 本地服务地址，默认 `http://127.0.0.1:8000/` |
| `TEST_OUTPUT_DIR` | 截图和 JSON 输出目录 |
| `PUPPETEER_CORE_PATH` | 自定义 `puppeteer-core` 模块路径 |

脚本会真实上传两个 STEP 和一个临时 STL，检查 8 个视图，并保存截图及 `browser-report.json`。临时 STL 在验收结束后删除。

## 发布离线包

```bash
npm run package:release
```

发布包输出到 `dist/`，包含运行程序、本地依赖、使用说明和许可文件，并生成 `SHA256SUMS.txt`。

## 工程边界

- 当前面/边/孔类型识别以网格拟合为主，界面会标注“拟合”。
- 孔识别支持通孔、盲孔、阶梯孔、外圆柱和孔候选；槽识别尚未实现。
- 矩形框选基于投影位置，不是严格的遮挡穿透选择。
- L2 模型忽略变截面细节、应力集中、蠕变、残余应力和接触非线性。
- L3 有限元与 L4 实验验证尚未实现。
