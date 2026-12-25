# D5 实施成果与变更说明

> 阶段五（Week 15）· 选题覆盖重点方向 **1、2、4**（A1 + A2 + A5 + 方向2 公平智能 + 方向4 教材内嵌）
> 详见 `05-实施成果/` 目录与仓库根目录 `CHANGELOG.md`。

## 1. 交付文件清单

| 文件 | 类型 | 说明 |
| --- | --- | --- |
| `classflow.js` | 修改（基于 v1.0） | A1 名单校验、A2 去重与降级提示、方向2 公平性纯函数、A5 前端快照 |
| `classflow-cloud.js` | 修改（基于 v1.0） | A2 `poll()` 失败降级/可见性补拉/防叠加、方向2 `submitAnswer` 防重复与 `fetchAnswerKey` |
| `style-patch.css` | 新增 | A1 预览异常行高亮样式（追加到 `style.css` 末尾 ClassFlow 段） |
| `textbook-quiz.js` | 新增 | **方向4** 数字教材内嵌随堂测组件（独立命名空间，读到哪练到哪） |
| `textbook-quiz.css` | 新增 | **方向4** 随堂测样式（独立前缀 `tq-`） |
| `scripts/archive-classroom.js` | 新增 | A5 过程化课堂数据入仓脚本（Node CLI + 模块双用） |
| `tests/run-tests.js` | 新增 | 自动化测试脚本（58 项，A1/A2/A5 + 方向2 + 方向4 + v1.0 回归） |
| `evidence/test-output.txt` | 证据 | 自动化测试真实运行输出（58/58 通过） |
| `evidence/textbook-embed-demo.html` | 证据 | **方向4** 教材内嵌实测样例（模拟 `ch03.html` 加载顺序） |
| `evidence/textbook-embed-test-output.txt` | 证据 | **方向4** 浏览器实测输出（TQ-1~10 全通过） |
| `evidence/textbook-embed-demo.png` | 证据 | **方向4** 浏览器实测截图 |
| `evidence/sample-classroom.json` | 证据 | 入仓测试输入样例（虚构测试数据，不含真实学号） |
| `evidence/data-classroom/2026-12-22/` | 证据 | 入仓脚本实测生成的 5 个文本文件 |

## 2. 五项改进的关键实现（覆盖方向 1、2、4）

### A1 名单导入健壮性（8 分）

- **落点**：`classflow.js` 的 `SID_RE`、`validateRosterRows()`、`renderPreview()`、`confirmImport()`、`showImportSuccess()`。
- **实现**：
  1. 学号正则 `/^\d{8,12}$/`，非法学号给出数据行号；
  2. `seen` 记录首次出现行号，重复学号（含追加模式与存量名单重复）定位并跳过；
  3. 专业为空填「未填写」并在 `标注` 字段与预览中提示；
  4. 汇总弹窗显示「成功 N 行 / 跳过 M 行」及最多 10 条跳过明细。
- **验证**：`tests/run-tests.js` 的 `A1-1`~`A1-11` 共 11 项全部通过；预览高亮样式见 `style-patch.css`。

### A2 云端互动可靠性（8 分）

- **落点**：`classflow-cloud.js:poll()` 与 `classflow.js:startLiveSync()`。
- **实现**：
  1. 内容级去重：`dmFingerprint()`/`qFingerprint()` + 有界 `markSeen()` 缓存（≤500 条）；
  2. 连续失败 `maxFailures:3` 触发 `onDegrade` 停止空转并 toast 提示，成功时 `onRecover` 提示恢复；
  3. `poll()` 注册 `visibilitychange`，窗口重新可见时补拉一次，`stop()` 时移除监听；
  4. `running` 防重入 + `setInterval` 前先 `clearInterval`，杜绝定时器叠加。
- **验证**：`A2-1`~`A2-10` 共 10 项全部通过，其中 A2-6/7 实测降级与停转，A2-9 实测补拉，A2-10 实测无监听残留。

### A5 过程化课堂数据入仓（8 分，自拟，覆盖重点方向 1）

- **落点**：`scripts/archive-classroom.js`、`classflow.js:maskSid()/classroomSnapshot()`。
- **实现**：把名单/弹幕/题目/答卷规范化为 `data/classroom/<日期>/` 下 5 个 JSON 文本；学号脱敏保留后 4 位；`questions.json` 去 `answer_index`、`answers.json` 不含学号以保持列级权限；`manifest.json` 含字段口径、提交频率、隐私说明与 SHA-256 校验；同日目录冲突自动追加 `-2/-3`。
- **验证**：`A5-1`~`A5-8` 共 8 项通过，CLI 实测见 `evidence/data-classroom/2026-12-22/`。

