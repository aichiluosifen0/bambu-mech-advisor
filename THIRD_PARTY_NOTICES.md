# 第三方软件与许可

本项目原创代码采用 MIT 许可证。随项目分发的第三方组件保留各自许可证；MIT 许可证不覆盖这些组件。

| 组件 | 版本 | 许可证 | 上游来源 |
|---|---|---|---|
| Three.js | r150 | MIT | https://github.com/mrdoob/three.js/tree/r150 |
| @tx-code/occt-js | 0.1.7 | LGPL-2.1 | https://github.com/tx-code/occt-js/tree/bdb80fca8ece2e32dc9444fdd41607decb393d92 |
| occt-import-js | 0.0.23 | LGPL-2.1 | https://github.com/kovacsv/occt-import-js/tree/0.0.23 |
| Open CASCADE Technology（随上述 WASM 内核分发） | 7.9.3 | LGPL-2.1 with additional exception | https://github.com/Open-Cascade-SAS/OCCT/tree/V7_9_3 |

## 许可文本

- Three.js：`three.min.js` 文件头保留 SPDX 与版权声明，完整 MIT 文本见 `licenses/three.js-MIT.txt`。
- @tx-code/occt-js：见 `licenses/occt-js-NOTICE.txt` 与 `licenses/LGPL-2.1.txt`。
- occt-import-js：见 `licenses/occt-import-js-LGPL-2.1.md`。
- OCCT 例外条款：见 https://dev.opencascade.org/resources/licenses 。

## 对应源码与再分发

本项目分发的是上述发布包中未修改的浏览器运行文件。对应源码、构建说明和版本标签可在上游链接获取：

- `@tx-code/occt-js@0.1.7`：https://github.com/tx-code/occt-js/tree/bdb80fca8ece2e32dc9444fdd41607decb393d92
- `occt-import-js@0.0.23`：https://github.com/kovacsv/occt-import-js/tree/0.0.23
- `OCCT V7_9_3`：https://github.com/Open-Cascade-SAS/OCCT/tree/V7_9_3

再分发本项目或其离线发布包时，请保留本文件、`licenses/` 目录以及各组件文件内的原始声明，并遵守相应 LGPL 义务。
