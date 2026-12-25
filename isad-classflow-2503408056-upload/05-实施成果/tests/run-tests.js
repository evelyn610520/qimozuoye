#!/usr/bin/env node
/* ===========================================================
   自动化测试脚本（Node，无外部依赖，可重复运行）
   覆盖：A1 名单健壮性 / A2 互动可靠性 / A5 入仓 / v1.0 回归
   用法：node tests/run-tests.js [结果输出文件]
   =========================================================== */
"use strict";

var fs = require("fs");
var path = require("path");
var vm = require("vm");

var ROOT = path.resolve(__dirname, "..");
var results = [];
var passed = 0, failed = 0;

function assert(cond, name, detail) {
  if (cond) { passed++; results.push("PASS | " + name + (detail ? " | " + detail : "")); }
  else { failed++; results.push("FAIL | " + name + (detail ? " | " + detail : "")); }
}
function eq(a, b, name) {
  assert(a === b, name, "expected=" + JSON.stringify(b) + " actual=" + JSON.stringify(a));
}

/* ---------- 构造最小浏览器沙箱 ---------- */
function makeSandbox() {
  var listeners = {};
  var store = {};
  var doc = {
    hidden: false,
    addEventListener: function (k, fn) { (listeners[k] = listeners[k] || []).push(fn); },
    removeEventListener: function (k, fn) {
      listeners[k] = (listeners[k] || []).filter(function (f) { return f !== fn; });
    },
    getElementById: function () { return null; },
    createElement: function () { return { setAttribute: function () {}, appendChild: function () {}, style: {}, classList: { toggle: function () {} } }; },
    body: { appendChild: function () {}, removeChild: function () {} },
    head: { appendChild: function () {} },
    querySelector: function () { return null; },
    querySelectorAll: function () { return []; }
  };
  var win = {
    document: doc,
    localStorage: {
      getItem: function (k) { return store[k] || null; },
      setItem: function (k, v) { store[k] = String(v); },
      removeItem: function (k) { delete store[k]; }
    },
    sessionStorage: { getItem: function () { return null; }, setItem: function () {}, removeItem: function () {} },
    location: { pathname: "/index.html" },
    addEventListener: function () {},
    setInterval: setInterval, clearInterval: clearInterval, setTimeout: setTimeout, clearTimeout: clearTimeout,
    console: console, Date: Date, Math: Math, JSON: JSON, Promise: Promise
  };
  win.window = win;
  var ctx = vm.createContext(win);
  return { ctx: ctx, win: win, doc: doc, listeners: listeners };
}

var sb = makeSandbox();
vm.runInContext(fs.readFileSync(path.join(ROOT, "classflow.js"), "utf8"), sb.ctx, { filename: "classflow.js" });
vm.runInContext(fs.readFileSync(path.join(ROOT, "classflow-cloud.js"), "utf8"), sb.ctx, { filename: "classflow-cloud.js" });
var CF = sb.win.ClassFlow;
var CFC = sb.win.ClassFlowCloud;

/* ---------- A1 名单导入健壮性 ---------- */
(function () {
  var parsed = { header: ["学号", "姓名", "专业"], rows: [
    ["20240101", "张三", "信息资源管理"],
    ["20240101", "李四", "档案学"],      /* 重复学号 */
    ["12345", "王五", "图书馆学"],        /* 非法学号（5位） */
    ["20240104", "赵六", ""],             /* 专业为空 */
    ["20240105", "钱七", "信息资源管理"]  /* 正常 */
  ], hasHeader: true };
  var mapping = { 学号: 0, 姓名: 1, 专业: 2 };
  var r = CF.validateRosterRows(parsed, mapping, {});
  eq(r.success, 3, "A1-1 有效行数=3");
  eq(r.skipped, 2, "A1-2 跳过行数=2（重复+非法）");
  eq(r.issues.filter(function (i) { return i.code === "DUP_SID"; })[0].row, 2, "A1-3 重复学号定位第2行");
  eq(r.issues.filter(function (i) { return i.code === "INVALID_SID"; })[0].row, 3, "A1-4 非法学号定位第3行");
  eq(r.valid.filter(function (v) { return v.姓名 === "赵六"; })[0].专业, "未填写", "A1-5 专业缺省填「未填写」");
  assert(r.valid.some(function (v) { return v.姓名 === "赵六" && v.标注.indexOf("专业缺省") > -1; }), "A1-6 专业缺省在预览标注");

  /* 与已有名单比对重复 */
  var r2 = CF.validateRosterRows(parsed, mapping, { "20240101": true });
  eq(r2.issues.filter(function (i) { return i.code === "DUP_SID"; }).length, 2, "A1-7 追加模式识别存量重复");
  /* 边界：8位与12位合法，7位/13位非法 */
  eq(CF.SID_RE.test("12345678"), true, "A1-8 8位学号合法");
  eq(CF.SID_RE.test("123456789012"), true, "A1-9 12位学号合法");
  eq(CF.SID_RE.test("1234567"), false, "A1-10 7位学号非法");
  eq(CF.SID_RE.test("1234567890123"), false, "A1-11 13位学号非法");
})();

