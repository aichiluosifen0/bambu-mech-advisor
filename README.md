# Bambu Mech Advisor · 拓竹机械零件打印工艺推荐系统

面向 Bambu Lab FDM/FFF 打印的机械零件工艺**辅助决策工具**。导入 STEP/STL，定义载荷与约束，获得打印方向、填充与壁层建议、简化强度校核和可追溯报告。

![程序界面](docs/images/overview.png)

> 本项目不是切片软件，也不是结构安全认证工具。L2 结果是简化理论估算，不能替代有限元分析、材料测试、工程师复核或实际零件验证。

## 主要功能

- **STEP 原生拓扑**：Face / Edge / Vertex 拾取，区分装配实例，支持悬停、多选和框选。
- **工艺门禁**：12 条三态规则，检查设备、材料、构建空间和数据完整度。
- **打印方向**：枚举 24 个正交姿态，结合悬垂、支撑、接触面积和强度约束排序。
- **L2 简化校核**：轴向拉压、弯曲、扭转、接触承压与方向相关许用值；强度是硬约束。
- **填充与壁层**：按结构判型和利用率给出建议，明确区分规则与理论估算。
- **报告与追溯**：Markdown 报告、工程 JSON、项目快照和模型哈希校验。
- **本地优先**：Three.js 与 OCCT-WASM 已随仓库提供；本地依赖齐全时可离线运行。

## 快速开始

需要 Python 3。无需安装 npm 依赖即可运行程序。

```bash
git clone https://github.com/aichiluosifen0/bambu-mech-advisor.git
cd bambu-mech-advisor
python -m http.server 8000 --bind 127.0.0.1
```

浏览器打开 <http://127.0.0.1:8000/>。

必须通过 HTTP 打开，不能直接双击 `index.html`，否则浏览器无法正常加载 WASM。请保持 `index.html`、`three.min.js`、`occt-js/` 和 `occt/` 的目录结构不变。

也可以下载 [ Releases ](https://github.com/aichiluosifen0/bambu-mech-advisor/releases) 中的 **offline ZIP**，解压后按同样方式启动。

## 数据与证据等级

| 等级 | 含义 |
|---|---|
| L1 | 规则推荐，材料数据不足时使用 |
| L2 | 简化理论估算，不构成实验或仿真验证 |
| L2* | 使用内存示例数据演示，禁止用于交付 |
| L3 / L4 | 仿真 / 实验验证，当前版本尚未实现 |

内置材料档案不包含编造的强度数据。缺少分方向拉伸或层间剪切数据时，系统会降级为 L1，不输出定量利用率。示例数据仅存在于当前页面内存，不写入材料档案。

## 测试

逻辑测试只需要 Node.js 20+：

```bash
npm test
```

真实 STEP 浏览器验收还需要 Chromium/Edge 和 `puppeteer-core`：

```bash
npm install
npx puppeteer browsers install chrome
npm run test:browser
```

可通过 `BROWSER_PATH` 指定现有浏览器，通过 `TEST_BASE_URL` 指定已启动的服务地址。详见[使用说明](docs/USAGE.md)。

## 项目结构

```text
index.html                    主程序（原生 HTML/CSS/JavaScript）
three.min.js                  Three.js r150
occt-js/                      原生拓扑 WASM 内核
occt/                         STEP 回退内核
tests/logic.test.js           真实代码提取式逻辑测试
tests/browser.test.js         Edge/Chromium 真实文件验收
tests/fixtures/               验收用 STEP 模型
scripts/package_release.py    离线发布包与 SHA-256 校验和
docs/                         使用说明与界面截图
licenses/                     第三方许可文本
```

## 已知限制

- 面、边和孔特征类型主要来自网格拟合，不等同于 OCCT 解析特征识别。
- 槽识别、有限元网格与求解尚未实现。
- 图案效率系数尚未用本项目试样标定，只能用于趋势比较。
- 边载荷和顶点载荷在 L2 中折算为等效合力，不是有限元节点载荷。
- 工程 JSON 不包含 CAD 本体，恢复前需重新导入相同模型。

完整边界见[使用说明](docs/USAGE.md)。

## 许可证

原创代码采用 [MIT](LICENSE)。第三方组件采用各自许可证，详见[第三方声明](THIRD_PARTY_NOTICES.md)。

欢迎通过 [Issues](https://github.com/aichiluosifen0/bambu-mech-advisor/issues) 反馈问题；贡献方式见 [CONTRIBUTING.md](CONTRIBUTING.md)。
