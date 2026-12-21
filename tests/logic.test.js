/* STEP 原生拓扑与工艺推荐逻辑测试：npm test */
'use strict';
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const html = fs.readFileSync(path.join(__dirname, '..', 'index.html'), 'utf8');
function grab(re, name) {
  const m = html.match(re);
  if (!m) throw new Error('无法从 HTML 提取代码段：' + name);
  return m[0];
}
function grabOne(re, name) {
  const matches = [...html.matchAll(new RegExp(re.source, re.flags.includes('g') ? re.flags : re.flags + 'g'))];
  if (matches.length !== 1) throw new Error('代码段数量应为 1，实际为 ' + matches.length + '：' + name);
  return matches[0][0];
}

const sources = [
  grab(/const TopoRules=\{[\s\S]*?\n\};/, 'TopoRules'),
  grab(/const TopoKernel=\{[\s\S]*?\n\};/, 'TopoKernel'),
  grab(/const FeatureDetect=\{[\s\S]*?\n\};/, 'FeatureDetect'),
  'const Geom={' + grab(/faceFingerprint\(geo, first, last\)\{[\s\S]*?\n  \},/, 'Geom.faceFingerprint') + '};'
].join('\n');

const sandbox = { console };
vm.createContext(sandbox);
const { TopoRules, TopoKernel, Geom, FeatureDetect } = vm.runInContext(sources + '\n;({ TopoRules, TopoKernel, Geom, FeatureDetect });', sandbox);

let pass = 0, fail = 0;
const failures = [];
function T(name, cond) {
  if (cond) { pass++; console.log('  [PASS] ' + name); }
  else { fail++; failures.push(name); console.log('  [FAIL] ' + name); }
}
const near = (a, b, eps) => Math.abs(a - b) < (eps === undefined ? 1e-6 : eps);

function makeBoxInfo(dx, dy, dz) {
  const v = [[0,0,0],[dx,0,0],[dx,dy,0],[0,dy,0],[0,0,dz],[dx,0,dz],[dx,dy,dz],[0,dy,dz]];
  const tris = [
    [0,2,1],[0,3,2],[4,5,6],[4,6,7],
    [0,1,5],[0,5,4],[1,2,6],[1,6,5],
    [2,3,7],[2,7,6],[3,0,4],[3,4,7]
  ];
  const verts = [], nrm = [], cen = [], ar = [];
  let area = 0;
  for (const ids of tris) {
    const p = ids.map(i => v[i]);
    const u = p[1].map((x,i) => x-p[0][i]), w = p[2].map((x,i) => x-p[0][i]);
    const n = [u[1]*w[2]-u[2]*w[1], u[2]*w[0]-u[0]*w[2], u[0]*w[1]-u[1]*w[0]];
    const nl = Math.hypot(...n) || 1, a = nl/2;
    p.forEach(q => verts.push(...q));
    nrm.push(n[0]/nl, n[1]/nl, n[2]/nl);
    cen.push((p[0][0]+p[1][0]+p[2][0])/3, (p[0][1]+p[1][1]+p[2][1])/3, (p[0][2]+p[1][2]+p[2][2])/3);
    ar.push(a); area += a;
  }
  return { verts, nrm, cen, ar, nTri: tris.length, area };
}
function makeModel(dx = 20, dy = 20, dz = 100) {
  return { bbox: { x: dx, y: dy, z: dz }, volume: dx*dy*dz, info: makeBoxInfo(dx, dy, dz) };
}

function createL2Sandbox() {
  const material = { id: 'MAT-TEST', name: '测试材料', mech: {}, thermal: {}, provenance: { sourceType: 'measured' } };
  const machine = { id: 'M-TEST', brand: 'Test', model: 'Machine', version: 'v1', buildVolume: { x: 256, y: 256, z: 256 } };
  const nozzle = { diameter: 0.4 };
  const profile = { id: 'PRF-TEST', name: '测试配置', version: 'v1', materialId: 'MAT-TEST', nozzleId: 'NZ-TEST', process: { layerHeight: 0.2 }, slicer: { name: 'Test Slicer' } };
  const sandbox = {
    console,
    App: { ui: { demoMat: false, model: makeModel(), loads: [], supports: [], checkCfg: { walls: 4, infill: 30, pattern: 'gyroid' }, orients: [], orientPicked: null, fill: null, caseInfo: { sf: 2, type: 'static' } } },
    __material: material,
    __machine: machine,
    __nozzle: nozzle,
    __profile: profile,
    __tier: 'D2',
    __downloads: [],
    curProfile: () => profile,
    getMaterial: () => material,
    getNozzle: () => nozzle,
    getMachine: () => machine,
    evalMaterial: () => ({ tier: sandbox.__tier, pct: sandbox.__tier === 'D0' ? 9 : 90 }),
    fmt: (v, d = 0) => Number(v).toFixed(d),
    toast: () => {},
    renderOrient: () => {},
    renderFill: () => {},
    gateCheck: () => ({ state: 'PASS', items: [], machine, material, nozzle, tier: sandbox.__tier, pct: 90, evidence: sandbox.__tier === 'D0' ? 'L1' : 'L2' }),
    download: (name, text) => sandbox.__downloads.push({ name, text }),
    today: () => '2026-12-20',
    RULES_VERSION: 'r0.1.0',
    SCHEMA_VERSION: '0.1.0'
  };
  vm.createContext(sandbox);
  const src = [
    grabOne(/const v3=\{[\s\S]*?\n\};/, 'v3'),
    grabOne(/const INFILL_EFF=\{[^\n]+\};/, 'INFILL_EFF'),
    grabOne(/const INFILL_LABEL=\{[^\n]+\};/, 'INFILL_LABEL'),
    grabOne(/const DEMO_MAT=\{[\s\S]*?\};/, 'DEMO_MAT'),
    grabOne(/function mechVal\(key\)\{[\s\S]*?\n\}/, 'mechVal'),
    grabOne(/const Check=\{[\s\S]*?\n\};/, 'Check'),
    grabOne(/Check\.etaWith=function\(up, cfg\)\{[\s\S]*?\n\};/, 'Check.etaWith'),
    grabOne(/function buildRotations\(\)\{[\s\S]*?\n\}/, 'buildRotations'),
    grabOne(/const ROTS=buildRotations\(\);/, 'ROTS'),
    grabOne(/function dirName\(v\)\{[\s\S]*?\n\}/, 'dirName'),
    grabOne(/App\.curLayer=function\(\)\{[\s\S]*?\n\};/, 'App.curLayer'),
    grabOne(/App\.computeOrients=function\(silent\)\{[\s\S]*?\n\};/, 'App.computeOrients'),
    grabOne(/App\.computeFill=function\(reset\)\{[\s\S]*?\n\};/, 'App.computeFill'),
    grabOne(/App\.exportReport=function\(\)\{[\s\S]*?\n\};/, 'App.exportReport')
  ].join('\n');
  const api = vm.runInContext(src + '\n;({ Check, v3, INFILL_EFF, DEMO_MAT, mechVal, ROTS, App });', sandbox);
  return { sandbox, api };
}

