/* kg-design 图表逻辑：力导向图谱 + 关系/实体分布 + 案例规模 */
(function () {
  if (window.mermaid) { mermaid.initialize({ startOnLoad: true, theme: 'neutral', securityLevel: 'loose' }); }
  var st = getComputedStyle(document.documentElement);
  var accent = st.getPropertyValue('--accent').trim();
  var accent2 = st.getPropertyValue('--accent2').trim();
  var accent3 = st.getPropertyValue('--accent3').trim();
  var ink = st.getPropertyValue('--ink').trim();
  var muted = st.getPropertyValue('--muted').trim();
  var rule = st.getPropertyValue('--rule').trim();
  var bg2 = st.getPropertyValue('--bg2').trim();

  var PERSON = { ActualController: 1, ControllingShareholder: 1, SeniorManager: 1, Director: 1, Supervisor: 1, NaturalPerson: 1 };
  var GUARD = { guarantee: 1, bad_faith_guarantee: 1, guarantee_circle: 1 };
  var FUND = { fund_flow: 1, fund_occupation: 1, loan: 1 };
  var EVENT = { penalty: 1, litigation: 1, related_txn: 1 };

  var typeNames = { Company: '公司', ActualController: '实际控制人', ControllingShareholder: '控股股东', SeniorManager: '高管', Director: '董事', Supervisor: '监事', NaturalPerson: '自然人', Regulator: '监管机构', FinancialInstitution: '金融机构', OtherOrg: '其他组织' };
  var catOrder = Object.keys(typeNames);
  var catColors = { Company: accent, ActualController: accent2, ControllingShareholder: accent2, SeniorManager: '#7B5EA7', Director: '#7B5EA7', Supervisor: '#7B5EA7', NaturalPerson: '#9AA5B1', Regulator: accent3, FinancialInstitution: '#2E7D6B', OtherOrg: '#8C8C60' };

  /* ---------- 图1：领域知识图谱力导向 ---------- */
  var nodes = KG_NODES.map(function (n) {
    var size = n.sc ? 34 : (n.type === 'Company' ? 18 : (PERSON[n.type] ? 13 : (n.type === 'Regulator' ? 15 : 11)));
    return {
      id: n.id, name: n.name, category: catOrder.indexOf(n.type), symbolSize: size,
      symbol: PERSON[n.type] ? 'diamond' : (n.type === 'Regulator' ? 'rect' : 'circle'),
      value: n.name, _m: n
    };
  });
  var links = KG_EDGES.map(function (e) {
    var c = GUARD[e.rel] ? accent2 : FUND[e.rel] ? accent3 : EVENT[e.rel] ? muted : accent;
    return {
      source: e.s, target: e.t, rel: e.rel, lineStyle: { color: c, width: GUARD[e.rel] || FUND[e.rel] ? 1.6 : 1, opacity: 0.55, curveness: 0.15 },
      _e: e
    };
  });
  var g1 = echarts.init(document.getElementById('chart-graph'), null, { renderer: 'canvas' });
  g1.setOption({
    animation: false,
    legend: { show: false },
    tooltip: {
      appendToBody: true, confine: true, backgroundColor: bg2, borderColor: rule, textStyle: { color: ink, fontSize: 12 },
      formatter: function (p) {
        if (p.dataType === 'edge') {
          var e = p.data._e;
          return '<b>' + e.rel + '</b><br/>' + (e.ev ? '证据：' + e.ev + '…<br/>' : '') + (e.cr ? '条款：' + e.cr : '');
        }
        var n = p.data._m;
        return '<b>' + n.name + '</b>（' + typeNames[n.type] + '）<br/>案例：' + (n.case || '-') +
          '<br/>USCC：' + (n.uscc || '待核/未载明') + (n.sc ? '<br/>代码：' + n.sc : '');
      }
    },
    series: [{
      type: 'graph', layout: 'force', roam: true, draggable: true, data: nodes, edges: links,
      categories: catOrder.map(function (t) { return { name: typeNames[t], itemStyle: { color: catColors[t] } }; }),
      force: { repulsion: 220, edgeLength: [40, 130], gravity: 0.08, friction: 0.2 },
      emphasis: { focus: 'adjacency', lineStyle: { width: 3, opacity: 0.95 } },
      label: {
        show: true, position: 'bottom', distance: 5, fontSize: 10, color: ink,
        align: 'center', verticalAlign: 'top',
        formatter: function (p) {
          var s = p.name.replace(/(股份有限公司|有限责任公司|集团有限公司|有限公司|集团|控股)$/, '');
          return s.length > 9 ? s.slice(0, 9) + '…' : s;
        }
      },
      labelLayout: { hideOverlap: false },
      lineStyle: { opacity: 0.55 },
      edgeTooltip: { show: true, formatter: function (p) { return p.data.rel; } }
    }]
  });

  /* ---------- 图2：关系类型分布 ---------- */
  var relC = {};
  KG_EDGES.forEach(function (e) { relC[e.rel] = (relC[e.rel] || 0) + 1; });
  var relKeys = Object.keys(relC).sort(function (a, b) { return relC[a] - relC[b]; });
  var g2 = echarts.init(document.getElementById('chart-rels'), null, { renderer: 'svg' });
  g2.setOption({
    animation: false,
    grid: { left: 130, right: 40, top: 10, bottom: 25 },
    xAxis: { type: 'value', axisLine: { lineStyle: { color: rule } }, splitLine: { lineStyle: { color: rule, opacity: 0.5 } }, axisLabel: { color: muted } },
    yAxis: { type: 'category', data: relKeys, axisLine: { show: false }, axisTick: { show: false }, axisLabel: { color: ink, fontSize: 12 } },
    tooltip: { appendToBody: true, backgroundColor: bg2, borderColor: rule, textStyle: { color: ink } },
    series: [{
      type: 'bar', data: relKeys.map(function (k) {
        return { value: relC[k], itemStyle: { color: GUARD[k] ? accent2 : FUND[k] ? accent3 : EVENT[k] ? muted : accent } };
      }),
      barWidth: 14, label: { show: true, position: 'right', color: muted, fontSize: 11 }
    }]
  });

  /* ---------- 图3：案例规模（节点/边） ---------- */
  var cs = {};
  KG_NODES.forEach(function (n) { if (n.case) { cs[n.case] = cs[n.case] || [0, 0]; cs[n.case][0]++; } });
  KG_EDGES.forEach(function (e) {
    var c = (KG_NODES.filter(function (n) { return n.id === e.s; })[0] || {}).case;
    if (c) { cs[c] = cs[c] || [0, 0]; cs[c][1]++; }
  });
  var caseIds = Object.keys(cs).sort();
  var g3 = echarts.init(document.getElementById('chart-cases'), null, { renderer: 'svg' });
  g3.setOption({
    animation: false,
    legend: { top: 0, textStyle: { color: muted }, itemWidth: 14 },
    grid: { left: 45, right: 20, top: 34, bottom: 40 },
    xAxis: { type: 'category', data: caseIds.map(function (c) { return c.replace('CASE-', ''); }), axisLabel: { color: ink, fontSize: 12, rotate: 30 }, axisLine: { lineStyle: { color: rule } } },
    yAxis: { type: 'value', axisLabel: { color: muted }, splitLine: { lineStyle: { color: rule, opacity: 0.5 } } },
    tooltip: { appendToBody: true, backgroundColor: bg2, borderColor: rule, textStyle: { color: ink } },
    series: [
      { name: '节点', type: 'bar', barWidth: 16, itemStyle: { color: accent }, data: caseIds.map(function (c) { return cs[c][0]; }) },
      { name: '边', type: 'bar', barWidth: 16, itemStyle: { color: accent2 }, data: caseIds.map(function (c) { return cs[c][1]; }) }
    ]
  });

  window.addEventListener('resize', function () { g1.resize(); g2.resize(); g3.resize(); });
})();
