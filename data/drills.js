// 計算ドリル：数値をランダム生成して無限に反復練習できる演習エンジン
// 各ドリルの gen() は { q, choices, answer, steps } を返す
window.DRILLS = (function () {
  var R = window.REF;
  var fmt = R.fmt;

  function rint(min, max) { return Math.floor(Math.random() * (max - min + 1)) + min; }
  function pick(arr) { return arr[rint(0, arr.length - 1)]; }
  function yen(n) { return fmt(n) + '円'; }

  // 正解＋誤答候補から重複のない選択肢を作る
  function buildChoices(correct, distractors, count, format) {
    format = format || yen;
    var vals = [correct];
    for (var i = 0; i < distractors.length && vals.length < count; i++) {
      var d = distractors[i];
      if (d > 0 && vals.indexOf(d) === -1) vals.push(d);
    }
    var bump = 1;
    while (vals.length < count) {
      var alt = correct + bump * pick([10, 50, 100, 500]);
      if (alt > 0 && vals.indexOf(alt) === -1) vals.push(alt);
      bump = bump > 0 ? -bump : -bump + 1;
    }
    // シャッフル
    for (var j = vals.length - 1; j > 0; j--) {
      var k = rint(0, j);
      var t = vals[j]; vals[j] = vals[k]; vals[k] = t;
    }
    return { choices: vals.map(format), answer: vals.indexOf(correct) };
  }

  function minutesToStr(m) {
    var h = Math.floor(m / 60), mm = m % 60;
    return h + '時間' + (mm > 0 ? ('0' + mm).slice(-2) + '分' : '00分');
  }

  // 共通：月平均所定労働時間のセットアップ
  function workTimeSetup() {
    var days = pick([240, 246, 252, 258, 264]);
    var hours = 8;
    var monthly = days * hours / 12; // 160〜176（すべて整数）
    return { days: days, hours: hours, monthly: monthly };
  }

  var drills = [];

  // 1. 時間外労働時間の集計（時間の60進法計算＋端数処理）
  drills.push({
    id: 'd-time', title: '時間外労働時間の集計', level: '3級・2級', choicesCount: 3,
    desc: '時間の足し算（60進法）と1か月合計の端数処理。給与計算のいちばん最初のつまずきポイント',
    gen: function () {
      var n = rint(4, 5);
      var mins = [], rows = [];
      var dayNo = rint(2, 5);
      for (var i = 0; i < n; i++) {
        var m = rint(3, 9) * 25 + pick([0, 5, 10, 20]); // 75〜245分程度
        mins.push(m);
        rows.push('<li>' + rint(4, 27) + '日：時間外 ' + minutesToStr(m) + '</li>');
        dayNo += rint(2, 5);
      }
      var total = mins.reduce(function (a, b) { return a + b; }, 0);
      var rem = total % 60;
      var rounded = rem === 0 ? total : (rem < 30 ? total - rem : total + (60 - rem));
      var q = '<p>ある社員の1か月の時間外労働は次のとおりであった。会社は1か月の時間外労働時間の合計に「30分未満切捨て・30分以上切上げ」の端数処理を適用している。割増賃金の計算に用いる時間外労働時間として正しいものはどれか。</p><ul>' + rows.join('') + '</ul>';
      var wrong1 = rem === 0 ? total + 30 : (rem < 30 ? total + (60 - rem) : total - rem); // 逆方向の処理
      var wrong2 = total; // 端数処理せず
      if (wrong2 === rounded) wrong2 = total + 60;
      var b = buildChoices(rounded, [wrong1, wrong2], 3, function (m2) { return minutesToStr(m2); });
      return {
        q: q, choices: b.choices, answer: b.answer,
        steps: [
          '時間はまず「分」に直すか、時間と分を分けて足す（60進法に注意）',
          '合計 ＝ ' + minutesToStr(total),
          '端数処理：合計の' + rem + '分は' + (rem === 0 ? '端数なし' : (rem < 30 ? '30分未満なので切捨て' : '30分以上なので切上げ')),
          '答え ＝ ' + minutesToStr(rounded),
          '※端数処理は「1か月の合計」にのみ認められる。日々の切捨ては労基法違反'
        ]
      };
    }
  });

  // 2. 1時間あたり賃金額
  drills.push({
    id: 'd-hourly', title: '1時間あたり賃金額の計算', level: '3級・2級', choicesCount: 3,
    desc: '割増賃金の土台。除外できる賃金（通勤手当・家族手当等）の判定がカギ',
    gen: function () {
      var w = workTimeSetup();
      var hourlyTarget = rint(13, 25) * 100; // 1,300〜2,500円
      var yakushoku = pick([0, 10000, 20000, 30000]);
      var base = hourlyTarget * w.monthly - yakushoku;
      var commute = pick([8000, 10000, 12000, 15000]);
      var family = pick([0, 10000, 15000]);
      var included = base + yakushoku;
      var correct = R.roundHalfUp(included / w.monthly);
      var q = '<p>次の条件の社員の「1時間あたりの賃金額」として正しいものはどれか（1円未満は50銭未満切捨て・50銭以上切上げ）。</p><ul>' +
        '<li>年間所定労働日数：' + w.days + '日、1日の所定労働時間：8時間</li>' +
        '<li>基本給：' + yen(base) + '</li>' +
        (yakushoku ? '<li>役職手当：' + yen(yakushoku) + '</li>' : '') +
        '<li>通勤手当：' + yen(commute) + '（公共交通機関の定期代・実費）</li>' +
        (family ? '<li>家族手当：' + yen(family) + '（扶養家族数に応じて支給）</li>' : '') + '</ul>';
      var wrongAll = R.roundHalfUp((included + commute + family) / w.monthly);
      var wrongBase = R.roundHalfUp(base / w.monthly);
      var distr = [wrongAll];
      if (yakushoku) distr.push(wrongBase);
      var b = buildChoices(correct, distr, 3);
      return {
        q: q, choices: b.choices, answer: b.answer,
        steps: [
          '月平均所定労働時間 ＝ ' + w.days + '日 × 8時間 ÷ 12か月 ＝ ' + w.monthly + '時間',
          '割増賃金の基礎から除外できる賃金：通勤手当' + (family ? '・家族手当（扶養数に応じた支給）' : '') + 'は除外する。役職手当は除外できない',
          '算入する賃金 ＝ ' + (yakushoku ? '基本給 ' + yen(base) + ' ＋ 役職手当 ' + yen(yakushoku) + ' ＝ ' : '基本給 ') + yen(included),
          yen(included) + ' ÷ ' + w.monthly + '時間 ＝ ' + yen(correct)
        ]
      };
    }
  });

  // 3. 割増賃金の計算
  drills.push({
    id: 'd-overtime', title: '割増賃金の計算', level: '3級・2級', choicesCount: 3,
    desc: '時間外1.25・深夜＋0.25・法定休日1.35。率の使い分けを体で覚える',
    gen: function () {
      var w = workTimeSetup();
      var hourly = rint(14, 24) * 100;
      var base = hourly * w.monthly;
      var otH = rint(6, 14);
      var otM = pick([0, 30]);
      var ot = otH + otM / 60;
      var late = pick([0, 0, 2, 3]); // 深夜に及んだ時間外（時間外＋深夜=1.5）
      var correct = R.roundHalfUp(hourly * 1.25 * ot) + (late ? R.roundHalfUp(hourly * 1.5 * late) : 0);
      var q = '<p>次の条件の社員の当月の割増賃金の合計額として正しいものはどれか（割増賃金の1円未満は50銭未満切捨て・50銭以上切上げ）。</p><ul>' +
        '<li>基本給（月給）：' + yen(base) + '</li>' +
        '<li>年間所定労働日数：' + w.days + '日、1日の所定労働時間：8時間</li>' +
        '<li>時間外労働（深夜に及ばないもの）：' + otH + '時間' + (otM ? '30分' : '') + '</li>' +
        (late ? '<li>時間外労働のうち深夜（22時〜翌5時）に及んだ時間：' + late + '時間</li>' : '') +
        '<li>法定休日労働・月60時間超の時間外はない</li></ul>';
      var wrongNoLate = R.roundHalfUp(hourly * 1.25 * (ot + late)); // 深夜加算忘れ
      var wrongNoPremium = R.roundHalfUp(hourly * 1.0 * ot) + (late ? R.roundHalfUp(hourly * 1.25 * late) : 0); // 割増忘れ
      var wrong135 = R.roundHalfUp(hourly * 1.35 * ot) + (late ? R.roundHalfUp(hourly * 1.6 * late) : 0); // 休日率と混同
      var b = buildChoices(correct, late ? [wrongNoLate, wrong135] : [wrongNoPremium, wrong135], 3);
      var steps = [
        '月平均所定労働時間 ＝ ' + w.days + ' × 8 ÷ 12 ＝ ' + w.monthly + '時間',
        '1時間あたり賃金 ＝ ' + yen(base) + ' ÷ ' + w.monthly + ' ＝ ' + yen(hourly),
        '時間外（1.25）：' + yen(hourly) + ' × 1.25 × ' + ot + '時間 ＝ ' + yen(R.roundHalfUp(hourly * 1.25 * ot))
      ];
      if (late) steps.push('時間外＋深夜（1.25＋0.25＝1.5）：' + yen(hourly) + ' × 1.5 × ' + late + '時間 ＝ ' + yen(R.roundHalfUp(hourly * 1.5 * late)));
      steps.push('合計 ＝ ' + yen(correct));
      return { q: q, choices: b.choices, answer: b.answer, steps: steps };
    }
  });

  // 4. 雇用保険料の計算
  drills.push({
    id: 'd-empins', title: '雇用保険料の計算', level: '3級・2級', choicesCount: 3,
    desc: '標準報酬ではなく「毎月の賃金総額」に料率を乗じる。通勤手当も含む点に注意',
    gen: function () {
      var base = rint(20, 40) * 10000 + pick([0, 3000, 5000, 8000]);
      var ot = rint(1, 4) * 5000 + pick([0, 1250, 2500]);
      var commute = pick([6000, 9000, 12000, 15000]);
      var total = base + ot + commute;
      var raw = total * R.rates.empIns;
      var correct = R.round50(raw);
      var q = '<p>次の給与を支給する社員（一般の事業）の雇用保険料（被保険者負担分）として正しいものはどれか。雇用保険料率（被保険者負担）は5/1000、被保険者負担分の端数は50銭以下切捨て・50銭超切上げとする。</p><ul>' +
        '<li>基本給：' + yen(base) + '</li>' +
        '<li>時間外手当：' + yen(ot) + '</li>' +
        '<li>通勤手当：' + yen(commute) + '</li></ul>';
      var wrongNoCommute = R.round50((base + ot) * R.rates.empIns);
      var wrongEmployer = R.round50(total * R.rates.empInsEmployer);
      var b = buildChoices(correct, [wrongNoCommute, wrongEmployer], 3);
      return {
        q: q, choices: b.choices, answer: b.answer,
        steps: [
          '雇用保険料は社会保険（健保・厚年）と違い、標準報酬月額ではなく毎月の賃金総額に料率を乗じる',
          '賃金総額には通勤手当も含む：' + yen(base) + ' ＋ ' + yen(ot) + ' ＋ ' + yen(commute) + ' ＝ ' + yen(total),
          yen(total) + ' × 5/1000 ＝ ' + fmt(Math.round(raw * 100) / 100) + '円',
          '端数処理（50銭以下切捨て・50銭超切上げ）→ ' + yen(correct)
        ]
      };
    }
  });

  // 5. 健康保険・厚生年金保険料の計算
  drills.push({
    id: 'd-shaho', title: '健康保険・厚生年金保険料の計算', level: '3級・2級', choicesCount: 3,
    desc: '標準報酬月額×料率÷2。介護保険（40〜64歳）の該当判定も含む',
    gen: function () {
      var g = R.healthGrades[rint(16, 29)]; // 20万〜50万あたり
      var smr = g[1];
      var age = pick([28, 33, 38, 42, 45, 52]);
      var hasCare = age >= 40;
      var hRate = hasCare ? R.rates.healthHalf + R.rates.careHalf : R.rates.healthHalf;
      var health = R.round50(smr * hRate);
      var pension = R.round50(smr * R.rates.pensionHalf);
      var correct = health + pension;
      var pg = R.findPensionGrade(smr);
      var q = '<p>標準報酬月額' + yen(smr) + '・' + age + '歳の社員について、給与から控除する健康保険料（介護保険料を含む）と厚生年金保険料の合計額として正しいものはどれか。</p>' +
        '<ul><li>健康保険料率（協会けんぽ・東京）：9.85%（被保険者負担 4.925%）</li>' +
        '<li>介護保険料率：1.62%（被保険者負担 0.81%）※40〜64歳のみ</li>' +
        '<li>厚生年金保険料率：18.3%（被保険者負担 9.15%）</li>' +
        '<li>厚生年金の標準報酬月額：' + yen(pg[1]) + '（第' + pg[0] + '級）</li>' +
        '<li>端数は各保険料ごとに50銭以下切捨て・50銭超切上げ</li></ul>';
      var wrongCare = hasCare ? R.round50(smr * R.rates.healthHalf) + pension : R.round50(smr * (R.rates.healthHalf + R.rates.careHalf)) + pension; // 介護の判定誤り
      var wrongFull = R.round50(smr * (hasCare ? R.rates.health + R.rates.care : R.rates.health)) + R.round50(smr * R.rates.pension); // 折半忘れ
      var b = buildChoices(correct, [wrongCare, wrongFull], 3);
      return {
        q: q, choices: b.choices, answer: b.answer,
        steps: [
          age + '歳 → 介護保険第2号被保険者に' + (hasCare ? '該当（40〜64歳）。健康保険料率に介護分を加える' : '非該当（40歳未満）。介護保険料は控除しない'),
          '健康保険料' + (hasCare ? '（介護含む）＝ ' + yen(smr) + ' × ' + (hRate * 100).toFixed(3).replace(/0+$/, '').replace(/\.$/, '') + '% ＝ ' + yen(health) : ' ＝ ' + yen(smr) + ' × 4.925% ＝ ' + yen(health)),
          '厚生年金保険料 ＝ ' + yen(pg[1]) + ' × 9.15% ＝ ' + yen(pension),
          '合計 ＝ ' + yen(correct),
          '※保険料は労使折半。給与から控除するのは被保険者負担分（半分）だけ'
        ]
      };
    }
  });

  // 6. 定時決定（標準報酬月額の決定）
  drills.push({
    id: 'd-teiji', title: '定時決定（4・5・6月の平均）', level: '3級・2級', choicesCount: 3,
    desc: '4〜6月の報酬平均から新しい標準報酬月額を決定。通勤手当を含める点に注意',
    gen: function () {
      var g = R.healthGrades[rint(17, 27)];
      var target = g[1] + rint(-8, 8) * 1000;
      var commute = pick([6000, 10000, 12000]);
      var v1 = target + rint(-6, 6) * 1000;
      var v2 = target + rint(-6, 6) * 1000;
      var v3 = Math.round(target * 3 - v1 - v2);
      var avg = Math.floor((v1 + v2 + v3) / 3);
      var ng = R.findHealthGrade(avg);
      var correct = ng[1];
      var q = '<p>次の社員の定時決定により、9月からの（健康保険の）標準報酬月額はいくらになるか。4・5・6月とも支払基礎日数は17日以上ある。金額はいずれも通勤手当を含まない基本給等の合計であり、これとは別に毎月通勤手当' + yen(commute) + 'が支給されている。</p>' +
        '<ul><li>4月：' + yen(v1 - commute) + '</li><li>5月：' + yen(v2 - commute) + '</li><li>6月：' + yen(v3 - commute) + '</li></ul>' +
        '<p>標準報酬月額表（抜粋）：</p><table><thead><tr><th>標準報酬月額</th><th>報酬月額の範囲</th></tr></thead><tbody>' +
        [R.healthGrades[ng[0] - 2], ng, R.healthGrades[ng[0]]].map(function (row) {
          return '<tr><td>' + yen(row[1]) + '</td><td>' + fmt(row[2]) + '円以上 ' + (row[3] === Infinity ? '—' : fmt(row[3]) + '円未満') + '</td></tr>';
        }).join('') + '</tbody></table>';
      var avgNoCommute = Math.floor((v1 + v2 + v3 - commute * 3) / 3);
      var wrongNoCommute = R.findHealthGrade(avgNoCommute)[1];
      var wrongRaw = R.healthGrades[ng[0]][1]; // 1等級上
      var b = buildChoices(correct, [wrongNoCommute, wrongRaw], 3);
      return {
        q: q, choices: b.choices, answer: b.answer,
        steps: [
          '定時決定は4・5・6月に「実際に支払われた報酬」の平均で決める。通勤手当も報酬に含む',
          '4月 ' + yen(v1) + '、5月 ' + yen(v2) + '、6月 ' + yen(v3) + '（各月＝基本給等＋通勤手当' + yen(commute) + '）',
          '平均 ＝ (' + fmt(v1) + ' ＋ ' + fmt(v2) + ' ＋ ' + fmt(v3) + ') ÷ 3 ＝ ' + yen(avg),
          '標準報酬月額表にあてはめて → ' + yen(correct) + '（9月から翌年8月まで適用）'
        ]
      };
    }
  });

  // 7. 源泉所得税（税額表の引き方）
  drills.push({
    id: 'd-tax', title: '源泉所得税の計算（税額表の引き方）', level: '3級・2級', choicesCount: 3,
    desc: '課税対象額の算出→月額表（甲欄）の引き方。非課税通勤手当の処理がカギ',
    gen: function () {
      var base = rint(22, 38) * 10000;
      var ot = rint(0, 5) * 5000;
      var commute = pick([8000, 10000, 12000]);
      var fuyo = rint(0, 2);
      var total = base + ot + commute;
      var shaho = R.round50((base + ot) * 0.1483) + R.round50(total * 0.005); // 概算の社会保険料（問題文で金額として提示）
      var kazei = total - commute - shaho;
      var rows = R.taxExcerpt(kazei, 3);
      var row = null;
      for (var i = 0; i < rows.length; i++) if (kazei >= rows[i].lo && kazei < rows[i].hi) row = rows[i];
      if (!row) row = rows[1];
      var correct = row.taxes[fuyo];
      var table = '<table><thead><tr><th rowspan="2">社会保険料控除後の<br>給与等の金額</th><th colspan="3">扶養親族等の数（甲欄）</th></tr><tr><th>0人</th><th>1人</th><th>2人</th></tr></thead><tbody>' +
        rows.map(function (r2) {
          return '<tr><td>' + fmt(r2.lo) + '円以上 ' + fmt(r2.hi) + '円未満</td><td>' + fmt(r2.taxes[0]) + '円</td><td>' + fmt(r2.taxes[1]) + '円</td><td>' + fmt(r2.taxes[2]) + '円</td></tr>';
        }).join('') + '</tbody></table>';
      var q = '<p>次の社員（扶養控除等申告書を提出済み・扶養親族等の数' + fuyo + '人）の給与から源泉徴収する所得税額として正しいものはどれか。下の税額表（学習用抜粋）を用いること。</p><ul>' +
        '<li>基本給：' + yen(base) + '</li>' +
        (ot ? '<li>時間外手当：' + yen(ot) + '</li>' : '') +
        '<li>通勤手当：' + yen(commute) + '（公共交通機関・非課税限度額内）</li>' +
        '<li>社会保険料（健保・厚年・雇用保険）の合計：' + yen(shaho) + '</li></ul>' + table;
      var wrongFuyo = row.taxes[fuyo + 1 !== undefined && fuyo < 2 ? fuyo + 1 : fuyo - 1];
      var kazeiWrong = total - shaho; // 通勤手当を課税に含めた
      var rowW = null;
      var rowsW = R.taxExcerpt(kazeiWrong, 3);
      for (var j = 0; j < rowsW.length; j++) if (kazeiWrong >= rowsW[j].lo && kazeiWrong < rowsW[j].hi) rowW = rowsW[j];
      var wrongCommute = rowW ? rowW.taxes[fuyo] : correct + 500;
      var b = buildChoices(correct, [wrongFuyo, wrongCommute], 3);
      return {
        q: q, choices: b.choices, answer: b.answer,
        steps: [
          '課税対象になる支給額 ＝ 総支給から非課税の通勤手当を除く ＝ ' + yen(base + ot),
          '社会保険料控除後の給与等の金額 ＝ ' + yen(base + ot) + ' − ' + yen(shaho) + ' ＝ ' + yen(kazei),
          '税額表の「' + fmt(row.lo) + '円以上 ' + fmt(row.hi) + '円未満」の行、扶養親族等の数' + fuyo + '人の列 → ' + yen(correct),
          '※扶養控除等申告書の提出があるので甲欄。未提出なら乙欄（税額が高い）'
        ]
      };
    }
  });

  // 8. 手取り額の計算（総合）
  drills.push({
    id: 'd-net', title: '手取り額の計算（総合演習）', level: '3級・2級', choicesCount: 3,
    desc: '総支給→社会保険料→課税対象→税→手取り。給与計算の全工程を通しで',
    gen: function () {
      var g = R.healthGrades[rint(18, 25)];
      var smr = g[1];
      var base = smr + rint(-5, 5) * 1000;
      var commute = pick([8000, 10000, 12000]);
      var age = pick([25, 30, 44]);
      var hasCare = age >= 40;
      var total = base + commute;
      var health = R.round50(smr * (hasCare ? R.rates.healthHalf + R.rates.careHalf : R.rates.healthHalf));
      var pension = R.round50(R.findPensionGrade(smr)[1] * R.rates.pensionHalf);
      var emp = R.round50(total * R.rates.empIns);
      var shaho = health + pension + emp;
      var kazei = base - health - pension - emp;
      var tax = R.simpleTax(kazei, 0);
      var juminzei = rint(8, 18) * 1000;
      var correct = total - shaho - tax - juminzei;
      var q = '<p>次の社員（' + age + '歳・扶養親族等の数0人）の手取り額（差引支給額）として正しいものはどれか。</p><ul>' +
        '<li>基本給：' + yen(base) + '、通勤手当：' + yen(commute) + '（非課税）</li>' +
        '<li>標準報酬月額：' + yen(smr) + '</li>' +
        '<li>健康保険料' + (hasCare ? '（介護保険料含む）' : '') + '：' + yen(health) + '、厚生年金保険料：' + yen(pension) + '</li>' +
        '<li>雇用保険料：' + yen(emp) + '</li>' +
        '<li>所得税：' + yen(tax) + '、住民税：' + yen(juminzei) + '</li></ul>';
      var wrongNoCommute = correct - commute;
      var wrongNoJumin = correct + juminzei;
      var b = buildChoices(correct, [wrongNoCommute, wrongNoJumin], 3);
      return {
        q: q, choices: b.choices, answer: b.answer,
        steps: [
          '総支給額 ＝ ' + yen(base) + ' ＋ ' + yen(commute) + ' ＝ ' + yen(total),
          '社会保険料合計 ＝ ' + yen(health) + ' ＋ ' + yen(pension) + ' ＋ ' + yen(emp) + ' ＝ ' + yen(shaho),
          '控除合計 ＝ 社会保険料 ' + yen(shaho) + ' ＋ 所得税 ' + yen(tax) + ' ＋ 住民税 ' + yen(juminzei),
          '手取り ＝ ' + yen(total) + ' − ' + yen(shaho + tax + juminzei) + ' ＝ ' + yen(correct)
        ]
      };
    }
  });

  // 9. 賞与の控除額計算（2級）
  drills.push({
    id: 'd-bonus', title: '賞与の社会保険料・税の計算', level: '2級', choicesCount: 4,
    desc: '標準賞与額（1,000円未満切捨て）×料率。雇用保険は賞与総額に。所得税は率を乗じる',
    gen: function () {
      var bonus = rint(30, 90) * 10000 + pick([0, 500, 800]);
      var stdBonus = Math.floor(bonus / 1000) * 1000;
      var age = pick([30, 45]);
      var hasCare = age >= 40;
      var hRate = hasCare ? R.rates.healthHalf + R.rates.careHalf : R.rates.healthHalf;
      var health = R.round50(stdBonus * hRate);
      var pension = R.round50(stdBonus * R.rates.pensionHalf);
      var emp = R.round50(bonus * R.rates.empIns);
      var taxRate = pick([0.02042, 0.04084, 0.06126]);
      var shahoTotal = health + pension + emp;
      var tax = Math.floor((bonus - shahoTotal) * taxRate);
      var correct = health + pension + emp + tax;
      var q = '<p>次の社員（' + age + '歳）に支給する賞与' + yen(bonus) + 'から控除する社会保険料・雇用保険料・所得税の合計額として正しいものはどれか。</p><ul>' +
        '<li>標準賞与額：1,000円未満切捨て（上限には達していない）</li>' +
        '<li>健康保険料率（被保険者負担）：4.925%' + (hasCare ? '＋介護保険0.81%' : '（40歳未満のため介護保険なし）') + '</li>' +
        '<li>厚生年金保険料率（被保険者負担）：9.15%</li>' +
        '<li>雇用保険料率（被保険者負担）：5/1000（賞与の総額に乗じる）</li>' +
        '<li>賞与に対する源泉徴収税率：' + (taxRate * 100).toFixed(3) + '%（社会保険料等控除後の賞与額に乗じ、1円未満切捨て）</li>' +
        '<li>保険料の被保険者負担分の端数：50銭以下切捨て・50銭超切上げ</li></ul>';
      var wrongNoStd = R.round50(bonus * hRate) + R.round50(bonus * R.rates.pensionHalf) + emp + tax; // 標準賞与額に丸めない
      var wrongTaxGross = health + pension + emp + Math.floor(bonus * taxRate); // 社保控除前に税率
      var wrongEmpStd = health + pension + R.round50(stdBonus * R.rates.empIns) + tax; // 雇用保険も標準賞与額で
      var b = buildChoices(correct, [wrongNoStd, wrongTaxGross, wrongEmpStd], 4);
      return {
        q: q, choices: b.choices, answer: b.answer,
        steps: [
          '標準賞与額 ＝ ' + yen(bonus) + ' の1,000円未満切捨て ＝ ' + yen(stdBonus),
          '健康保険料 ＝ ' + yen(stdBonus) + ' × ' + (hRate * 100).toFixed(3).replace(/0+$/, '').replace(/\.$/, '') + '% ＝ ' + yen(health),
          '厚生年金保険料 ＝ ' + yen(stdBonus) + ' × 9.15% ＝ ' + yen(pension),
          '雇用保険料 ＝ 賞与総額 ' + yen(bonus) + ' × 5/1000 ＝ ' + yen(emp) + '（雇用保険は1,000円未満切捨てをしない）',
          '所得税 ＝ (' + yen(bonus) + ' − ' + yen(shahoTotal) + ') × ' + (taxRate * 100).toFixed(3) + '% ＝ ' + yen(tax),
          '控除合計 ＝ ' + yen(correct)
        ]
      };
    }
  });

  // 10. 随時改定の判定（2級）
  drills.push({
    id: 'd-zuiji', title: '随時改定の判定', level: '2級', choicesCount: 4,
    desc: '固定的賃金の変動＋2等級以上の差＋3か月の支払基礎日数17日以上。3要件の判定練習',
    gen: function () {
      var oldG = R.healthGrades[rint(17, 24)];
      var jump = pick([0, 1, 2, 3]); // 等級差
      var newG = R.healthGrades[oldG[0] - 1 + jump];
      var target = Math.floor((newG[2] + Math.min(newG[3], newG[2] + 20000)) / 2 / 1000) * 1000;
      var raiseMonth = pick(['4月', '5月', '10月']);
      var monthsMap = { '4月': ['4月', '5月', '6月', '7月'], '5月': ['5月', '6月', '7月', '8月'], '10月': ['10月', '11月', '12月', '1月'] };
      var ms = monthsMap[raiseMonth];
      var v1 = target + rint(-3, 3) * 1000;
      var v2 = target + rint(-3, 3) * 1000;
      var v3 = target * 3 - v1 - v2;
      var avg = Math.floor((v1 + v2 + v3) / 3);
      var avgG = R.findHealthGrade(avg);
      var diff = avgG[0] - oldG[0];
      var applies = Math.abs(diff) >= 2;
      var correctText = applies
        ? '随時改定に該当し、' + ms[3] + 'から標準報酬月額が' + yen(avgG[1]) + 'に改定される'
        : '等級差が2等級未満のため随時改定に該当せず、次の定時決定まで従前の' + yen(oldG[1]) + 'のまま';
      var wrongs = applies ? [
        '随時改定に該当し、' + ms[0] + '（変動月）に遡って' + yen(avgG[1]) + 'に改定される',
        '等級差が2等級未満のため随時改定に該当せず、従前の' + yen(oldG[1]) + 'のまま',
        '随時改定に該当し、' + ms[3] + 'から標準報酬月額が' + yen(R.healthGrades[avgG[0]][1]) + 'に改定される'
      ] : [
        '随時改定に該当し、' + ms[3] + 'から標準報酬月額が' + yen(avgG[1]) + 'に改定される',
        '固定的賃金が変動しているので、等級差にかかわらず' + ms[3] + 'から改定される',
        '随時改定に該当し、' + ms[0] + 'に遡って改定される'
      ];
      var choices = [correctText].concat(wrongs);
      for (var j2 = choices.length - 1; j2 > 0; j2--) { var k2 = rint(0, j2); var t2 = choices[j2]; choices[j2] = choices[k2]; choices[k2] = t2; }
      var q = '<p>標準報酬月額' + yen(oldG[1]) + 'の社員が、' + raiseMonth + 'に昇給（固定的賃金の変動）し、' + ms[0] + '〜' + ms[2] + 'の報酬（残業代等を含む・支払基礎日数は各月17日以上）が次のとおりであった。正しい記述はどれか。</p>' +
        '<ul><li>' + ms[0] + '：' + yen(v1) + '</li><li>' + ms[1] + '：' + yen(v2) + '</li><li>' + ms[2] + '：' + yen(v3) + '</li></ul>' +
        '<p>標準報酬月額表（抜粋）：' + yen(avgG[1]) + '（' + fmt(avgG[2]) + '円以上' + (avgG[3] === Infinity ? '' : fmt(avgG[3]) + '円未満') + '）／従前：' + yen(oldG[1]) + '（第' + oldG[0] + '級）→ 平均額の等級は第' + avgG[0] + '級</p>';
      return {
        q: q, choices: choices, answer: choices.indexOf(correctText),
        steps: [
          '随時改定の3要件：①固定的賃金の変動 ②変動月から3か月の平均が従前と2等級以上の差 ③3か月とも支払基礎日数17日以上',
          '3か月平均 ＝ (' + fmt(v1) + ' ＋ ' + fmt(v2) + ' ＋ ' + fmt(v3) + ') ÷ 3 ＝ ' + yen(avg) + ' → 第' + avgG[0] + '級（' + yen(avgG[1]) + '）',
          '従前の第' + oldG[0] + '級との差は' + Math.abs(diff) + '等級 → ' + (applies ? '2等級以上なので該当' : '2等級未満なので非該当'),
          applies ? '改定は変動月から数えて4か月目（' + ms[3] + '）から。遡及しない' : '非該当の場合は次の定時決定（9月）まで従前のまま'
        ]
      };
    }
  });

  // 11. 退職所得の計算（2級）
  drills.push({
    id: 'd-taishoku', title: '退職所得の計算', level: '2級', choicesCount: 4,
    desc: '退職所得控除（勤続年数は1年未満切上げ）と1/2課税',
    gen: function () {
      var years = rint(8, 33);
      var months = pick([0, 3, 7, 10]);
      var svc = months > 0 ? years + 1 : years; // 1年未満切上げ
      var ded = svc <= 20 ? Math.max(800000, 400000 * svc) : 8000000 + 700000 * (svc - 20);
      var pay = ded + rint(20, 120) * 100000; // 控除を上回る退職金
      var income = Math.floor((pay - ded) / 2);
      var q = '<p>勤続' + years + '年' + (months ? months + 'か月' : 'ちょうど') + 'で退職する社員に退職金' + yen(pay) + 'を支給する（「退職所得の受給に関する申告書」は提出済み・短期退職手当等には該当しない）。課税対象となる退職所得の金額として正しいものはどれか。</p>';
      var dedWrong = (months > 0 ? (years <= 20 ? Math.max(800000, 400000 * years) : 8000000 + 700000 * (years - 20)) : ded); // 切上げ忘れ
      var wrongFloor = Math.floor((pay - dedWrong) / 2);
      var wrongNoHalf = pay - ded;
      var wrong40 = Math.floor((pay - 400000 * svc) / 2);
      var b = buildChoices(income, [wrongFloor !== income ? wrongFloor : wrongNoHalf, wrongNoHalf, svc > 20 ? wrong40 : income + 200000], 4);
      return {
        q: q, choices: b.choices, answer: b.answer,
        steps: [
          '勤続年数：' + years + '年' + (months ? months + 'か月 → 1年未満は切上げて' + svc + '年' : ' → ' + svc + '年'),
          '退職所得控除 ＝ ' + (svc <= 20 ? '40万円 × ' + svc + '年 ＝ ' + yen(ded) : '800万円 ＋ 70万円 × (' + svc + '−20)年 ＝ ' + yen(ded)),
          '退職所得 ＝ (' + yen(pay) + ' − ' + yen(ded) + ') × 1/2 ＝ ' + yen(income),
          '※申告書の提出がない場合は、退職金の総額に一律20.42%の源泉徴収'
        ]
      };
    }
  });

  return drills;
})();