function resetL2(l2, opt = {}) {
  const { sandbox, api } = l2;
  sandbox.__tier = opt.tier || 'D2';
  sandbox.__machine.buildVolume = opt.machine?.buildVolume || { x: 256, y: 256, z: 256 };
  const vals = Object.assign({}, api.DEMO_MAT);
  (opt.missing || []).forEach(k => { vals[k] = null; });
  sandbox.__material.mech = {};
  sandbox.__material.thermal = {};
  Object.keys(vals).forEach(k => {
    const target = ['tg','hdt'].includes(k) ? sandbox.__material.thermal : sandbox.__material.mech;
    target[k] = { v: vals[k] };
  });
  sandbox.App.ui.demoMat = !!opt.demo;
  sandbox.App.ui.model = opt.model || makeModel();
  sandbox.App.ui.loads = opt.loads || [];
  sandbox.App.ui.supports = opt.supports || [];
  sandbox.App.ui.checkCfg = { walls: 4, infill: 30, pattern: 'gyroid' };
  sandbox.App.ui.orients = [];
  sandbox.App.ui.orientPicked = null;
  sandbox.App.ui.fill = null;
  sandbox.App.ui.caseInfo = { sf: 2, type: 'static' };
}

function geoFromTris(tris) {
  const pos = [], idx = [];
  tris.forEach((t, i) => { t.forEach(p => pos.push(p[0], p[1], p[2])); idx.push(i * 3, i * 3 + 1, i * 3 + 2); });
  return { attributes: { position: { array: pos } }, index: { array: idx } };
}
const translation = (x, y, z) => [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, x, y, z, 1];

console.log('\n== A. Geom.faceFingerprint（面积加权面指纹） ==');
{
  const g = geoFromTris([
    [[0, 0, 0], [1, 0, 0], [1, 1, 0]],
    [[0, 0, 0], [1, 1, 0], [0, 1, 0]]
  ]);
  const fp = Geom.faceFingerprint(g, 0, 1);
  T('A1 单位正方形面积 = 1', near(fp.area, 1));
  T('A2 共面法向 = +Z', near(fp.normal[0], 0) && near(fp.normal[1], 0) && near(fp.normal[2], 1));
  T('A3 共面 flatness = 1', near(fp.flatness, 1));
  T('A4 面积加权中心 = (0.5,0.5,0)', near(fp.center[0], 0.5) && near(fp.center[1], 0.5) && near(fp.center[2], 0));
}
{
  const g = geoFromTris([
    [[0, 0, 0], [1, 0, 0], [0, 1, 0]],
    [[0, 0, 0], [0, 1, 0], [1, 0, 0]]
  ]);
  const fp = Geom.faceFingerprint(g, 0, 1);
  T('A5 反向双三角面 flatness ≈ 0（判为曲面而非平面）', near(fp.flatness, 0));
}
{
  const g = geoFromTris([[[0, 0, 0], [1, 0, 0], [0, 1, 0]]]);
  const fp = Geom.faceFingerprint(g, 0, -1);
  T('A6 空三角范围返回 area=0 且不产生 NaN', fp.area === 0 && fp.center.every(Number.isFinite));
}

console.log('\n== B. TopoKernel.classifyPolyline（边采样折线分类，拟合来源） ==');
{
  const line = TopoKernel.classifyPolyline([0, 0, 0, 5, 0, 0, 10, 0, 0]);
  T('B1 直线边识别且长度 = 10', line.curveKind === 'line' && near(line.length, 10) && line.classificationSource === 'polyline-fit');
  const arcPts = [];
  for (let i = 0; i <= 16; i++) { const t = Math.PI * i / 16; arcPts.push(5 * Math.cos(t), 5 * Math.sin(t), 0); }
  const arc = TopoKernel.classifyPolyline(arcPts);
  T('B2 半圆识别为圆弧且半径 ≈ 5', arc.curveKind === 'arc' && near(arc.radius, 5, 0.05));
  const cirPts = [];
  for (let i = 0; i <= 48; i++) { const t = 2 * Math.PI * i / 48; cirPts.push(3 * Math.cos(t), 3 * Math.sin(t), 0); }
  const cir = TopoKernel.classifyPolyline(cirPts);
  T('B3 闭合整圆识别为圆周边', cir.curveKind === 'circle' && near(cir.radius, 3, 0.05));
  const other = TopoKernel.classifyPolyline([0, 0, 0, 1, 2, 0, 3, 1, 4, 6, 5, 2]);
  T('B4 非直线非圆归为 other/closed-curve，不作过度声明', ['other', 'closed-curve'].includes(other.curveKind));
}

