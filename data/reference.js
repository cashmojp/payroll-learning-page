// 資料集・共通データ（令和8年度＝2026年度）
// 計算ドリル・資料集ページで共用する料率・等級表・端数処理ヘルパー
window.REF = (function () {
  var rates = {
    yearLabel: '令和8年度（2026年度）',
    health: 0.0985,        // 健康保険（協会けんぽ・東京）
    healthHalf: 0.04925,
    care: 0.0162,          // 介護保険（全国一律・40〜64歳）
    careHalf: 0.0081,
    pension: 0.183,        // 厚生年金
    pensionHalf: 0.0915,
    kosodate: 0.0023,      // 子ども・子育て支援金（2026年4月分から）
    kosodateHalf: 0.00115,
    empIns: 0.005,         // 雇用保険 被保険者負担（一般の事業）
    empInsEmployer: 0.0085 // 雇用保険 事業主負担（一般の事業）
  };

  // 健康保険 標準報酬月額表（第1級〜第50級）
  // [等級, 標準報酬月額, 下限（以上）, 上限（未満）]
  var healthGrades = [
    [1, 58000, 0, 63000], [2, 68000, 63000, 73000], [3, 78000, 73000, 83000],
    [4, 88000, 83000, 93000], [5, 98000, 93000, 101000], [6, 104000, 101000, 107000],
    [7, 110000, 107000, 114000], [8, 118000, 114000, 122000], [9, 126000, 122000, 130000],
    [10, 134000, 130000, 138000], [11, 142000, 138000, 146000], [12, 150000, 146000, 155000],
    [13, 160000, 155000, 165000], [14, 170000, 165000, 175000], [15, 180000, 175000, 185000],
    [16, 190000, 185000, 195000], [17, 200000, 195000, 210000], [18, 220000, 210000, 230000],
    [19, 240000, 230000, 250000], [20, 260000, 250000, 270000], [21, 280000, 270000, 290000],
    [22, 300000, 290000, 310000], [23, 320000, 310000, 330000], [24, 340000, 330000, 350000],
    [25, 360000, 350000, 370000], [26, 380000, 370000, 395000], [27, 410000, 395000, 425000],
    [28, 440000, 425000, 455000], [29, 470000, 455000, 485000], [30, 500000, 485000, 515000],
    [31, 530000, 515000, 545000], [32, 560000, 545000, 575000], [33, 590000, 575000, 605000],
    [34, 620000, 605000, 635000], [35, 650000, 635000, 665000], [36, 680000, 665000, 695000],
    [37, 710000, 695000, 730000], [38, 750000, 730000, 770000], [39, 790000, 770000, 810000],
    [40, 830000, 810000, 855000], [41, 880000, 855000, 905000], [42, 930000, 905000, 955000],
    [43, 980000, 955000, 1005000], [44, 1030000, 1005000, 1055000], [45, 1090000, 1055000, 1115000],
    [46, 1150000, 1115000, 1175000], [47, 1210000, 1175000, 1235000], [48, 1270000, 1235000, 1295000],
    [49, 1330000, 1295000, 1355000], [50, 1390000, 1355000, Infinity]
  ];

  // 厚生年金 標準報酬月額表（第1級88,000円〜第32級650,000円）
  // 健保の第4級〜第35級に対応。下限88,000未満は第1級、上限650,000超は第32級
  var pensionGrades = [];
  for (var i = 3; i <= 34; i++) {
    var hg = healthGrades[i];
    pensionGrades.push([i - 2, hg[1], i === 3 ? 0 : hg[2], i === 34 ? Infinity : hg[3]]);
  }

  function findHealthGrade(pay) {
    for (var j = 0; j < healthGrades.length; j++) {
      if (pay >= healthGrades[j][2] && pay < healthGrades[j][3]) return healthGrades[j];
    }
    return healthGrades[healthGrades.length - 1];
  }
  function findPensionGrade(pay) {
    for (var j = 0; j < pensionGrades.length; j++) {
      if (pay >= pensionGrades[j][2] && pay < pensionGrades[j][3]) return pensionGrades[j];
    }
    return pensionGrades[pensionGrades.length - 1];
  }

  // 端数処理
  // 社会保険料・雇用保険料の被保険者負担分: 50銭以下切捨て・50銭超切上げ（五捨五超入）
  function round50(x) {
    var n = Math.round(x * 100) / 100; // 浮動小数点誤差の吸収
    var frac = n - Math.floor(n);
    return frac > 0.5 ? Math.ceil(n) : Math.floor(n);
  }
  // 割増賃金・1時間あたり賃金: 50銭未満切捨て・50銭以上切上げ（四捨五入と同じ）
  function roundHalfUp(x) {
    return Math.floor(Math.round(x * 100) / 100 + 0.5);
  }

  function fmt(n) { return n.toLocaleString('ja-JP'); }

  // 学習用・簡易源泉徴収税額（月額表・甲欄のイメージ）
  // 実際の試験では「資料集」として税額表が配布される。本教材では引き方の練習用に
  // 令和8年分の控除体系（基礎控除58万円・給与所得控除最低保障65万円）を月割りした
  // 簡易計算で「学習用税額表」を生成する（実表と完全一致はしない）。
  function salaryDeductionAnnual(annual) {
    if (annual <= 1900000) return 650000;
    if (annual <= 3600000) return annual * 0.30 + 80000;
    if (annual <= 6600000) return annual * 0.20 + 440000;
    if (annual <= 8500000) return annual * 0.10 + 1100000;
    return 1950000;
  }
  function simpleTax(kazei, fuyo) {
    // kazei: その月の社会保険料控除後の給与等の金額, fuyo: 扶養親族等の数
    var annual = kazei * 12;
    var taxableAnnual = annual - salaryDeductionAnnual(annual) - 580000 - 380000 * fuyo;
    if (taxableAnnual <= 0) return 0;
    var t;
    if (taxableAnnual <= 1950000) t = taxableAnnual * 0.05;
    else if (taxableAnnual <= 3300000) t = taxableAnnual * 0.10 - 97500;
    else if (taxableAnnual <= 6950000) t = taxableAnnual * 0.20 - 427500;
    else if (taxableAnnual <= 9000000) t = taxableAnnual * 0.23 - 636000;
    else t = taxableAnnual * 0.33 - 1536000;
    t = t * 1.021 / 12; // 復興特別所得税を含め月割り
    return Math.max(0, Math.floor(t / 10) * 10); // 10円未満切捨て（税額表風）
  }
  // 税額表の「抜粋」を作る: 基準額を含む行±周辺行を返す
  // 行の幅は実際の月額表に似せて金額帯で変える
  function taxRowWidth(kazei) {
    if (kazei < 221000) return 2000;
    return 3000;
  }
  function taxRowStart(kazei) {
    var w = taxRowWidth(kazei);
    return Math.floor(kazei / w) * w;
  }
  function taxExcerpt(kazei, rows) {
    // kazeiを含む行を中心に前後rows行分の抜粋データを返す
    var list = [];
    var start = taxRowStart(kazei);
    var w = taxRowWidth(kazei);
    for (var r = -1; r < rows - 1; r++) {
      var lo = start + r * w;
      if (lo < 0) continue;
      var mid = lo + Math.floor(w / 2);
      var taxes = [];
      for (var f = 0; f <= 4; f++) taxes.push(simpleTax(mid, f));
      list.push({ lo: lo, hi: lo + w, taxes: taxes });
    }
    return list;
  }

  return {
    rates: rates,
    healthGrades: healthGrades,
    pensionGrades: pensionGrades,
    findHealthGrade: findHealthGrade,
    findPensionGrade: findPensionGrade,
    round50: round50,
    roundHalfUp: roundHalfUp,
    fmt: fmt,
    simpleTax: simpleTax,
    taxExcerpt: taxExcerpt
  };
})();
