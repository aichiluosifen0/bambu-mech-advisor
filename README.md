**中文** | [English](README_EN.md)

# FDM Mech Advisor · 跨品牌机械零件打印工艺推荐系统

[![Release](https://img.shields.io/github/v/release/aichiluosifen0/bambu-mech-advisor?style=flat-square)](https://github.com/aichiluosifen0/bambu-mech-advisor/releases/latest)
[![License: MIT](https://img.shields.io/badge/License-MIT-blue.svg?style=flat-square)](LICENSE)
[![CI](https://img.shields.io/github/actions/workflow/status/aichiluosifen0/bambu-mech-advisor/ci.yml?branch=main&style=flat-square)](https://github.com/aichiluosifen0/bambu-mech-advisor/actions)
[![Online Demo](https://img.shields.io/badge/Demo-online-brightgreen.svg?style=flat-square)](https://aichiluosifen0.github.io/bambu-mech-advisor/)

**跨品牌 FDM/FFF 机械零件打印工艺辅助决策工具。** 导入 STEP/STL，定义载荷与约束，获得打印方向、填充与壁层建议、简化强度校核和可追溯报告。

[在线演示](https://aichiluosifen0.github.io/bambu-mech-advisor/) · [下载离线包](https://github.com/aichiluosifen0/bambu-mech-advisor/releases/latest) · [使用说明](docs/USAGE.md) · [更新记录](CHANGELOG.md) · [问题反馈](https://github.com/aichiluosifen0/bambu-mech-advisor/issues)

![程序界面](docs/images/overview.png)

> **工程边界：** 本项目不是切片软件，也不是结构安全认证工具。L2 结果是简化理论估算，不能替代有限元分析、材料测试、工程师复核或实际零件验证。

## 目录

- [项目定位](#项目定位)
- [打印机与耗材可自行录入](#打印机与耗材可自行录入)
- [主要功能](#主要功能)
- [快速开始](#快速开始)
- [数据与证据等级](#数据与证据等级)
- [测试](#测试)
- [项目结构](#项目结构)
- [当前不足](#当前不足)
- [参与贡献](#参与贡献)
- [许可证](#许可证)

## 项目定位

面向跨品牌 FDM/FFF 设备，把 CAD 几何、工况、设备档案和材料数据转化为可解释的打印工艺建议。项目内置 Bambu Lab 预设，但**不局限于 Bambu Lab**；其他品牌的打印机、耗材和切片软件均可通过档案录入。

核心链路：

```text
配置档案 → 导入 STEP/STL → 定义载荷与约束 → 兼容性与数据校验
→ 打印方向 → 简化强度校核 → 填充与壁层 → 报告与实验反馈
```

## 打印机与耗材可自行录入

本项目不把设备和材料信息写死为唯一答案：

- **打印机档案**：可新增任意品牌的 FDM/FFF 打印机，录入品牌型号、构建空间、喷嘴、温度上限、固件版本、兼容材料及资料来源。内置 Bambu Lab 档案只是可编辑预设，不代表已实际验证你的设备。
- **材料档案**：以“厂家 + 牌号”为核心标识，可录入拉伸、压缩、层间剪切、热学与工艺参数，并注明测试标准、打印方向、样本数、来源和可信度。
- **组合工艺配置**：在基础档案之上组合喷嘴与工艺参数，不覆盖原始设备或材料档案。
- **项目快照**：保存项目实际使用的配置版本和关键参数副本，基础档案后续更新不会静默改写历史项目。

材料数据完整度分为 D0–D3。缺少关键方向性能时会自动降级为 L1，不输出定量强度利用率；示例数据仅用于内存演示，不能替代真实录入。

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

也可以下载 [Releases](https://github.com/aichiluosifen0/bambu-mech-advisor/releases/latest) 中的 **offline ZIP**，解压后按同样方式启动。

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

## 当前不足

- **实验数据不足**：尚未完成实验室 D2 材料数据回填，内置材料不能直接作为真实强度依据。
- **图案效率未标定**：填充效率系数来自常用经验值，尚未用本项目弯曲或拉伸试样标定，只能比较趋势。
- **几何识别为近似拟合**：面、边和孔特征类型主要来自网格拟合，不等同于 OCCT 解析特征识别；复杂装配、大文件和退化几何仍需人工复核。
- **槽识别尚未实现**：当前孔识别支持通孔、盲孔、阶梯孔、外圆柱和孔候选，但不能完整识别槽特征。
- **L2 模型较简化**：忽略变截面细节、应力集中、蠕变、残余应力和接触非线性；边载荷与顶点载荷折算为等效合力，不是有限元节点载荷。
- **尚未完成 L3/L4 验证**：没有有限元网格与求解，也没有完成实际打印和力学测试，不能把当前结果称为仿真或实验结论。
- **单机单用户形态**：配置与项目主要保存在浏览器 localStorage，尚未提供多人协作、云端同步、权限管理或自动切片软件集成。
- **工程文件不含 CAD 本体**：恢复前需重新导入相同模型；模型哈希不匹配时不会绑定旧载荷。

## 参与贡献

欢迎通过 [Issues](https://github.com/aichiluosifen0/bambu-mech-advisor/issues) 反馈问题。提交改动前请运行测试，并阅读[贡献指南](CONTRIBUTING.md)。

[![Issues](https://img.shields.io/github/issues/aichiluosifen0/bambu-mech-advisor.svg?style=flat-square)](https://github.com/aichiluosifen0/bambu-mech-advisor/issues)
[![Last Commit](https://img.shields.io/github/last-commit/aichiluosifen0/bambu-mech-advisor.svg?style=flat-square)](https://github.com/aichiluosifen0/bambu-mech-advisor/commits/main)

## 许可证

原创代码采用 [MIT](LICENSE)。第三方组件采用各自许可证，详见[第三方声明](THIRD_PARTY_NOTICES.md)。