console.log('\n== C. 矩阵与装配实例收集 ==');
{
  const I = TopoKernel.matrixIdentity();
  T('C1 恒等矩阵乘法保持恒等', TopoKernel.matrixMul(I, I).every((v, i) => v === I[i]));
  const p = TopoKernel.point(translation(10, 20, 30), [1, 2, 3]);
  T('C2 平移矩阵点变换正确', near(p[0], 11) && near(p[1], 22) && near(p[2], 33));
  const T2 = TopoKernel.matrixMul(translation(10, 0, 0), translation(10, 0, 0));
  T('C3 平移矩阵复合平移量翻倍', T2[12] === 20);
  const uses = TopoKernel.collectUses([
    { id: 'A', transform: translation(10, 0, 0), meshes: [0] },
    { id: 'B', transform: translation(-10, 0, 0), meshes: [0] }
  ], 1);
  T('C4 同一 geometry 的两个实例各生成一个 use', uses.length === 2);
  T('C5 实例 occurrenceId 不同（可区分重复件）', uses[0].occurrenceId !== uses[1].occurrenceId);
  T('C6 实例变换矩阵分别保留', uses[0].matrix[12] === 10 && uses[1].matrix[12] === -10);
  const fb = TopoKernel.collectUses([], 2);
  T('C7 无装配树时每个 geometry 回退一个 use', fb.length === 2 && fb[1].occurrenceId === 'root/geometry[1]');
}

console.log('\n== D. TopoRules 载荷推荐与适用性 ==');
{
  const plane = { kind: 'face', surfaceKind: 'plane', normal: [0, 0, 1], refKey: 'F1' };
  const plane2 = { kind: 'face', surfaceKind: 'plane', normal: [0, 0, 1], refKey: 'F2' };
  const planeOpp = { kind: 'face', surfaceKind: 'plane', normal: [0, 0, -1], refKey: 'F3' };
  const curved = { kind: 'face', surfaceKind: 'curved', normal: [0, 0, 1], refKey: 'F4' };
  T('D1 单个平面推荐法向压力', TopoRules.recommendLoadType('face', [plane]) === 'pressure');
  T('D2 同法向多平面推荐法向压力', TopoRules.recommendLoadType('face', [plane, plane2]) === 'pressure');
  T('D3 法向不一致的面组降为方向牵引（不做错误平均压力）', TopoRules.recommendLoadType('face', [plane, planeOpp]) === 'traction');
  T('D4 曲面推荐方向牵引', TopoRules.recommendLoadType('face', [curved]) === 'traction');
  T('D5 边推荐线载荷', TopoRules.recommendLoadType('edge', []) === 'lineLoad');
  T('D6 顶点推荐集中力', TopoRules.recommendLoadType('vertex', []) === 'pointForce');
  T('D7 面压力合法', TopoRules.validLoadTarget('face', 'pressure') === true);
  T('D8 边对象拒绝面压力', TopoRules.validLoadTarget('edge', 'pressure') === false);
  T('D9 顶点仅接受集中力', TopoRules.validLoadTarget('vertex', 'pointForce') === true && TopoRules.validLoadTarget('vertex', 'force') === false);
  T('D10 过滤：平面过滤只保留平面', TopoRules.matchesFilter(plane, 'plane') === true && TopoRules.matchesFilter(curved, 'plane') === false);
  T('D11 过滤：all 放行且直线边过滤有效', TopoRules.matchesFilter(curved, 'all') === true && TopoRules.matchesFilter({ kind: 'edge', curveKind: 'line' }, 'line') === true);
  const e = { refKey: 'A' };
  T('D12 非 Shift 单选替换整个选择集', (() => { const r = TopoRules.toggleSelection([e, { refKey: 'B' }], { refKey: 'C' }, false); return r.length === 1 && r[0].refKey === 'C'; })());
  T('D13 Shift 追加新对象', TopoRules.toggleSelection([e], { refKey: 'B' }, true).length === 2);
  T('D14 Shift 点击已选对象则取消', TopoRules.toggleSelection([e], e, true).length === 0);
}

console.log('\n== E. FeatureDetect 圆柱拟合与孔识别（合成网格） ==');

