#!/usr/bin/env node
/* ===========================================================
   A5 · 过程化课堂数据入仓脚本
   职责：把导出的课堂数据（名单/弹幕/题目/答卷）规范化、脱敏后
         以可阅读、可版本化的 JSON 文本写入 data/classroom/<日期>/。
   用法：node scripts/archive-classroom.js <输入JSON> <输出根目录> [日期] [课堂号]
   模块：require() 后可用 maskSid / normalizeSnapshot / writeArchive
   隐私：学号脱敏保留后 4 位；questions 不含 answer_index；不含任何凭据。
   =========================================================== */
"use strict";

var fs = require("fs");
var path = require("path");
var crypto = require("crypto");

var STATUS = ["正常", "请假", "缺勤", "迟到", "早退", "其他"];
var SCHEMA = "isad-classflow-classroom/v1";

function maskSid(sid) {
  var s = String(sid == null ? "" : sid);
  return s.length <= 4 ? s : new Array(s.length - 3).join("*") + s.slice(-4);
}

function sha256(text) {
  return crypto.createHash("sha256").update(text, "utf8").digest("hex").slice(0, 16);
}

function trim(v) { return String(v == null ? "" : v).trim(); }

/* 把原始导出对象规范化为四类文本 + manifest */
function normalizeSnapshot(raw, meta) {
  meta = meta || {};
  var date = meta.date || raw.date || new Date().toISOString().slice(0, 10);
  var room = meta.room || raw.room || "ISAD";
  var roster = (raw.roster || []).map(function (s, i) {
    return {
      序号: Number(s.序号) || i + 1,
      学号脱敏: s.学号脱敏 || maskSid(s.学号 || ""),
      姓名: trim(s.姓名),
      专业: trim(s.专业) || "未填写",
      状态: STATUS.indexOf(s.状态) > -1 ? s.状态 : "正常",
      备注: trim(s.备注)
    };
  });
  var danmaku = (raw.danmaku || []).map(function (r) {
    return {
      id: Number(r.id) || 0,
      room: trim(r.room) || room,
      content: trim(r.content).slice(0, 200),
      nickname: trim(r.nickname),
      visible: r.visible !== false,
      created_at: r.created_at || ""
    };
  });
  /* 答案列列级权限保持：questions 不写 answer_index，answers 不写学号 */
  var questions = (raw.questions || []).map(function (q) {
    return {
      id: Number(q.id) || 0,
      room: trim(q.room) || room,
      stem: trim(q.stem),
      options: q.options || [],
      published: q.published !== false,
      created_at: q.created_at || ""
    };
  });
  var answers = (raw.answers || []).map(function (a) {
    return {
      id: Number(a.id) || 0,
      question_id: Number(a.question_id) || 0,
      display_name: trim(a.display_name),
      choice: Number(a.choice),
      created_at: a.created_at || ""
    };
  });
  var files = {
    "roster.json": roster,
    "danmaku.json": danmaku,
    "questions.json": questions,
    "answers.json": answers
  };
  var manifest = {
    schema: SCHEMA,
    date: date,
    room: room,
    exported_at: raw.exported_at || new Date().toISOString(),
    commit_frequency: "每课时结束后提交一次；同一天多课时按 -2/-3 序号区分",
    privacy: "学号脱敏保留后4位；questions 不含 answer_index；answers 不含学号；不含 PAT 与教师口令",
    field_spec: {
      "roster.json": "序号,学号脱敏,姓名,专业,状态,备注",
      "danmaku.json": "id,room,content,nickname,visible,created_at",
      "questions.json": "id,room,stem,options,published,created_at",
      "answers.json": "id,question_id,display_name,choice,created_at"
    },
    checksums: {}
  };
  Object.keys(files).forEach(function (name) {
    manifest.checksums[name] = sha256(JSON.stringify(files[name]));
  });
  return { files: files, manifest: manifest, date: date };
}

/* 冲突处理：目标目录存在则追加 -2、-3… */
function pickDir(root, date) {
  var dir = path.join(root, date);
  var n = 2;
  while (fs.existsSync(dir)) {
    dir = path.join(root, date + "-" + n);
    n++;
  }
  return dir;
}

function writeArchive(raw, root, meta) {
  var norm = normalizeSnapshot(raw, meta);
  var dir = pickDir(root, norm.date);
  fs.mkdirSync(dir, { recursive: true });
  var written = [];
  Object.keys(norm.files).forEach(function (name) {
    var fp = path.join(dir, name);
    fs.writeFileSync(fp, JSON.stringify(norm.files[name], null, 2) + "\n", "utf8");
    written.push(name);
  });
  fs.writeFileSync(path.join(dir, "manifest.json"),
    JSON.stringify(norm.manifest, null, 2) + "\n", "utf8");
  written.push("manifest.json");
  return { dir: dir, files: written, manifest: norm.manifest };
}

function main(argv) {
  var input = argv[2], root = argv[3], date = argv[4], room = argv[5];
  if (!input || !root) {
    console.error("用法: node scripts/archive-classroom.js <输入JSON> <输出根目录> [日期] [课堂号]");
    process.exit(1);
  }
  var raw = JSON.parse(fs.readFileSync(input, "utf8"));
  var res = writeArchive(raw, root, { date: date, room: room });
  console.log("✓ 已入仓 → " + res.dir);
  console.log("  文件: " + res.files.join(", "));
  console.log("  学号脱敏: " + res.manifest.privacy);
  return res;
}

if (require.main === module) main(process.argv);

module.exports = {
  maskSid: maskSid,
  sha256: sha256,
  normalizeSnapshot: normalizeSnapshot,
  pickDir: pickDir,
  writeArchive: writeArchive
};
