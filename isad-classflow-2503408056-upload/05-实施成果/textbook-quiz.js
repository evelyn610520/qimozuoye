/* ===========================================================
   方向4 · 数字教材内嵌随堂测组件（读到哪、练到哪、互动到哪）
   注入方式：在 html教材/chNN.html 末尾追加 <script src="../textbook-quiz.js"></script>
   兼容性：独立命名空间 window.TextbookQuiz，独立 localStorage key，
           不修改 app.js / classflow.js / classflow-cloud.js 的任何全局对象；
           在「练习思考」区(<h2 class="part p3">)之后挂载，不改变原有 DOM 结构。
   题库来源：课程题库-ISAD与智能体.md（真实题目与标准答案解析，按章映射）。
   =========================================================== */
(function(){
  "use strict";

  /* 按章节映射的随堂测题库（题干/选项/答案/解析均取自课程题库） */
  var BANK = {
    1: [
      {stem:"系统最本质的定义特征是？", options:["由若干独立要素简单叠加而成的集合","具有可测量物理边界的封闭实体","由相互联系和相互制约的若干组成部分结合成的、具有特定功能的有机整体","能通过数学公式精确描述其输入输出关系的黑箱"],
       answer:2, explain:"系统是由相互联系、相互制约的要素构成的有机整体，强调结构与功能涌现，而非简单叠加。"},
      {stem:"最能体现数据与信息、知识、智慧之间增值关系的是？", options:["数据经过处理成为信息，信息经过分析成为知识，知识指导行动形成智慧","数据就是智慧","信息和知识之间没有联系","智慧是数据的简单集合"],
       answer:0, explain:"数据处理成信息，信息经分析成知识，知识指导行动形成智慧，体现逐级增值。"}
    ],
    2: [
      {stem:"系统规划质量与开发质量共同决定系统成效。最可能导致“混乱的系统”的组合是？", options:["好的规划 + 好的开发","好的规划 + 差的开发","差的规划 + 好的开发","差的规划 + 差的开发"],
       answer:3, explain:"规划与开发双差必然导致系统混乱。"},
      {stem:"IT 治理的根本目的是？", options:["提升 IT 部门的技术研发能力","实现信息技术的商业价值，并支撑组织业务战略","降低信息化建设的硬件采购成本","确保 CIO 拥有最高行政决策权"],
       answer:1, explain:"IT 治理旨在实现商业价值并支撑组织业务战略。"}
    ],
    3: [
      {stem:"关于系统需求，描述正确的是？", options:["功能性需求主要涉及性能、可靠性和安全性等质量特性","技术性需求是系统必须完成的活动或过程","功能性需求是根据业务过程和业务规则确定的","技术性需求与业务流程无关"],
       answer:2, explain:"功能性需求由业务过程与业务规则确定。"},
      {stem:"关于用例的前置条件和后置条件，正确的是？", options:["前置条件是用例结束后系统需要保证成立的条件","后置条件是用例开始前系统需要保证为真的条件","前置条件不满足时，用例无法被启动","所有用例都必须同时具备前置和后置条件"],
       answer:2, explain:"前置条件是启动用例前必须满足的条件，不满足则无法启动。"}
    ],
    4: [
      {stem:"信息系统设计内容通常包括的五大部分是？", options:["应用架构、接口层、业务逻辑层、数据层、技术架构设计","应用架构、用户体验、业务逻辑层、数据层、技术架构设计","应用架构、接口层、业务逻辑层、数据层、测试架构设计","应用架构、接口层、业务逻辑层、数据层、网络架构设计"],
       answer:0, explain:"五大设计内容为应用架构、接口层、业务逻辑层、数据层与技术架构。"},
      {stem:"关于“架构”与“结构”的关系，正确的是？", options:["架构是结构的具体实现，结构是架构的抽象表达","架构与结构完全等价，可互换使用","架构是高层抽象的设计决策，相同架构下允许存在多种具体结构","结构决定架构，架构必须严格遵循结构的物理约束"],
       answer:2, explain:"架构是高层设计决策，同一架构下允许存在多种具体结构。"}
    ],
    5: [
      {stem:"RAG 的正确流程顺序是？", options:["生成→检索→增强","检索→增强→生成","增强→生成→检索","生成→增强→检索"],
       answer:1, explain:"RAG 流程是先检索，再增强上下文，最后生成答案。"}
    ],
    6: [
      {stem:"关于知识库召回与排序，正确的是？", options:["召回负责查全，排序负责查准","召回负责查准","排序负责查全","二者无关"],
       answer:0, explain:"召回扩大候选集求“查全”，排序重排候选求“查准”。"}
    ],
    7: [
      {stem:"关于工作流与对话流，正确的是？", options:["工作流适合步骤明确、结果可控；对话流能维持上下文，适合长时间连续交互","对话流不支持读取历史对话","工作流不支持插件节点","两者完全相同"],
       answer:0, explain:"工作流适合确定步骤，对话流依靠上下文维持连续交互。"}
    ],
    8: [
      {stem:"下列框架中，不属于微服务架构支持框架的是？", options:["Spring Cloud","Dubbo","Django","Istio"],
       answer:2, explain:"Django 是通用 Web 框架，不属于典型微服务支持框架。"},
      {stem:"关于 Hibernate 框架，正确的是？", options:["Java 语言下解决对象关系映射（ORM）的开源框架","只能用于 NoSQL 数据库","不支持 XML 文件配置映射关系","不支持持久化操作"],
       answer:0, explain:"Hibernate 是 Java 生态中解决对象关系映射的开源框架。"}
    ],
    9: [
      {stem:"信息系统生命周期的正确阶段顺序是？", options:["规划→需求→设计→实施→维护","设计→规划→需求→实施→维护","需求→实施→设计→规划→维护","维护→规划→需求→设计→实施"],
       answer:0, explain:"生命周期顺序为规划→需求→设计→实施→维护。"}
    ]
  };

  var STORE = "isad_textbook_quiz_v1";

  function esc(v){
    return String(v == null ? "" : v).replace(/&/g,"&amp;").replace(/</g,"&lt;")
      .replace(/>/g,"&gt;").replace(/"/g,"&quot;").replace(/'/g,"&#39;");
  }
  function detectChapter(){
    var m = /(?:ch|chapter)[-_]?0?(\d)/i.exec(location.pathname || "");
    if(m) return parseInt(m[1], 10);
    var b = document.querySelector("[data-chapter]");
    return b ? parseInt(b.getAttribute("data-chapter"), 10) : 0;
  }
  function loadRecords(){
    try { return JSON.parse(localStorage.getItem(STORE) || "{}") || {}; } catch(e){ return {}; }
  }
  function saveRecords(r){
    try { localStorage.setItem(STORE, JSON.stringify(r)); return true; } catch(e){ return false; }
  }
  /* 判分：record 为该题已有作答记录（或 undefined）；同一题重复作答不覆盖首答（公平性） */
  function judge(question, choice, record){
    if(record && record.choice !== undefined) return {repeat:true, correct:record.correct, first:record.choice, explain:question.explain};
    var correct = Number(choice) === question.answer;
    return {repeat:false, correct:correct, explain:question.explain};
  }
  function buildCard(chapter, questions, records, onSubmit){
    var wrap = document.createElement("section");
    wrap.className = "tq-card";
    wrap.id = "tq-chapter-" + chapter;
    wrap.setAttribute("aria-label", "第 " + chapter + " 章随堂测");
    var h = '<div class="tq-head"><b>随堂测 · 第 ' + chapter + ' 章</b><span class="tq-sub">读到哪、练到哪 · 即时判分并显示解析</span></div>';
    questions.forEach(function(q, i){
      var rec = records[q.stem];
      var status = rec ? (rec.correct ? '<span class="tq-ok">✓ 已答对</span>' : '<span class="tq-bad">✗ 已答错（正确答案 ' + "ABCD"[q.answer] + "）</span>") : '<span class="tq-sub">未作答</span>';
      h += '<div class="tq-q" data-q="' + i + '"><p class="tq-stem">' + (i+1) + ". " + esc(q.stem) + ' <span class="tq-status">' + status + "</span></p>";
      h += '<div class="tq-opts">' + q.options.map(function(o, j){
        var picked = rec && rec.choice === j ? " picked" : "";
        return '<button type="button" class="tq-opt' + picked + '" data-q="' + i + '" data-choice="' + j + '">' + "ABCD"[j] + ". " + esc(o) + "</button>";
      }).join("") + "</div>";
      h += '<div class="tq-explain" id="tq-exp-' + i + '" hidden></div></div>';
    });
    wrap.innerHTML = h;
    wrap.addEventListener("click", function(e){
      var b = e.target.closest ? e.target.closest(".tq-opt") : null;
      if(!b) return;
      var qi = parseInt(b.getAttribute("data-q"), 10);
      var choice = parseInt(b.getAttribute("data-choice"), 10);
      var res = onSubmit(questions[qi], choice, qi, wrap);
      var exp = wrap.querySelector("#tq-exp-" + qi);
      if(exp){
        exp.hidden = false;
        exp.innerHTML = (res.repeat ? "您已作答过本题，首次选择为 " + "ABCD"[res.first] + "；" : "") +
          (res.correct ? "<b>回答正确。</b>" : "<b>回答错误，正确答案为 " + "ABCD"[questions[qi].answer] + "。</b>") +
          "<br>解析：" + esc(res.explain);
      }
      var st = wrap.querySelector('.tq-q[data-q="' + qi + '"] .tq-status');
      if(st) st.innerHTML = res.correct ? '<span class="tq-ok">✓ 已答对</span>' : '<span class="tq-bad">✗ 已答错（正确答案 ' + "ABCD"[questions[qi].answer] + '）</span>';
    });
    return wrap;
  }
  function mount(){
    var ch = detectChapter();
    var questions = BANK[ch];
    if(!questions || !questions.length) return;
    var anchor = document.querySelector("h2.part.p3") || document.querySelector(".part.p3");
    if(!anchor) return;
    if(document.getElementById("tq-chapter-" + ch)) return;   /* 防重复挂载 */
    var records = loadRecords();
    var card = buildCard(ch, questions, records, function(q, choice, qi, wrap){
      var rec = loadRecords();
      var res = judge(q, choice, rec[q.stem]);
      if(!res.repeat){
        rec[q.stem] = {choice:choice, correct:res.correct, at:new Date().toISOString()};
        saveRecords(rec);
        var opts = wrap.querySelectorAll('.tq-opt[data-q="' + qi + '"]');
        Array.prototype.forEach.call(opts, function(x){ x.classList.remove("picked"); });
        var b = wrap.querySelector('.tq-opt[data-q="' + qi + '"][data-choice="' + choice + '"]');
        if(b) b.classList.add("picked");
        /* 与 ClassFlow 云端兼容：若已登录课堂则把随堂测作答一并提交 */
        if(window.ClassFlowCloud && typeof window.ClassFlowCloud.submitAnswer === "function" && window.ClassFlowCloud.getIdentity()){
          window.ClassFlowCloud.submitAnswer(1000 + ch, choice).catch(function(){});
        }
      }
      return res;
    });
    anchor.parentNode.insertBefore(card, anchor.nextSibling);
  }
  if(typeof document !== "undefined"){
    if(document.readyState === "loading") document.addEventListener("DOMContentLoaded", mount);
    else mount();
  }
  window.TextbookQuiz = {BANK:BANK, detectChapter:detectChapter, loadRecords:loadRecords,
    judge:judge, buildCard:buildCard, mount:mount, STORE:STORE};
})();