function makeCylShell(R, h, N, inward, z0) {
  z0 = z0 || 0;
  const tris = [];
  for (let i = 0; i < N; i++) {
    const a0 = 2 * Math.PI * i / N, a1 = 2 * Math.PI * (i + 1) / N;
    const p00 = [R * Math.cos(a0), R * Math.sin(a0), z0];
    const p10 = [R * Math.cos(a1), R * Math.sin(a1), z0];
    const p01 = [R * Math.cos(a0), R * Math.sin(a0), z0 + h];
    const p11 = [R * Math.cos(a1), R * Math.sin(a1), z0 + h];
    if (!inward) { tris.push([p00, p10, p11], [p00, p11, p01]); }
    else { tris.push([p00, p11, p10], [p00, p01, p11]); }
  }
  return tris;
}
function makeSphere(R, seg, rings) {
  const tris = [];
  const P = (t, p) => [R * Math.sin(p) * Math.cos(t), R * Math.sin(p) * Math.sin(t), R * Math.cos(p)];
  for (let j = 0; j < rings; j++) for (let i = 0; i < seg; i++) {
    const t0 = 2 * Math.PI * i / seg, t1 = 2 * Math.PI * (i + 1) / seg;
    const p0 = Math.PI * j / rings, p1 = Math.PI * (j + 1) / rings;
    tris.push([P(t0, p0), P(t1, p0), P(t1, p1)], [P(t0, p0), P(t1, p1), P(t0, p1)]);
  }
  return tris;
}
function circleEdge(R, z, faceIds, N) {
  const pts = [];
  for (let i = 0; i <= (N || 48); i++) { const a = 2 * Math.PI * i / (N || 48); pts.push(R * Math.cos(a), R * Math.sin(a), z); }
  return { curveKind: 'circle', ownerFaceIds: faceIds, points: pts, refKey: 'E' + z };
}
const shellFace = (id, nTri) => ({ id, first: 0, last: nTri - 1, surfaceKind: 'curved', refKey: 'F' + id, area: 1, center: [0, 0, 0], normal: [0, 0, 1] });

{
  const tris = makeCylShell(5, 20, 32, false);
  const fit = FeatureDetect.fitCylinder(geoFromTris(tris), shellFace(1, tris.length));
  T('E1 外圆柱拟合：半径 ≈ 5、轴向 = Z', !!fit && near(fit.radius, 5, 0.02) && near(Math.abs(fit.axisDir[2]), 1, 1e-3));
  T('E2 外圆柱：朝外、覆盖角 ≈ 2π', !!fit && fit.inward === false && near(fit.coverage, 2 * Math.PI, 0.05));
}
{
  const tris = makeCylShell(3, 10, 32, true);
  const fit = FeatureDetect.fitCylinder(geoFromTris(tris), shellFace(1, tris.length));
  T('E3 内孔圆柱拟合：朝内、半径 ≈ 3', !!fit && fit.inward === true && near(fit.radius, 3, 0.02));
}
{
  const tris = makeSphere(6, 24, 12);
  const fit = FeatureDetect.fitCylinder(geoFromTris(tris), shellFace(1, tris.length));
  T('E4 球面不误判为圆柱', fit === null);
}
{
  const tris = makeCylShell(3, 10, 32, true);
  const nt = { faces: [shellFace(1, tris.length)], edges: [circleEdge(3, 0, [1, 9]), circleEdge(3, 10, [1, 8])] };
  const feats = FeatureDetect.detect(nt, geoFromTris(tris));
  T('E5 两端开口圆边 → 通孔，Ø6 × 深 10', feats.length === 1 && feats[0].kind === 'throughHole' && near(feats[0].diameter, 6, 0.05) && near(feats[0].depth, 10, 0.05));
}
/* 多面网格：每段独立三角面，返回 geo 与带 first/last 的面对象 */
function buildGeo(parts) {
  const pos = [], idx = [], faces = [];
  parts.forEach((p, i) => {
    const first = pos.length / 9;
    p.tris.forEach((t, k) => { t.forEach(q => pos.push(q[0], q[1], q[2])); idx.push(first * 3 + k * 3, first * 3 + k * 3 + 1, first * 3 + k * 3 + 2); });
    faces.push(Object.assign({ id: i + 1, first, last: first + p.tris.length - 1, refKey: 'F' + (i + 1), area: 1, center: [0, 0, 0], normal: [0, 0, 1] }, p.face || {}));
  });
  return { geo: { attributes: { position: { array: pos } }, index: { array: idx } }, faces };
}
/* 圆盘扇形三角化（覆盖圆心） */
function diskTris(R, z, N) {
  const out = [];
  for (let i = 0; i < N; i++) {
    const a0 = 2 * Math.PI * i / N, a1 = 2 * Math.PI * (i + 1) / N;
    out.push([[0, 0, z], [R * Math.cos(a0), R * Math.sin(a0), z], [R * Math.cos(a1), R * Math.sin(a1), z]]);
  }
  return out;
}
/* 带内孔的环面（不覆盖圆心），模拟通孔端部的板面 / 沉孔台阶环面 */
function annulusTris(Rin, Rout, z, N) {
  const out = [];
  for (let i = 0; i < N; i++) {
    const a0 = 2 * Math.PI * i / N, a1 = 2 * Math.PI * (i + 1) / N;
    const p = (r, a) => [r * Math.cos(a), r * Math.sin(a), z];
    out.push([p(Rin, a0), p(Rout, a0), p(Rout, a1)], [p(Rin, a0), p(Rout, a1), p(Rin, a1)]);
  }
  return out;
}
/* 半圆弧边（未闭合 → polyline-fit 为 arc） */
function arcEdge(R, z, faceIds, a0, a1, N) {
  const pts = [];
  for (let i = 0; i <= (N || 24); i++) { const a = a0 + (a1 - a0) * i / (N || 24); pts.push(R * Math.cos(a), R * Math.sin(a), z); }
  return { curveKind: 'arc', ownerFaceIds: faceIds, points: pts, refKey: 'E' + z + '-' + a0 };
}

