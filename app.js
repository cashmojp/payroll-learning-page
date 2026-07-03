/* 給与計算マスター — 学習エンジン */
(function () {
  'use strict';

  var COURSES = [window.COURSE3, window.COURSE2].filter(Boolean);
  var DRILLS = window.DRILLS || [];
  var EXAMS = window.EXAMS || [];
  var REF = window.REF;

  /* ---------- 進捗（localStorage） ---------- */
  var KEY = 'payroll-master-v1';
  var state = load();
  function load() {
    try {
      var s = JSON.parse(localStorage.getItem(KEY));
      if (s && typeof s === 'object') return normalize(s);
    } catch (e) { }
    return normalize({});
  }
  function normalize(s) {
    s.lessons = s.lessons || {};
    s.quiz = s.quiz || {};
    s.wrong = s.wrong || {};
    s.drills = s.drills || {};
    s.exams = s.exams || [];
    s.days = s.days || {};
    s.tagStats = s.tagStats || {};
    return s;
  }
  function save() {
    state.days[todayStr()] = true;
    try { localStorage.setItem(KEY, JSON.stringify(state)); } catch (e) { }
  }
  function todayStr() {
    var d = new Date();
    return d.getFullYear() + '-' + ('0' + (d.getMonth() + 1)).slice(-2) + '-' + ('0' + d.getDate()).slice(-2);
  }
  function streak() {
    var n = 0, d = new Date();
    for (; ;) {
      var key = d.getFullYear() + '-' + ('0' + (d.getMonth() + 1)).slice(-2) + '-' + ('0' + d.getDate()).slice(-2);
      if (state.days[key]) { n++; d.setDate(d.getDate() - 1); }
      else if (n === 0 && key === todayStr()) { d.setDate(d.getDate() - 1); if (!state.days[d.getFullYear() + '-' + ('0' + (d.getMonth() + 1)).slice(-2) + '-' + ('0' + d.getDate()).slice(-2)]) break; }
      else break;
    }
    return n;
  }
  function recTag(tag, ok) {
    if (!tag) return;
    var t = state.tagStats[tag] || { c: 0, w: 0 };
    ok ? t.c++ : t.w++;
    state.tagStats[tag] = t;
  }

  /* ---------- ユーティリティ ---------- */
  var main = document.getElementById('main');
  function h(html) { main.innerHTML = html; window.scrollTo(0, 0); }
  function esc(s) { return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;'); }
  function findChapter(chId) {
    for (var i = 0; i < COURSES.length; i++) {
      var chs = COURSES[i].chapters;
      for (var j = 0; j < chs.length; j++) if (chs[j].id === chId) return { course: COURSES[i], ch: chs[j], idx: j };
    }
    return null;
  }
  function courseProgress(c) {
    var read = 0, quizDone = 0;
    c.chapters.forEach(function (ch) {
      if (state.lessons[ch.id]) read++;
      var q = state.quiz[ch.id];
      if (q && q.best >= 80) quizDone++;
    });
    return { read: read, quizDone: quizDone, total: c.chapters.length, pct: Math.round((read + quizDone) / (c.chapters.length * 2) * 100) };
  }
  function bar(pct, cls) {
    return '<div class="bar ' + (cls || '') + '"><div class="bar-fill" style="width:' + pct + '%"></div></div>';
  }
  function levelBadge(level) {
    var cls = level.indexOf('2級') === 0 ? 'b2' : 'b3';
    return '<span class="badge ' + cls + '">' + esc(level) + '</span>';
  }

  /* ---------- ルーター ---------- */
  var examSession = null; // 実施中の模試
  var quizSession = null;
  var drillSession = null;

  window.addEventListener('hashchange', route);
  function nav(hash) { location.hash = hash; }
  function route() {
    var p = (location.hash || '#/home').slice(2).split('/');
    if (examSession && p[0] !== 'exam') stopExamTimer();
    var view = p[0] || 'home';
    setActiveNav(view, p[1]);
    switch (view) {
      case 'home': return vHome();
      case 'course': return vCourse(p[1]);
      case 'lesson': return vLesson(p[1]);
      case 'quiz': return vQuiz(p[1]);
      case 'review': return vReview();
      case 'drills': return vDrills();
      case 'drill': return vDrill(p[1]);
      case 'exams': return vExams();
      case 'exam': return vExam(p[1]);
      case 'reference': return vReference();
      case 'guide': return vGuide();
      default: return vHome();
    }
  }
  function setActiveNav(view, arg) {
    document.querySelectorAll('.nav a').forEach(function (a) {
      var key = a.getAttribute('data-nav');
      var active = key === view || (key === 'course-c3' && (view === 'course' || view === 'lesson' || view === 'quiz') && String(arg).indexOf('c3') === 0) ||
        (key === 'course-c2' && (view === 'course' || view === 'lesson' || view === 'quiz') && String(arg).indexOf('c2') === 0) ||
        (key === 'drills' && view === 'drill') || (key === 'exams' && view === 'exam');
      a.classList.toggle('active', !!active);
    });
  }

  /* ---------- ホーム ---------- */
  function vHome() {
    var cards = COURSES.map(function (c) {
      var p = courseProgress(c);
      return '<a class="card course-card" href="#/course/' + c.id + '">' +
        levelBadge(c.level) + '<h3>' + esc(c.title) + '</h3><p class="muted">' + esc(c.desc) + '</p>' +
        bar(p.pct) + '<p class="small muted">講義 ' + p.read + '/' + p.total + ' 章読了 ・ クイズ80点以上 ' + p.quizDone + '/' + p.total + ' 章</p></a>';
    }).join('');

    var wrongCount = Object.keys(state.wrong).length;
    var lastExams = state.exams.slice(-3).reverse().map(function (r) {
      return '<li>' + esc(r.title) + '：<strong class="' + (r.score >= r.pass ? 'ok' : 'ng') + '">' + r.score + '点</strong>（' + (r.score >= r.pass ? '合格ライン到達' : 'あと' + (r.pass - r.score) + '点') + '）</li>';
    }).join('') || '<li class="muted">まだ受験していません</li>';

    var weak = Object.keys(state.tagStats).map(function (tag) {
      var t = state.tagStats[tag], total = t.c + t.w;
      return { tag: tag, total: total, rate: total ? Math.round(t.c / total * 100) : 0 };
    }).filter(function (x) { return x.total >= 3; }).sort(function (a, b) { return a.rate - b.rate; }).slice(0, 4);
    var weakHtml = weak.length ? weak.map(function (w) {
      return '<li>' + esc(w.tag) + '：正答率 ' + w.rate + '%（' + w.total + '問）</li>';
    }).join('') : '<li class="muted">問題を解くと弱点分野がここに表示されます</li>';

    h('<div class="hero"><h1>給与計算マスター</h1><p>給与計算実務能力検定 3級・2級 合格プログラム — 読む・解く・反復する・本番形式で仕上げる</p>' +
      '<div class="hero-stats"><div><span class="big">' + streak() + '</span>日連続学習</div>' +
      '<div><span class="big">' + wrongCount + '</span>復習待ちの問題</div>' +
      '<div><span class="big">' + state.exams.length + '</span>模試受験回数</div></div></div>' +
      '<h2>コースで学ぶ</h2><div class="grid2">' + cards + '</div>' +
      '<h2>鍛える・仕上げる</h2><div class="grid3">' +
      '<a class="card" href="#/drills"><h3>🔁 計算ドリル</h3><p class="muted">数値が毎回変わる無限演習。割増賃金・保険料・税額計算を反射で解けるまで</p></a>' +
      '<a class="card" href="#/review"><h3>📌 復習（間違えた問題）</h3><p class="muted">' + (wrongCount ? wrongCount + '問が復習待ち。間違いを潰すのが最短の合格ルート' : '間違えた問題が自動でここに溜まります') + '</p></a>' +
      '<a class="card" href="#/exams"><h3>⏱ 模擬試験</h3><p class="muted">本番と同じ問題数・配点・制限時間。合格ライン70点を体感する</p></a></div>' +
      '<div class="grid2"><div class="card"><h3>直近の模試結果</h3><ul>' + lastExams + '</ul></div>' +
      '<div class="card"><h3>弱点分野</h3><ul>' + weakHtml + '</ul></div></div>' +
      '<p class="small muted center"><a href="#/guide">はじめての方へ：学習の進め方ガイド</a> ・ <a href="#/reference">資料集（令和8年度 料率表）</a></p>');
  }

  /* ---------- 学習ガイド ---------- */
  function vGuide() {
    h('<div class="lesson-wrap"><h1>学習の進め方ガイド</h1>' +
      '<div class="card"><h3>このサイトについて</h3><p>「給与計算実務能力検定」3級・2級合格を目指す、新卒1年目向けの学習サイトです。内容は令和8年度（2026年度）の料率・法令に準拠しています。本サイトは非公式教材です。試験は公式テキストに準拠して出題されるため、受験直前には公式テキストもあわせて確認することをおすすめします。</p></div>' +
      '<div class="card"><h3>試験の概要</h3><table><thead><tr><th></th><th>3級</th><th>2級</th></tr></thead><tbody>' +
      '<tr><td>形式</td><td>WEB講座＋WEB試験（いつでも受験可）</td><td>会場試験（毎年3月・11月）</td></tr>' +
      '<tr><td>出題</td><td>知識25問（各3点）＋計算5問（各5点）三肢択一</td><td>知識35問（各2点）＋計算5問（各6点）四肢択一</td></tr>' +
      '<tr><td>時間</td><td>45分</td><td>120分</td></tr>' +
      '<tr><td>合格</td><td colspan="2">70点以上（7割）</td></tr></tbody></table></div>' +
      '<div class="card"><h3>おすすめの学習ルート（8週間モデル）</h3><ol>' +
      '<li><strong>第1〜3週：3級コース</strong> — 各章「講義を読む → 章末クイズで80点以上」をワンセットに。1日1章でOK</li>' +
      '<li><strong>第3〜4週：計算ドリル</strong> — 3級・2級共通のドリルを毎日10問。数値が毎回変わるので、手順が身につくまで反復</li>' +
      '<li><strong>第4週：3級模試</strong> — 45分計って本番形式で。70点未満なら間違えた分野の章を読み直し</li>' +
      '<li><strong>第5〜7週：2級コース</strong> — 2級は「数字の要件」（17日・2等級・45時間…）が勝負。keyPointsを暗記カード代わりに</li>' +
      '<li><strong>第8週：2級模試＋復習</strong> — 「復習」メニューの間違えた問題をゼロにしてから本番へ</li></ol></div>' +
      '<div class="card"><h3>画面の使い方</h3><ul>' +
      '<li>クイズは1問ごとに即採点＋解説つき。間違えた問題は自動で「復習」に溜まります</li>' +
      '<li>計算ドリルは「もう1問」を押すたびに新しい数値で出題されます</li>' +
      '<li>模試はタイマー付き。中断せずに通しで解くのがおすすめです</li>' +
      '<li>進捗はこのブラウザに保存されます（ブラウザを変えると引き継がれません）</li></ul></div>' +
      '<p><a class="btn" href="#/course/c3">3級コースを始める →</a></p></div>');
  }

  /* ---------- コース（章一覧） ---------- */
  function vCourse(cid) {
    var c = COURSES.filter(function (x) { return x.id === cid; })[0];
    if (!c) return nav('#/home');
    var p = courseProgress(c);
    var rows = c.chapters.map(function (ch, i) {
      var read = !!state.lessons[ch.id];
      var q = state.quiz[ch.id];
      var qtxt = q ? 'クイズ最高 ' + q.best + '点' : 'クイズ未挑戦';
      var status = read && q && q.best >= 80 ? '<span class="chip done">修了</span>' : read ? '<span class="chip half">学習中</span>' : '<span class="chip">未着手</span>';
      return '<div class="chapter-row">' + status +
        '<div class="chapter-main"><a href="#/lesson/' + ch.id + '"><strong>' + esc(ch.title) + '</strong></a>' +
        '<span class="small muted">目安' + (ch.minutes || 20) + '分 ・ ' + qtxt + '</span></div>' +
        '<div class="chapter-actions"><a class="btn ghost" href="#/lesson/' + ch.id + '">講義</a>' +
        '<a class="btn ghost" href="#/quiz/' + ch.id + '">クイズ' + (ch.quiz ? '（' + ch.quiz.length + '問）' : '') + '</a></div></div>';
    }).join('');
    h('<div class="lesson-wrap">' + levelBadge(c.level) + '<h1>' + esc(c.title) + '</h1><p class="muted">' + esc(c.desc) + '</p>' +
      bar(p.pct) + '<p class="small muted">進捗 ' + p.pct + '%（読了' + p.read + '/' + p.total + '・クイズ80点以上 ' + p.quizDone + '/' + p.total + '）</p>' + rows + '</div>');
  }

  /* ---------- 講義 ---------- */
  function vLesson(chId) {
    var f = findChapter(chId);
    if (!f) return nav('#/home');
    var ch = f.ch, c = f.course;
    var secs = ch.sections.map(function (s) {
      return '<section><h2>' + esc(s.h) + '</h2>' + s.body + '</section>';
    }).join('');
    var kp = (ch.keyPoints || []).map(function (k) { return '<li>' + esc(k) + '</li>'; }).join('');
    var next = c.chapters[f.idx + 1];
    state.lessons[ch.id] = true;
    save();
    h('<div class="lesson-wrap"><p class="small"><a href="#/course/' + c.id + '">← ' + esc(c.level) + 'コース</a></p>' +
      '<h1>' + esc(ch.title) + '</h1>' + secs +
      (kp ? '<div class="keypoints"><h3>✅ この章の要点</h3><ul>' + kp + '</ul></div>' : '') +
      (ch.pitfall ? '<div class="pitfall"><h3>⚠️ つまずきポイント</h3>' + ch.pitfall + '</div>' : '') +
      '<div class="lesson-cta"><a class="btn" href="#/quiz/' + ch.id + '">この章のクイズに挑戦（' + ch.quiz.length + '問）→</a>' +
      (next ? '<a class="btn ghost" href="#/lesson/' + next.id + '">次の章へ</a>' : '') + '</div></div>');
  }

  /* ---------- クイズ共通ランナー ---------- */
  function startQuizSession(questions, opts) {
    quizSession = { qs: questions, i: 0, correct: 0, opts: opts, answered: false };
    renderQuizQ();
  }
  function renderQuizQ() {
    var s = quizSession;
    if (s.i >= s.qs.length) return renderQuizResult();
    var item = s.qs[s.i];
    var q = item.q;
    var choices = q.choices.map(function (cText, idx) {
      return '<button class="choice" data-i="' + idx + '">' + '<span class="choice-key">' + 'ABCD'.charAt(idx) + '</span>' + cText + '</button>';
    }).join('');
    h('<div class="quiz-wrap"><div class="quiz-head"><span>' + esc(s.opts.title) + '</span><span>' + (s.i + 1) + ' / ' + s.qs.length + '　正解 ' + s.correct + '</span></div>' +
      bar(Math.round(s.i / s.qs.length * 100), 'thin') +
      '<div class="qcard"><div class="qtext">' + q.q + '</div><div class="choices">' + choices + '</div>' +
      '<div id="feedback"></div></div></div>');
    document.querySelectorAll('.choice').forEach(function (btn) {
      btn.addEventListener('click', function () { answerQuiz(parseInt(btn.getAttribute('data-i'), 10)); });
    });
  }
  function answerQuiz(idx) {
    var s = quizSession;
    if (s.answered) return;
    s.answered = true;
    var item = s.qs[s.i], q = item.q;
    var ok = idx === q.answer;
    if (ok) s.correct++;
    recTag(q.tag, ok);
    // 復習リストの更新
    if (item.ref) {
      if (!ok) state.wrong[item.ref] = { ref: item.ref, t: Date.now() };
      else if (s.opts.isReview) delete state.wrong[item.ref];
    }
    save();
    document.querySelectorAll('.choice').forEach(function (btn, i) {
      btn.disabled = true;
      if (i === q.answer) btn.classList.add('correct');
      else if (i === idx) btn.classList.add('wrong');
    });
    var fb = document.getElementById('feedback');
    fb.innerHTML = '<div class="expl ' + (ok ? 'is-ok' : 'is-ng') + '"><strong>' + (ok ? '⭕ 正解！' : '❌ 不正解… 正解は ' + 'ABCD'.charAt(q.answer)) + '</strong>' +
      '<div class="expl-body">' + q.expl + '</div>' +
      (q.steps ? '<ol class="steps">' + q.steps.map(function (st) { return '<li>' + st + '</li>'; }).join('') + '</ol>' : '') +
      '</div><button class="btn" id="nextq">' + (s.i + 1 >= s.qs.length ? '結果を見る' : '次の問題 →') + '</button>';
    document.getElementById('nextq').addEventListener('click', function () {
      s.i++; s.answered = false; renderQuizQ();
    });
    document.getElementById('nextq').focus();
  }
  function renderQuizResult() {
    var s = quizSession;
    var score = Math.round(s.correct / s.qs.length * 100);
    if (s.opts.chapterId) {
      var rec = state.quiz[s.opts.chapterId] || { best: 0, attempts: 0 };
      rec.attempts++;
      rec.best = Math.max(rec.best, score);
      state.quiz[s.opts.chapterId] = rec;
      save();
    }
    var msg = score >= 80 ? '💮 合格レベル！この章はマスターです' : score >= 60 ? 'あと少し。間違えた問題の解説を読み直そう' : 'まず講義を読み直してから再挑戦しよう';
    h('<div class="quiz-wrap"><div class="result-card"><h1>' + score + '<span class="unit">点</span></h1>' +
      '<p>' + s.correct + ' / ' + s.qs.length + ' 問正解 — ' + msg + '</p>' +
      '<div class="lesson-cta">' +
      (s.opts.retryFn ? '<button class="btn" id="retry-quiz">もう一度挑戦</button>' : '') +
      (s.opts.backHash ? '<a class="btn ghost" href="' + s.opts.backHash + '">戻る</a>' : '') +
      '<a class="btn ghost" href="#/review">復習リストへ</a></div></div></div>');
    var retry = document.getElementById('retry-quiz');
    if (retry && s.opts.retryFn) {
      retry.addEventListener('click', function () { s.opts.retryFn(); });
    }
  }

  function vQuiz(chId) {
    var f = findChapter(chId);
    if (!f) return nav('#/home');
    var qs = f.ch.quiz.map(function (q, i) { return { q: q, ref: chId + ':' + i }; });
    startQuizSession(qs, {
      title: f.ch.title + ' 章末クイズ', chapterId: chId,
      backHash: '#/course/' + f.course.id,
      retryFn: function () { vQuiz(chId); }
    });
  }

  /* ---------- 復習 ---------- */
  function vReview() {
    var refs = Object.keys(state.wrong);
    if (!refs.length) {
      return h('<div class="lesson-wrap"><h1>復習</h1><div class="card center"><p>🎉 復習待ちの問題はありません。</p><p class="muted">クイズや模試で間違えた問題が自動でここに溜まり、正解すると消えていきます。</p><a class="btn" href="#/drills">計算ドリルへ</a></div></div>');
    }
    var qs = [];
    refs.forEach(function (ref) {
      var parts = ref.split(':');
      var f = findChapter(parts[0]);
      if (f && f.ch.quiz[parts[1]]) qs.push({ q: f.ch.quiz[parts[1]], ref: ref });
    });
    // 古い形式や存在しない参照を除去
    if (!qs.length) { state.wrong = {}; save(); return vReview(); }
    for (var j = qs.length - 1; j > 0; j--) { var k = Math.floor(Math.random() * (j + 1)); var t = qs[j]; qs[j] = qs[k]; qs[k] = t; }
    qs = qs.slice(0, 15);
    startQuizSession(qs, { title: '復習モード（間違えた問題）', isReview: true, backHash: '#/home', retryFn: vReview });
  }

  /* ---------- 計算ドリル ---------- */
  function vDrills() {
    var cards = DRILLS.map(function (d) {
      var st = state.drills[d.id] || { tries: 0, correct: 0 };
      var rate = st.tries ? Math.round(st.correct / st.tries * 100) : null;
      return '<a class="card" href="#/drill/' + d.id + '">' + levelBadge(d.level) + '<h3>' + esc(d.title) + '</h3><p class="muted">' + esc(d.desc) + '</p>' +
        '<p class="small muted">' + (rate === null ? 'まだ挑戦していません' : st.tries + '問挑戦 ・ 正答率 ' + rate + '%') + '</p></a>';
    }).join('');
    h('<div class="lesson-wrap"><h1>計算ドリル</h1><p class="muted">数値が毎回ランダムに変わる無限演習。答え合わせのあとに計算過程がステップ表示されます。検定の計算問題はパターンが決まっているので、「見た瞬間に手が動く」まで反復するのが合格の近道です。</p><div class="grid2">' + cards + '</div></div>');
  }
  function vDrill(id) {
    var d = DRILLS.filter(function (x) { return x.id === id; })[0];
    if (!d) return nav('#/drills');
    drillSession = { d: d };
    renderDrillProblem();
  }
  function renderDrillProblem() {
    var d = drillSession.d;
    var p;
    for (var attempt = 0; attempt < 5; attempt++) {
      try { p = d.gen(); break; } catch (e) { }
    }
    if (!p) return h('<div class="lesson-wrap"><p>問題の生成に失敗しました。<a href="#/drills">ドリル一覧へ</a></p></div>');
    drillSession.p = p;
    var st = state.drills[d.id] || { tries: 0, correct: 0 };
    var choices = p.choices.map(function (cText, idx) {
      return '<button class="choice" data-i="' + idx + '"><span class="choice-key">' + 'ABCD'.charAt(idx) + '</span>' + cText + '</button>';
    }).join('');
    h('<div class="quiz-wrap"><div class="quiz-head"><span>' + levelBadge(d.level) + ' ' + esc(d.title) + '</span><span>通算 ' + st.correct + '/' + st.tries + '</span></div>' +
      '<div class="qcard"><div class="qtext">' + p.q + '</div><div class="choices">' + choices + '</div><div id="feedback"></div></div>' +
      '<p class="small"><a href="#/drills">← ドリル一覧</a></p></div>');
    document.querySelectorAll('.choice').forEach(function (btn) {
      btn.addEventListener('click', function () { answerDrill(parseInt(btn.getAttribute('data-i'), 10)); });
    });
  }
  function answerDrill(idx) {
    var d = drillSession.d, p = drillSession.p;
    if (drillSession.done) return;
    drillSession.done = true;
    var ok = idx === p.answer;
    var st = state.drills[d.id] || { tries: 0, correct: 0 };
    st.tries++; if (ok) st.correct++;
    state.drills[d.id] = st;
    recTag('計算', ok);
    save();
    document.querySelectorAll('.choice').forEach(function (btn, i) {
      btn.disabled = true;
      if (i === p.answer) btn.classList.add('correct');
      else if (i === idx) btn.classList.add('wrong');
    });
    document.getElementById('feedback').innerHTML =
      '<div class="expl ' + (ok ? 'is-ok' : 'is-ng') + '"><strong>' + (ok ? '⭕ 正解！' : '❌ 不正解… 正解は ' + 'ABCD'.charAt(p.answer)) + '</strong>' +
      '<ol class="steps">' + p.steps.map(function (s2) { return '<li>' + s2 + '</li>'; }).join('') + '</ol></div>' +
      '<button class="btn" id="nextq">もう1問（数値が変わります）→</button>';
    var b = document.getElementById('nextq');
    b.addEventListener('click', function () { drillSession.done = false; renderDrillProblem(); });
    b.focus();
  }

  /* ---------- 模擬試験 ---------- */
  function vExams() {
    var cards = EXAMS.map(function (ex) {
      var results = state.exams.filter(function (r) { return r.examId === ex.id; });
      var best = results.length ? Math.max.apply(null, results.map(function (r) { return r.score; })) : null;
      return '<div class="card">' + levelBadge(ex.level) + '<h3>' + esc(ex.title) + '</h3><p class="muted">' + ex.note + '</p>' +
        '<p class="small muted">' + (best === null ? '未受験' : '自己ベスト ' + best + '点' + (best >= ex.pass ? '（合格ライン到達🎉）' : '')) + '</p>' +
        '<a class="btn" href="#/exam/' + ex.id + '">受験する（' + ex.timeMin + '分）</a></div>';
    }).join('');
    h('<div class="lesson-wrap"><h1>模擬試験</h1><p class="muted">本番と同じ問題数・配点・制限時間のタイマー付き模試です。時間を計って通しで解き、70点の合格ラインを体感してください。終了後は全問の解説と分野別の正答率が表示されます。</p><div class="grid2">' + cards + '</div></div>');
  }

  var examTimer = null;
  function stopExamTimer() { if (examTimer) { clearInterval(examTimer); examTimer = null; } examSession = null; }
  function vExam(id) {
    var ex = EXAMS.filter(function (x) { return x.id === id; })[0];
    if (!ex) return nav('#/exams');
    if (!examSession || examSession.ex.id !== id || examSession.finished) {
      examSession = { ex: ex, answers: new Array(ex.questions.length).fill(null), started: Date.now(), finished: false, cur: 0 };
      startExamTimer();
    }
    renderExam();
  }
  function startExamTimer() {
    if (examTimer) clearInterval(examTimer);
    examTimer = setInterval(function () {
      if (!examSession || examSession.finished) return stopExamTimer();
      var remain = examRemain();
      var el = document.getElementById('timer');
      if (el) {
        el.textContent = fmtTime(remain);
        el.classList.toggle('danger', remain < 300);
      }
      if (remain <= 0) finishExam();
    }, 1000);
  }
  function examRemain() {
    var s = examSession;
    return Math.max(0, s.ex.timeMin * 60 - Math.floor((Date.now() - s.started) / 1000));
  }
  function fmtTime(sec) {
    return Math.floor(sec / 60) + ':' + ('0' + sec % 60).slice(-2);
  }
  function renderExam() {
    var s = examSession, ex = s.ex;
    var q = ex.questions[s.cur];
    var gridBtns = ex.questions.map(function (qq, i) {
      var cls = i === s.cur ? 'cur' : s.answers[i] !== null ? 'filled' : '';
      return '<button class="gridbtn ' + cls + '" data-i="' + i + '">' + (i + 1) + '</button>';
    }).join('');
    var choices = q.choices.map(function (cText, idx) {
      return '<button class="choice ' + (s.answers[s.cur] === idx ? 'selected' : '') + '" data-i="' + idx + '"><span class="choice-key">' + 'ABCD'.charAt(idx) + '</span>' + cText + '</button>';
    }).join('');
    var answered = s.answers.filter(function (a) { return a !== null; }).length;
    h('<div class="exam-wrap"><div class="exam-head"><div>' + levelBadge(ex.level) + ' <strong>' + esc(ex.title) + '</strong></div>' +
      '<div class="exam-head-right"><span class="small muted">解答済 ' + answered + '/' + ex.questions.length + '</span><span id="timer" class="timer">' + fmtTime(examRemain()) + '</span>' +
      '<button class="btn danger-ghost" id="finish">採点する</button></div></div>' +
      '<div class="exam-grid">' + gridBtns + '</div>' +
      '<div class="qcard"><p class="small muted">問' + (s.cur + 1) + '（' + esc(q.part) + '問題・' + q.points + '点）</p>' +
      '<div class="qtext">' + q.q + '</div><div class="choices">' + choices + '</div>' +
      '<div class="lesson-cta">' +
      (s.cur > 0 ? '<button class="btn ghost" id="prev">← 前の問題</button>' : '') +
      (s.cur < ex.questions.length - 1 ? '<button class="btn" id="next">次の問題 →</button>' : '<button class="btn" id="finish2">採点する</button>') +
      '</div></div></div>');
    document.querySelectorAll('.gridbtn').forEach(function (b) {
      b.addEventListener('click', function () { s.cur = parseInt(b.getAttribute('data-i'), 10); renderExam(); });
    });
    document.querySelectorAll('.choice').forEach(function (b) {
      b.addEventListener('click', function () {
        s.answers[s.cur] = parseInt(b.getAttribute('data-i'), 10);
        if (s.cur < ex.questions.length - 1) s.cur++;
        renderExam();
      });
    });
    var pv = document.getElementById('prev'); if (pv) pv.addEventListener('click', function () { s.cur--; renderExam(); });
    var nx = document.getElementById('next'); if (nx) nx.addEventListener('click', function () { s.cur++; renderExam(); });
    ['finish', 'finish2'].forEach(function (fid) {
      var el = document.getElementById(fid);
      if (el) el.addEventListener('click', function () {
        var un = s.answers.filter(function (a) { return a === null; }).length;
        if (un > 0 && !confirm('未解答が' + un + '問あります。採点しますか？')) return;
        finishExam();
      });
    });
  }
  function finishExam() {
    var s = examSession, ex = s.ex;
    if (s.finished) return;
    s.finished = true;
    stopExamTimerOnly();
    var score = 0, byTag = {};
    ex.questions.forEach(function (q, i) {
      var ok = s.answers[i] === q.answer;
      if (ok) score += q.points;
      var t = byTag[q.tag] || { c: 0, w: 0 };
      ok ? t.c++ : t.w++;
      byTag[q.tag] = t;
      recTag(q.tag, ok);
    });
    state.exams.push({ examId: ex.id, title: ex.title, score: score, pass: ex.pass, date: todayStr() });
    save();
    var pass = score >= ex.pass;
    var tagRows = Object.keys(byTag).map(function (tag) {
      var t = byTag[tag], total = t.c + t.w, rate = Math.round(t.c / total * 100);
      return '<tr><td>' + esc(tag) + '</td><td>' + t.c + '/' + total + '</td><td>' + bar(rate, 'thin') + '</td></tr>';
    }).join('');
    var review = ex.questions.map(function (q, i) {
      var ok = s.answers[i] === q.answer;
      var your = s.answers[i] === null ? '未解答' : 'ABCD'.charAt(s.answers[i]);
      return '<details class="rev ' + (ok ? 'rev-ok' : 'rev-ng') + '"><summary>' + (ok ? '⭕' : '❌') + ' 問' + (i + 1) + '（' + q.points + '点・' + esc(q.tag) + '）あなた：' + your + '　正解：' + 'ABCD'.charAt(q.answer) + '</summary>' +
        '<div class="qtext">' + q.q + '</div><ul>' + q.choices.map(function (c2, j2) {
          return '<li' + (j2 === q.answer ? ' class="ok"' : (j2 === s.answers[i] ? ' class="ng"' : '')) + '>' + 'ABCD'.charAt(j2) + '：' + c2 + '</li>';
        }).join('') + '</ul><div class="expl is-ok">' + q.expl + '</div></details>';
    }).join('');
    h('<div class="lesson-wrap"><div class="result-card ' + (pass ? 'passed' : '') + '">' +
      '<p class="small muted">' + esc(ex.title) + '</p><h1>' + score + '<span class="unit">点</span></h1>' +
      '<p><strong class="' + (pass ? 'ok' : 'ng') + '">' + (pass ? '🎉 合格ライン（' + ex.pass + '点）到達！' : '合格ラインまであと' + (ex.pass - score) + '点') + '</strong></p></div>' +
      '<h2>分野別の成績</h2><table class="tagtable"><thead><tr><th>分野</th><th>正解</th><th>正答率</th></tr></thead><tbody>' + tagRows + '</tbody></table>' +
      '<h2>全問題の解説</h2>' + review +
      '<div class="lesson-cta"><a class="btn" href="#/exams">模試一覧へ</a><a class="btn ghost" href="#/home">ホームへ</a></div></div>');
    examSession = null;
  }
  function stopExamTimerOnly() { if (examTimer) { clearInterval(examTimer); examTimer = null; } }

  /* ---------- 資料集 ---------- */
  function vReference() {
    var r = REF.rates;
    function pct(x) { return (x * 100).toFixed(3).replace(/0+$/, '').replace(/\.$/, '') + '%'; }
    var healthRows = REF.healthGrades.map(function (g) {
      return '<tr><td>' + g[0] + '</td><td>' + REF.fmt(g[1]) + '円</td><td>' + REF.fmt(g[2]) + '円以上 ' + (g[3] === Infinity ? '—' : REF.fmt(g[3]) + '円未満') + '</td></tr>';
    }).join('');
    var pensionRows = REF.pensionGrades.map(function (g) {
      return '<tr><td>' + g[0] + '</td><td>' + REF.fmt(g[1]) + '円</td><td>' + (g[2] === 0 ? '88,000円未満も含む' : REF.fmt(g[2]) + '円以上') + ' ' + (g[3] === Infinity ? '（上限）' : REF.fmt(g[3]) + '円未満') + '</td></tr>';
    }).join('');
    h('<div class="lesson-wrap"><h1>資料集（' + esc(r.yearLabel) + '）</h1>' +
      '<p class="muted">2級の本試験では、こうした料率表・税額表が「資料集」として配布されます。数値の暗記より「どの表をどう引くか」を身につけましょう。料率は毎年改定されるため、受験時は必ず受験年度の値を確認してください。</p>' +
      '<div class="card"><h3>社会保険・労働保険の料率</h3><table><thead><tr><th>保険</th><th>全体料率</th><th>被保険者負担</th><th>備考</th></tr></thead><tbody>' +
      '<tr><td>健康保険（協会けんぽ・東京）</td><td>' + pct(r.health) + '</td><td>' + pct(r.healthHalf) + '</td><td>労使折半・都道府県ごとに異なる</td></tr>' +
      '<tr><td>介護保険</td><td>' + pct(r.care) + '</td><td>' + pct(r.careHalf) + '</td><td>40〜64歳（第2号被保険者）のみ</td></tr>' +
      '<tr><td>厚生年金保険</td><td>' + pct(r.pension) + '</td><td>' + pct(r.pensionHalf) + '</td><td>労使折半・全国一律（固定）</td></tr>' +
      '<tr><td>子ども・子育て支援金</td><td>' + pct(r.kosodate) + '</td><td>' + pct(r.kosodateHalf) + '</td><td>2026年4月分から新設・労使折半</td></tr>' +
      '<tr><td>雇用保険（一般の事業）</td><td>13.5/1000</td><td>5/1000</td><td>標準報酬ではなく賃金総額に乗じる</td></tr>' +
      '<tr><td>労災保険</td><td>業種別</td><td>なし</td><td>全額事業主負担</td></tr>' +
      '</tbody></table></div>' +
      '<div class="card"><h3>端数処理のルール</h3><table><thead><tr><th>対象</th><th>処理</th></tr></thead><tbody>' +
      '<tr><td>社会保険料・雇用保険料の被保険者負担分</td><td><strong>50銭以下切捨て・50銭超切上げ</strong></td></tr>' +
      '<tr><td>1時間あたり賃金・割増賃金の1円未満</td><td><strong>50銭未満切捨て・50銭以上切上げ</strong>（四捨五入）</td></tr>' +
      '<tr><td>1か月の時間外労働時間の合計</td><td>30分未満切捨て・30分以上切上げ（合計のみ可）</td></tr>' +
      '<tr><td>標準賞与額</td><td>1,000円未満切捨て（健保は年度累計573万円・厚年は1回150万円が上限）</td></tr>' +
      '</tbody></table><p class="small muted">「以下」と「未満」の違いがそのまま出題されます。ちょうど50銭のとき：保険料は切捨て、割増賃金は切上げ。</p></div>' +
      '<div class="card"><h3>割増賃金率</h3><table><thead><tr><th>種類</th><th>率</th></tr></thead><tbody>' +
      '<tr><td>時間外労働（法定超）</td><td>1.25（月60時間超の部分は1.5）</td></tr>' +
      '<tr><td>法定休日労働</td><td>1.35</td></tr>' +
      '<tr><td>深夜労働（22時〜翌5時）</td><td>＋0.25加算</td></tr>' +
      '<tr><td>時間外＋深夜</td><td>1.5</td></tr><tr><td>法定休日＋深夜</td><td>1.6</td></tr>' +
      '</tbody></table></div>' +
      '<div class="card"><h3>健康保険 標準報酬月額表（第1〜50級）</h3><div class="scrolly"><table><thead><tr><th>等級</th><th>標準報酬月額</th><th>報酬月額の範囲</th></tr></thead><tbody>' + healthRows + '</tbody></table></div></div>' +
      '<div class="card"><h3>厚生年金 標準報酬月額表（第1〜32級）</h3><div class="scrolly"><table><thead><tr><th>等級</th><th>標準報酬月額</th><th>報酬月額の範囲</th></tr></thead><tbody>' + pensionRows + '</tbody></table></div></div>' +
      '<div class="card"><h3>源泉徴収税額表について</h3><p>毎月の給与の所得税は「源泉徴収税額表（月額表）」で求めます。<strong>社会保険料控除後の給与等の金額</strong>の行と、<strong>扶養親族等の数</strong>（甲欄）の列が交差する金額が税額です。扶養控除等申告書の提出がない人は乙欄（高い税額）になります。</p><p class="small muted">本サイトの計算ドリルでは、令和8年分の控除体系（基礎控除58万円・給与所得控除の最低保障65万円）をもとにした学習用の簡易税額表を使用しています。実務・本試験では国税庁の「令和8年分 源泉徴収税額表」を使用してください。</p></div>' +
      '</div>');
  }

  /* ---------- 起動 ---------- */
  route();
})();