/* ---------- A2 云端互动可靠性 ---------- */
(function () {
  var b = {};
  eq(CF.markSeen(b, "ISAD|张三|hello"), false, "A2-1 首次指纹未见过");
  eq(CF.markSeen(b, "ISAD|张三|hello"), true, "A2-2 重复指纹被去重");
  eq(CF.markSeen(b, "ISAD|李四|hello"), false, "A2-3 不同昵称不误判");
  eq(CF.markSeen(b, "ISAD|张三|world"), false, "A2-4 不同内容不误判");
  assert(CF.dmFingerprint({ room: "ISAD", nickname: "张三", content: "hi" }) === "ISAD|张三|hi", "A2-5 弹幕指纹口径");

  /* poll 连续失败降级并停止空转 */
  var degradeCalled = 0, failCalls = 0;
  var stop = CFC.poll(function () { return Promise.reject(new Error("offline")); }, 10,
    { maxFailures: 3, onFail: function () { failCalls++; }, onDegrade: function () { degradeCalled++; } });
  setTimeout(function () {
    eq(degradeCalled, 1, "A2-6 连续失败3次触发降级且仅一次");
    eq(stop.status().stopped, true, "A2-7 降级后停止空转");
    assert(failCalls >= 3, "A2-8 失败计数被记录");
    stop();

    /* 可见性补拉：等待初始 run 结算后，document.hidden=false 触发 visibilitychange */
    var pulls = 0;
    var stop2 = CFC.poll(function () { pulls++; return Promise.resolve([]); }, 1000, { catchUp: true });
    setTimeout(function () {
      var initial = pulls;
      sb.doc.hidden = false;
      (sb.listeners["visibilitychange"] || []).forEach(function (fn) { fn(); });
      /* task 经 Promise 微任务执行，留出结算时间后再断言 */
      setTimeout(function () {
        assert(pulls > initial, "A2-9 窗口可见时补拉一次", "initial=" + initial + " after=" + pulls);
        stop2();
        eq((sb.listeners["visibilitychange"] || []).length, 0, "A2-10 停止后移除可见性监听，无定时器叠加");
        finish();
      }, 20);
    }, 20);
  }, 120);
})();

/* ---------- A5 数据入仓 ---------- */
var archive = require(path.join(ROOT, "scripts", "archive-classroom.js"));
(function () {
  eq(archive.maskSid("20240101"), "****0101", "A5-1 学号脱敏保留后4位");
  eq(archive.maskSid("1234"), "1234", "A5-2 4位学号边界");
  var raw = {
    date: "2026-12-22", room: "ISAD",
    roster: [{ 序号: 1, 学号: "20240101", 姓名: "张三", 专业: "", 状态: "正常", 备注: "" }],
    danmaku: [{ id: 1, content: "hello", nickname: "张三", visible: true, created_at: "2026-12-22T10:00:00Z" }],
    questions: [{ id: 1, stem: "Q1", options: ["A", "B"], answer_index: 2, published: true }],
    answers: [{ id: 1, question_id: 1, display_name: "张三", choice: 1 }]
  };
  var tmp = path.join(ROOT, "tests", "_tmp_archive");
  fs.rmSync(tmp, { recursive: true, force: true });
  var res = archive.writeArchive(raw, tmp, {});
  assert(fs.existsSync(path.join(res.dir, "roster.json")), "A5-3 生成 roster.json");
  assert(fs.existsSync(path.join(res.dir, "manifest.json")), "A5-4 生成 manifest.json");
  var roster = JSON.parse(fs.readFileSync(path.join(res.dir, "roster.json"), "utf8"));
  eq(roster[0].学号脱敏, "****0101", "A5-5 入仓名单学号已脱敏");
  eq(roster[0].专业, "未填写", "A5-6 入仓专业缺省规范");
  var q = JSON.parse(fs.readFileSync(path.join(res.dir, "questions.json"), "utf8"));
  assert(q[0].answer_index === undefined, "A5-7 题目文件不含正确答案（列级权限保持）");
  var res2 = archive.writeArchive(raw, tmp, {});
  assert(res2.dir.indexOf("-2") > -1, "A5-8 同日冲突追加序号，不覆盖");
  fs.rmSync(tmp, { recursive: true, force: true });
})();

