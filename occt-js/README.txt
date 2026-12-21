OCCT-WASM 原生拓扑内核依赖说明
================================

本目录用于放置 @tx-code/occt-js@0.1.7 的运行文件，供 STEP 原生拓扑（Face / Edge / Vertex）导入使用。

当前文件（已就位，2026-11-14 从 jsDelivr 下载）：
  occt-js.js    — Emscripten UMD 工厂脚本（浏览器经典脚本加载后暴露全局 OcctJS）
  occt-js.wasm  — OCCT WebAssembly 内核（约 10 MB）

加载方式：
  主程序 TopoKernel.load() 优先通过 <script> 标签加载本目录 occt-js.js（UMD），
  从 window.OcctJS 取得工厂函数，并用 locateFile 将 wasm 定位到本目录。
  注意：该发布包是 UMD 格式，没有 ESM export，不能用 import() 直接加载本地文件；
  import() 仅用于 esm.sh 的 ESM 包装回退。

离线运行：
  本目录文件存在时，STEP 原生拓扑导入无需联网。
  three.min.js（项目根目录）与 occt/（occt-import-js 回退）也已本地化。

许可证：
  @tx-code/occt-js 发布页标注 LGPL-2.1。二次分发时需遵守其许可证并保留许可声明。
  包来源：https://www.npmjs.com/package/@tx-code/occt-js/v/0.1.7

替换 / 升级：
  用同版本或兼容版本的 dist/occt-js.js、dist/occt-js.wasm 覆盖本目录文件即可。
  若新版本提供 ESM 导出或精确 B-rep 查询接口（OpenExactStepModel / GetExactGeometryType 等），
  主程序会在运行时自动检测并启用，UI 的分类来源标注会相应变化。