### 方向2 公平性与智能性（覆盖重点方向 2）

- **落点**：`classflow-cloud.js:submitAnswer()/fetchAnswerKey()`、`classflow.js:fnv1a()/reproducibleRoll()/deduplicateAnswers()/computeStats()/statsToCsv()/showStats()`。
- **实现**：① 云端按 `(room, question_id, display_name)` 防重复作答；② `fnv1a` + 确定性 Fisher-Yates 可复现随机点名（种子含课堂号与日期，教师端显示 seed 可公开复算）；③ 教师专用 `fetchAnswerKey()` 隔离答案键，`computeStats()` 算正确率、`statsToCsv()` 导出 CSV、无作答显示空状态、统计前去重。
- **验证**：`F2-1`~`F2-16` 共 16 项全部通过。

### 方向4 数字教材内嵌随堂测（覆盖重点方向 4）

- **落点**：`textbook-quiz.js`、`textbook-quiz.css`。
- **实现**：① 在 `html教材/chNN.html` 末尾追加一行 `<script src="../textbook-quiz.js">` 与样式即可嵌入；② 自动识别章节号，在「练习思考」标题后挂载随堂测；③ 题库复用课程题库真实题目与解析（覆盖全部 9 章）；④ 即时判分 + 显示解析 + 同步状态标签 + 保留首答防重复；⑤ 独立命名空间 `window.TextbookQuiz`、独立 localStorage key、样式前缀 `tq-`，与 `app.js`/`classflow.js` 零冲突，已登录课堂时同步提交作答。
- **验证**：浏览器实测 `TQ-1`~`TQ-10` 全通过（见 `evidence/textbook-embed-test-output.txt` 与截图），纯逻辑 `TQ-11`~`TQ-18` 通过；375px 按钮高度 62.5px ≥ 40px，0 JS 报错。

## 3. 任务 B：成果质量与兼容性

- 语法检查（真实执行结果）：
  - `node --check classflow.js` → OK
  - `node --check classflow-cloud.js` → OK
  - `node --check textbook-quiz.js` → OK
  - `node --check scripts/archive-classroom.js` → OK
  - `node --check tests/run-tests.js` → OK
- 自动化测试：`node tests/run-tests.js` → **58/58 通过**（A1 11 + A2 10 + A5 8 + 方向2 16 + 方向4 8 + 回归 5）。
- v1.0 五类功能回归：`REG-1`~`REG-5` 全部通过，未破坏原有功能；方向4 内嵌后 `window.TextbookQuiz`/`ClassFlow`/`ClassFlowCloud` 共存无报错。
- 命名一致、关键逻辑有注释、无遗留调试输出。

## 4. 任务 C：版本管理与数据留存

- 语义化 commit 建议（在个人仓库执行）：
  - `feat(classflow): A1 名单重复与非法学号校验及汇总`
  - `fix(classflow-cloud): A2 轮询失败降级与可见性补拉、内容去重`
  - `feat(classroom): A5 过程化课堂数据入仓脚本与脱敏规范`
  - `feat(fairness): 方向2 防重复作答、可复现随机点名与正确率统计`
  - `feat(textbook): 方向4 数字教材章节内嵌随堂测组件`
- 过程化课堂数据入仓路径/格式/字段/频率：见 D4 §1.3 与 `scripts/archive-classroom.js` 的 `manifest`。
- 运行方式：
  ```bash
  node --check classflow.js && node --check classflow-cloud.js && node --check textbook-quiz.js
  node tests/run-tests.js evidence/test-output.txt
  node scripts/archive-classroom.js evidence/sample-classroom.json evidence/data-classroom 2026-12-22 ISAD-TEST
  ```
  方向4 实测：用浏览器打开 `evidence/textbook-embed-demo.html`，或把 `textbook-quiz.js`/`textbook-quiz.css` 注入 `html教材/chNN.html`。

> 数据边界声明：全部验证使用虚构测试课堂号 `ISAD-TEST` 与本地文件，未连接云端生产数据、未写入 `DSDH-Python/ISAD` 生产分支、未使用真实 PAT。