{
  const parts = [{ tris: makeCylShell(3, 10, 32, true), face: { surfaceKind: 'curved' } }, { tris: diskTris(3, 0, 32), face: { surfaceKind: 'plane' } }];
  const b = buildGeo(parts);
  const nt = { faces: b.faces, edges: [circleEdge(3, 10, [1]), circleEdge(3, 0, [1, 2])] };
  const feats = FeatureDetect.detect(nt, b.geo);
  T('E6 一端开口圆边 + 孔底圆盘 → 盲孔', feats.length === 1 && feats[0].kind === 'blindHole' && feats[0].depth === 10);
  T('E6b 盲孔端部状态 = [bottom, open]', feats.length === 1 && feats[0].endStates[0] === 'bottom' && feats[0].endStates[1] === 'open');
}
{
  const tris = makeCylShell(4, 15, 32, false);
  const nt = { faces: [shellFace(1, tris.length)], edges: [] };
  const feats = FeatureDetect.detect(nt, geoFromTris(tris));
  T('E7 外圆柱面 → 外圆柱（轴/凸台候选）', feats.length === 1 && feats[0].kind === 'outerCylinder' && near(feats[0].diameter, 8, 0.05));
}
{
  const tris = makeCylShell(3, 10, 32, true);
  const nt = { faces: [shellFace(1, tris.length)], edges: [] };
  const feats = FeatureDetect.detect(nt, geoFromTris(tris));
  T('E8 无开口/孔底证据时仅作候选，不过度声明', feats.length === 1 && feats[0].kind === 'holeCandidate');
}

