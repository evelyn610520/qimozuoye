# CHANGELOG

全部记录基于 v1.0 基线（`DSDH-ar/ISAD` 的 `classflow.js` / `classflow-cloud.js`），面向在线数字教材网站，覆盖重点方向 1、2、4。

## [2026-Week15] — A1 + A2 + A5 + 方向2 + 方向4 实施

### 改动文件与原因

| 文件 | 改动原因 | 对应需求 |
| --- | --- | --- |
| `05-实施成果/classflow.js` | A1 名单校验；A2 去重与降级；方向2 可复现点名/去重/正确率/CSV；A5 前端快照 | FR-01~FR-16, FR-18 |
| `05-实施成果/classflow-cloud.js` | A2 `poll()` 降级/补拉/防叠加；方向2 `submitAnswer` 防重复与 `fetchAnswerKey` | FR-05~FR-08, FR-13, FR-16 |
| `05-实施成果/style-patch.css` | 预览异常行高亮样式 | FR-01, FR-02 |
| `05-实施成果/textbook-quiz.js` + `.css` | 方向4 数字教材内嵌随堂测组件（读到哪练到哪） | FR-19~FR-22 |
| `05-实施成果/scripts/archive-classroom.js` | A5 过程化课堂数据入仓与脱敏脚本 | FR-09~FR-12 |
| `05-实施成果/tests/run-tests.js` | 可重复运行的自动化测试（58 项） | D6 / 加分项 |

### 验证命令与结果

| 命令 | 结果 |
| --- | --- |
| `node --check classflow.js` / `classflow-cloud.js` / `textbook-quiz.js` / `scripts/archive-classroom.js` / `tests/run-tests.js` | 全部通过 |
| `node tests/run-tests.js evidence/test-output.txt` | 58 通过 / 0 失败 / 共 58 项 |
| 浏览器实测 `evidence/textbook-embed-demo.html` | TQ-1~TQ-10 全通过，0 报错，375px 按钮 62.5px |
| `node scripts/archive-classroom.js evidence/sample-classroom.json evidence/data-classroom 2026-12-22 ISAD-TEST` | 生成 5 个文件，学号脱敏 `****0101`，questions 无 answer_index |

### 过程化课堂数据入仓说明

- **路径**：`data/classroom/<YYYY-MM-DD>/`（同日多课时追加 `-2/-3`）。
- **格式**：JSON 文本，含 `roster.json`、`danmaku.json`、`questions.json`、`answers.json`、`manifest.json`。
- **字段**：见 D4 §1.3 与 `manifest.field_spec`。
- **提交频率**：每课时结束后提交一次，commit message `data(classroom): 归档 <日期> <课堂号> 课堂数据`。
- **隐私**：学号脱敏保留后 4 位；questions 不含 answer_index；answers 不含学号；不含 PAT 与教师口令。

### 本期明确不做（与 D1 MoSCoW 一致）

A3 教师身份服务端鉴权、WebSocket 替换轮询、PPT 加载项（方向 3）均不在本期实施，仅保留设计说明；`classflow-cloud.js:17` 明文口令常量保持不变并登记为缺陷 DEF-02，避免文档与成果不一致。