/* ---------- 方向2：公平性与智能性 ---------- */
(function () {
  /* 防重复作答判定 */
  var answers = [
    {display_name:"张三", choice:1},
    {display_name:"李四", choice:2},
    {display_name:"张三", choice:0},
    {display_name:"王五", choice:3}
  ];
  var d = CF.deduplicateAnswers(answers);
  eq(d.valid.length, 3, "F2-1 按昵称去重后有效答卷=3");
  eq(d.removed, 1, "F2-2 去除重复答卷=1");

  /* 可复现随机点名：相同输入必得相同结果，不同日期序列应不同 */
  var names = ["张三","李四","王五","赵六","钱七","孙八"];
  var r1 = CF.reproducibleRoll(names, "ISAD-TEST", "2026-12-22", 3);
  var r2 = CF.reproducibleRoll(names, "ISAD-TEST", "2026-12-22", 3);
  assert(r1.join(",") === r2.join(","), "F2-3 随机点名可复现（同输入同输出）");
  eq(r1.length, 3, "F2-4 点名人数正确");
  eq(new Set(r1).size, 3, "F2-5 点名无重复人员");
  assert(r1.every(function(n){ return names.indexOf(n) > -1; }), "F2-6 点名结果来自名单");
  var r3 = CF.reproducibleRoll(names, "ISAD-TEST", "2026-12-23", 3);
  assert(r1.join(",") !== r3.join(","), "F2-7 不同日期产生不同序列（种子含日期）");

  /* 统计与正确率 */
  var stat = CF.computeStats(d.valid, 2, 4);
  eq(stat.total, 3, "F2-8 统计有效答卷总数=3");
  eq(stat.counts[2], 1, "F2-9 选项C人数=1");
  eq(stat.correct, 1, "F2-10 正确人数=1");
  eq(stat.correctRate, 33, "F2-11 正确率=33%");
  var empty = CF.computeStats([], 0, 4);
  eq(empty.empty, true, "F2-12 无作答时 empty=true");
  eq(empty.correctRate, 0, "F2-13 无作答时正确率=0不报错");

  /* CSV 导出 */
  stat.answerIndex = 2;
  var csv = CF.statsToCsv(7, stat);
  assert(csv.indexOf("题目编号,选项,人数,占比,是否正确") > -1, "F2-14 CSV 表头正确");
  assert(csv.indexOf("正确率,33%") > -1, "F2-15 CSV 含正确率行");
  assert(csv.split("\n").length >= 7, "F2-16 CSV 行数完整");
})();

/* ---------- 方向4：教材内嵌随堂测（纯逻辑，Node 沙箱加载） ---------- */
(function () {
  var sb4 = makeSandbox();
  sb4.win.location = { pathname: "/html%E6%95%99%E6%9D%90/ch03.html" };
  vm.runInContext(fs.readFileSync(path.join(ROOT, "textbook-quiz.js"), "utf8"), sb4.ctx, { filename: "textbook-quiz.js" });
  var TQ = sb4.win.TextbookQuiz;
  eq(TQ.detectChapter(), 3, "TQ-11 从 ch03.html 识别章节=3");
  assert(TQ.BANK[3] && TQ.BANK[3].length === 2, "TQ-12 第3章内置2道真实题库题");
  assert(Object.keys(TQ.BANK).length === 9, "TQ-13 覆盖全部9章题库");
  var q = TQ.BANK[3][0];
  var j1 = TQ.judge(q, q.answer, undefined);
  eq(j1.correct, true, "TQ-14 答对判定正确");
  eq(j1.repeat, false, "TQ-15 首答非重复");
  var j2 = TQ.judge(q, 0, {choice:q.answer, correct:true});
  eq(j2.repeat, true, "TQ-16 重复作答被识别");
  eq(j2.first, q.answer, "TQ-17 重复作答保留首答");
  assert(TQ.BANK[1][0].explain.length > 0, "TQ-18 题目含解析");
})();

/* ---------- v1.0 回归 ---------- */
(function () {
  var csv = CF.parseText("学号,姓名,专业\n20240101,张三,档案学\n20240102,李四,图书馆学");
  eq(csv.rows.length, 2, "REG-1 CSV 名单解析");
  eq(CF.guessMapping(csv).学号, 0, "REG-2 列映射猜测");
  var json = CF.parseText(JSON.stringify({ 学生: [{ 学号: "20240101", 姓名: "张三", 专业: "档案学" }] }));
  eq(json.rows.length, 1, "REG-3 JSON 名单解析");
  assert(typeof CF.rosterJson() === "string" && CF.rosterJson().indexOf("学生") > -1, "REG-4 rosterJson 生成");
  eq(typeof CFC.checkTeacherCode, "function", "REG-5 云端接口保留");
})();

function finish() {
  var summary = "\n=== 汇总 ===\n通过: " + passed + " / 失败: " + failed + " / 总计: " + (passed + failed) + "\n";
  var out = results.join("\n") + summary;
  console.log(out);
  if (process.argv[2]) {
    fs.writeFileSync(process.argv[2], out, "utf8");
    console.log("结果已写入: " + process.argv[2]);
  }
  process.exit(failed ? 1 : 0);
}