console.log('\n== F. FeatureDetect 真实导出形态（半圆面拆分 / 弧形孔口边 / 带孔板面） ==');
{
  /* SolidWorks 等 CAD 导出的圆柱面常被拆成两个 180° 半圆面，孔口圆边也随之成为两段半圆弧 */
  const parts = [];
  const half = (a0, a1, N) => {
    const tris = [];
    for (let i = 0; i < N; i++) {
      const p0 = a0 + (a1 - a0) * i / N, p1 = a0 + (a1 - a0) * (i + 1) / N;
      const q = (a, z) => [3 * Math.cos(a), 3 * Math.sin(a), z];
      tris.push([q(p0, 0), q(p1, 10), q(p1, 0)], [q(p0, 0), q(p0, 10), q(p1, 10)]);
    }
    return tris;
  };
  parts.push({ tris: half(0, Math.PI, 16), face: { surfaceKind: 'curved' } });
  parts.push({ tris: half(Math.PI, 2 * Math.PI, 16), face: { surfaceKind: 'curved' } });
  const b = buildGeo(parts);
  const edges = [arcEdge(3, 0, [1, 2], 0, Math.PI), arcEdge(3, 0, [1, 2], Math.PI, 2 * Math.PI), arcEdge(3, 10, [1, 2], 0, Math.PI), arcEdge(3, 10, [1, 2], Math.PI, 2 * Math.PI)];
  const feats = FeatureDetect.detect({ faces: b.faces, edges }, b.geo);
  T('F1 两个半圆面合并为同一孔特征', feats.length === 1 && feats[0].faceCount === 2);
  T('F2 弧形孔口边（非闭合圆）→ 通孔', feats.length === 1 && feats[0].kind === 'throughHole' && feats[0].openEnds === 4);
  T('F3 合并后覆盖角 ≈ 2π，直径 / 孔深正确', feats.length === 1 && near(feats[0].coverage, 2 * Math.PI, 0.3) && near(feats[0].diameter, 6, 0.05) && near(feats[0].depth, 10, 0.05));
}
{
  /* 单个 180° 半圆面（圆角 / 半槽）不得声明为孔或外圆柱 */
  const half = [];
  for (let i = 0; i < 16; i++) {
    const p0 = Math.PI * i / 16, p1 = Math.PI * (i + 1) / 16, q = (a, z) => [3 * Math.cos(a), 3 * Math.sin(a), z];
    half.push([q(p0, 0), q(p1, 10), q(p1, 0)], [q(p0, 0), q(p0, 10), q(p1, 10)]);
  }
  const b = buildGeo([{ tris: half, face: { surfaceKind: 'curved' } }]);
  const feats = FeatureDetect.detect({ faces: b.faces, edges: [arcEdge(3, 0, [1], 0, Math.PI), arcEdge(3, 10, [1], 0, Math.PI)] }, b.geo);
  T('F4 局部半圆柱（圆角）不声明为特征', feats.length === 0);
}
{
  /* 通孔穿过板：两端板面法向平行于孔轴，但带内孔边界，不得误判为孔底 */
  const parts = [
    { tris: makeCylShell(3, 10, 32, true), face: { surfaceKind: 'curved' } },
    { tris: annulusTris(3, 20, 0, 32), face: { surfaceKind: 'plane', normal: [0, 0, -1] } },
    { tris: annulusTris(3, 20, 10, 32), face: { surfaceKind: 'plane', normal: [0, 0, 1] } },
  ];
  const b = buildGeo(parts);
  const feats = FeatureDetect.detect({ faces: b.faces, edges: [circleEdge(3, 0, [1, 2]), circleEdge(3, 10, [1, 3])] }, b.geo);
  T('F5 带孔板面不作为孔底 → 仍判通孔', feats.length === 1 && feats[0].kind === 'throughHole' && feats[0].endStates.join() === 'open,open');
}
{
  /* 盲孔孔底为大平面（孔钻到主体顶面即停）：大平面投影覆盖孔心 → 孔底 */
  const big = [];
  for (let i = 0; i < 32; i++) {
    const a0 = 2 * Math.PI * i / 32, a1 = 2 * Math.PI * (i + 1) / 32, r = 30;
    big.push([[0, 0, 10], [r * Math.cos(a0), r * Math.sin(a0), 10], [r * Math.cos(a1), r * Math.sin(a1), 10]]);
  }
  const b = buildGeo([{ tris: makeCylShell(3, 10, 32, true), face: { surfaceKind: 'curved' } }, { tris: big, face: { surfaceKind: 'plane' } }]);
  const feats = FeatureDetect.detect({ faces: b.faces, edges: [circleEdge(3, 0, [1]), circleEdge(3, 10, [1, 2])] }, b.geo);
  T('F6 大平面做孔底 → 盲孔', feats.length === 1 && feats[0].kind === 'blindHole' && feats[0].endStates.join() === 'open,bottom');
}
{
  /* 118° 钻尖底（圆锥面）→ 盲孔 */
  const tip = [], depth = 3 * Math.tan(31 * Math.PI / 180);
  for (let i = 0; i < 32; i++) {
    const a0 = 2 * Math.PI * i / 32, a1 = 2 * Math.PI * (i + 1) / 32;
    tip.push([[0, 0, -depth], [3 * Math.cos(a1), 3 * Math.sin(a1), 0], [3 * Math.cos(a0), 3 * Math.sin(a0), 0]]);
  }
  const b = buildGeo([{ tris: makeCylShell(3, 10, 32, true), face: { surfaceKind: 'curved' } }, { tris: tip, face: { surfaceKind: 'curved' } }]);
  const feats = FeatureDetect.detect({ faces: b.faces, edges: [circleEdge(3, 0, [1, 2]), circleEdge(3, 10, [1])] }, b.geo);
  T('F7 圆锥钻尖底 → 盲孔', feats.length === 1 && feats[0].kind === 'blindHole');
}
{
  /* 沉头 / 阶梯孔：小径段 0–6，大径段 6–10，中间台阶环面；延续面与小径面不共边 */
  const parts = [
    { tris: makeCylShell(3, 6, 32, true), face: { surfaceKind: 'curved' } },
    { tris: makeCylShell(5, 4, 32, true, 6), face: { surfaceKind: 'curved' } },
    { tris: annulusTris(3, 5, 6, 32), face: { surfaceKind: 'plane' } },
  ];
  const b = buildGeo(parts);
  const edges = [circleEdge(3, 0, [1]), circleEdge(3, 6, [1, 3]), circleEdge(5, 6, [2, 3]), circleEdge(5, 10, [2])];
  const feats = FeatureDetect.detect({ faces: b.faces, edges }, b.geo);
  const small = feats.find(f => near(f.diameter, 6, 0.05)), large = feats.find(f => near(f.diameter, 10, 0.05));
  T('F8 小径段由更大同轴孔延续 → steppedHole', !!small && small.kind === 'steppedHole' && small.endStates.join() === 'open,wider');
  T('F9 大径段一端开口、一端通向更小同轴孔 → steppedHole（narrower）', !!large && large.kind === 'steppedHole' && large.endStates.join() === 'narrower,open');
}
{
  /* 外圆柱被拆成两个半圆面 */
  const half = (a0, a1) => {
    const tris = [];
    for (let i = 0; i < 16; i++) {
      const p0 = a0 + (a1 - a0) * i / 16, p1 = a0 + (a1 - a0) * (i + 1) / 16, q = (a, z) => [4 * Math.cos(a), 4 * Math.sin(a), z];
      tris.push([q(p0, 0), q(p1, 0), q(p1, 12)], [q(p0, 0), q(p1, 12), q(p0, 12)]);
    }
    return tris;
  };
  const b = buildGeo([{ tris: half(0, Math.PI), face: { surfaceKind: 'curved' } }, { tris: half(Math.PI, 2 * Math.PI), face: { surfaceKind: 'curved' } }]);
  const feats = FeatureDetect.detect({ faces: b.faces, edges: [] }, b.geo);
  T('F10 两个半圆外圆柱面 → 外圆柱，Ø8', feats.length === 1 && feats[0].kind === 'outerCylinder' && near(feats[0].diameter, 8, 0.05));
}
{
  /* 两个半圆面网格划分不同（axisPoint 在轴上位置不同），合并后孔深 / 端部位置须正确 */
  const rows = (a0, a1, zs, N) => {
    const tris = [];
    for (let j = 0; j < zs.length - 1; j++) for (let i = 0; i < N; i++) {
      const p0 = a0 + (a1 - a0) * i / N, p1 = a0 + (a1 - a0) * (i + 1) / N, q = (a, z) => [3 * Math.cos(a), 3 * Math.sin(a), z];
      tris.push([q(p0, zs[j]), q(p1, zs[j + 1]), q(p1, zs[j])], [q(p0, zs[j]), q(p0, zs[j + 1]), q(p1, zs[j + 1])]);
    }
    return tris;
  };
  const b = buildGeo([{ tris: rows(0, Math.PI, [0, 10], 16), face: { surfaceKind: 'curved' } }, { tris: rows(Math.PI, 2 * Math.PI, [4, 8, 12, 14], 16), face: { surfaceKind: 'curved' } }]);
  const edges = [arcEdge(3, 0, [1], 0, Math.PI), arcEdge(3, 10, [1], 0, Math.PI), arcEdge(3, 4, [2], Math.PI, 2 * Math.PI), arcEdge(3, 14, [2], Math.PI, 2 * Math.PI)];
  const feats = FeatureDetect.detect({ faces: b.faces, edges }, b.geo);
  T('F11 axisPoint 轴向位置不同时，合并孔深仍为真实跨度 14', feats.length === 1 && near(feats[0].depth, 14, 1e-3) && feats[0].endStates.join() === 'open,open');
  T('F12 孔口圆边被切成 4 段（折线分类 other）仍按几何判定为圆边', feats.length === 1 && feats[0].openEnds === 4);
}

console.log('\n== G. L2 方向相关许用值 ==');
{
  const l2 = createL2Sandbox();
  const { Check, DEMO_MAT } = l2.api;
  resetL2(l2, { demo: true });
  const c0 = Math.SQRT1_2;
  const a0 = Check.allow([0, 0, 1], [0, 0, 1]);
  const a45 = Check.allow([c0, 0, c0], [0, 0, 1]);
  const a90 = Check.allow([1, 0, 0], [0, 0, 1]);
  T('G1 θ=0° 由层间拉伸控制', near(a0.theta, 0) && near(a0.allow, DEMO_MAT.tensileStrengthZ) && a0.ctrl.includes('层间拉伸'));
  T('G2 θ=45° 由层间剪切控制', near(a45.theta, 45) && near(a45.allow, DEMO_MAT.shearStrength * 2) && a45.ctrl.includes('层间剪切'));
  T('G3 θ=90° 由面内拉伸控制', near(a90.theta, 90) && near(a90.allow, DEMO_MAT.tensileStrengthXY) && a90.ctrl.includes('面内拉伸'));
  const sec4 = Check.section(20, 20, { walls: 4, infill: 30, pattern: 'gyroid' }, 0.42);
  const sec6 = Check.section(20, 20, { walls: 6, infill: 30, pattern: 'gyroid' }, 0.42);
  T('G4 增加壁层提高等效截面惯性矩', sec6.I > sec4.I && sec6.A > sec4.A);
}

console.log('\n== H. L2 静力学合成、判型与压缩工况 ==');
{
  const l2 = createL2Sandbox();
  const { Check } = l2.api;
  resetL2(l2, { demo: true, model: makeModel(20, 20, 100), loads: [
    { type: 'force', dir: [0, 0, -1], mag: 100, center: [50, 0, 0], area: 100 }
  ], supports: [{ type: 'fixed', center: [0, 0, 0], area: 100 }] });
  let b = Check.build();
  T('H1 合力与偏心力矩合成正确', b.canCompute && near(b.Fmag, 100) && near(b.Mmag, 5000) && near(b.arm, 50));
  T('H2 固定支承 + 横向载荷判为悬臂弯曲', b.kind === '弯曲' && b.model.includes('悬臂') && near(b.kFac, 1));

  resetL2(l2, { demo: true, loads: [{ type: 'moment', dir: [0, 0, 1], mag: 1 }], supports: [{ type: 'fixed', center: [0, 0, 0], area: 100 }] });
  b = Check.build();
  T('H3 纯力矩判为扭转', b.canCompute && b.kind === '扭转' && near(b.Mmag, 1000));

  resetL2(l2, { demo: true, loads: [{ type: 'holePressFit', inputMag: 0.1 }], supports: [{ type: 'fixed', center: [0, 0, 0], area: 100 }] });
  b = Check.build();
  T('H4 孔压配自平衡不进入整体力平衡', !b.canCompute && b.reason.includes('自平衡'));

  resetL2(l2, { demo: true, model: makeModel(20, 20, 100), loads: [
    { type: 'force', dir: [0, 0, 100], mag: 100, center: [0, 0, 50], area: 100 }
  ], supports: [{ type: 'pinned', center: [0, 0, 0], area: 100 }] });
  b = Check.build();
  T('H5 轴向拉伸使用方向相关拉伸许用值', b.kind === '轴向拉压' && b.items[0].kind === 'normal' && b.items[0].k.includes('拉'));

  resetL2(l2, { demo: true, model: makeModel(20, 20, 100), loads: [
    { type: 'force', dir: [0, 0, -1], mag: 100, center: [0, 0, 50], area: 100 }
  ], supports: [{ type: 'pinned', center: [0, 0, 0], area: 100 }] });
  b = Check.build();
  const ce = Check.etaFor(b, [0, 0, 1]);
  T('H6 轴向压缩改用 compStrength', b.items[0].kind === 'compression' && ce && near(ce.items[0].allow, l2.api.DEMO_MAT.compStrength) && ce.items[0].ctrl.includes('压缩强度'));

  resetL2(l2, { demo: true, model: makeModel(20, 20, 20), loads: [
    { type: 'force', dir: [0, 0, -1], mag: 100, center: [0, 0, 1], area: 100 }
  ], supports: [{ type: 'fixed', center: [0, 0, 0], area: 100 }] });
  b = Check.build();
  T('H7 局部承压按压缩工况处理', b.kind.includes('承压') && b.items[0].kind === 'compression');
}

console.log('\n== I. L1 降级与强度硬约束 ==');
{
  const l2 = createL2Sandbox();
  const { Check } = l2.api;
  resetL2(l2, { demo: false, tier: 'D0', model: makeModel(20, 20, 100), loads: [
    { type: 'force', dir: [0, 0, -1], mag: 100, center: [50, 0, 0], area: 100 }
  ], supports: [{ type: 'fixed', center: [0, 0, 0], area: 100 }] });
  let b = Check.build();
  T('I1 D0 材料强制 L1', b.level === 'L1' && b.notes.some(n => n.includes('D0')));
  T('I2 L1 不计算、不输出 η', Check.etaFor(b, [0, 0, 1]) === null);

  resetL2(l2, { demo: false, tier: 'D2', missing: ['shearStrength'] });
  b = Check.build();
  T('I3 缺少层间剪切强度强制 L1', b.level === 'L1' && Check.etaFor(b, [0, 0, 1]) === null);

  resetL2(l2, { demo: false, tier: 'D2', missing: ['compStrength'], model: makeModel(20, 20, 100), loads: [
    { type: 'force', dir: [0, 0, -1], mag: 100, center: [0, 0, 50], area: 100 }
  ], supports: [{ type: 'pinned', center: [0, 0, 0], area: 100 }] });
  b = Check.build();
  T('I4 压缩工况缺 compStrength 时不做强度判定', b.level === 'L1' && Check.etaFor(b, [0, 0, 1]) === null);

  resetL2(l2, { demo: true });
  const boundary = { canCompute: true, level: 'L2', SF: 1, items: [{ k: '边界项', val: 22, kind: 'normal', dHat: [0, 0, 1] }] };
  const be = Check.etaFor(boundary, [0, 0, 1]);
  T('I5 η=1 边界仍判定通过', be && near(be.eta, 1) && be.judge === '通过');
}

console.log('\n== J. 姿态构建空间与 L1/L2 排除规则 ==');
{
  const l2 = createL2Sandbox();
  resetL2(l2, { demo: false, tier: 'D0', model: makeModel(100, 10, 10), machine: { buildVolume: { x: 50, y: 256, z: 256 } } });
  l2.api.App.computeOrients(true);
  T('J1 旋转后 X/Y 超界姿态被排除', l2.sandbox.App.ui.orients.some(o => o.excluded && o.excluded.includes('旋转后包围盒超出构建空间')));
  T('J2 至少一个可放入构建空间的正交姿态保留', l2.sandbox.App.ui.orients.some(o => !o.excluded));

  resetL2(l2, { demo: false, tier: 'D0', model: makeModel(20, 20, 20), loads: [
    { type: 'force', dir: [0, 0, -1], mag: 1000000, center: [10, 0, 0], area: 100 }
  ], supports: [{ type: 'fixed', center: [0, 0, 0], area: 100 }] });
  l2.api.App.computeOrients(true);
  T('J3 L1 材料不因数值 η 剔除姿态', l2.sandbox.App.ui.orients.every(o => o.eta === null) && l2.sandbox.App.ui.orients.every(o => !o.excluded || !o.excluded.includes('强度校核不通过')));

  resetL2(l2, { demo: true, model: makeModel(20, 20, 20), loads: [
    { type: 'force', dir: [0, 0, -1], mag: 1000000, center: [10, 0, 0], area: 100 }
  ], supports: [{ type: 'fixed', center: [0, 0, 0], area: 100 }] });
  l2.api.App.computeOrients(true);
  T('J4 L2 材料 η>1 姿态在排序前硬排除', l2.sandbox.App.ui.orients.some(o => o.excluded && o.excluded.includes('强度校核不通过')));
}

console.log('\n== K. 填充反推、配置恢复与报告诚实声明 ==');
{
  const l2 = createL2Sandbox();
  const { Check, App } = l2.api;
  resetL2(l2, { demo: true, model: makeModel(20, 20, 100), loads: [
    { type: 'force', dir: [0, 0, -1], mag: 1000000, center: [50, 0, 0], area: 100 }
  ], supports: [{ type: 'fixed', center: [0, 0, 0], area: 100 }] });
  const originalCfg = App.ui.checkCfg;
  Check.etaWith([0, 0, 1], { walls: 8, infill: 60, pattern: 'grid' });
  T('K1 etaWith 计算后恢复原截面配置', App.ui.checkCfg === originalCfg);
  App.computeFill(true);
  T('K2 高利用率触发壁层 +2、填充 +15', App.ui.fill.etaNow > 1 && App.ui.fill.wallsN === 6 && App.ui.fill.infillN === 45);
  T('K3 填充记录对应姿态标识', App.ui.fill.orientId === App.ui.orientPicked && !!App.ui.fill.orientLabel);

  resetL2(l2, { demo: false, tier: 'D0', model: makeModel(20, 20, 100), loads: [
    { type: 'force', dir: [0, 0, -1], mag: 100, center: [50, 0, 0], area: 100 }
  ], supports: [{ type: 'fixed', center: [0, 0, 0], area: 100 }] });
  App.computeFill(true);
  T('K4 L1 填充不给出调整后强度η', App.ui.fill.etaNow === null && App.ui.fill.etaRec === null);

  App.exportReport();
  let md = l2.sandbox.__downloads.at(-1).text;
  T('K5 Markdown 报告包含 L1 降级原因', md.includes('降级说明') && md.includes('材料档案为 D0'));
  T('K6 报告明确校核与填充对应姿态', md.includes('校核姿态') && md.includes('对应姿态'));

  resetL2(l2, { demo: true, model: makeModel(20, 20, 100), loads: [
    { type: 'force', dir: [0, 0, -1], mag: 100, center: [50, 0, 0], area: 100 }
  ], supports: [{ type: 'fixed', center: [0, 0, 0], area: 100 }] });
  App.exportReport();
  md = l2.sandbox.__downloads.at(-1).text;
  T('K7 示例数据报告保留不可交付警示', md.includes('本报告使用示例数据'));
}

console.log('\n========================================');
console.log('结果：' + pass + ' 项通过，' + fail + ' 项失败（共 ' + (pass + fail) + ' 项）');
if (fail) { console.log('失败项：' + failures.join('；')); process.exit(1); }
console.log('全部通过。注意：本自测为纯逻辑测试，真实 STEP 导入与浏览器交互验收见使用说明。');
