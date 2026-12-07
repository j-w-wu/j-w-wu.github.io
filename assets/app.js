/* =============================================================
   全站脚本：主题切换、导航高亮、论文渲染
   依赖 data/publications.js 中的 window.PUBS
   ============================================================= */
(function () {
  'use strict';

  /* ---------- 工具 ---------- */
  function esc(s) {
    return String(s == null ? '' : s)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;')
      .replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  }

  function authorsHTML(p) {
    var t = esc(p.authors);
    (p.team || []).forEach(function (n) {
      if (n) t = t.split(esc(n)).join('<b>' + esc(n) + '</b>');
    });
    return t;
  }

  function pubHTML(p) {
    var title = esc(p.title);
    var head = p.doi
      ? '<a href="' + esc(p.doi) + '" target="_blank" rel="noopener">' + title + '</a>'
      : title;
    return '<article class="pub">' +
      '<div class="y">' + (p.year || '') + '</div>' +
      '<div>' +
        '<h3>' + head + '</h3>' +
        '<div class="au">' + authorsHTML(p) + '</div>' +
        '<div class="ve">' + esc(p.venue) +
          (p.short ? ' <span class="badge">' + esc(p.short) + '</span>' : '') +
        '</div>' +
      '</div>' +
    '</article>';
  }

  var PUBS = (window.PUBS || []).slice().sort(function (a, b) {
    return (b.year || 0) - (a.year || 0);
  });

  /* 首页统计数字自动跟随数据条数 */
  var mp = document.getElementById('m-papers');
  if (mp) mp.textContent = PUBS.length;

  /* ---------- 主题 ---------- */
  var btn = document.getElementById('theme-btn');
  var saved = null;
  try { saved = localStorage.getItem('site-theme'); } catch (e) {}
  if (saved) document.documentElement.dataset.theme = saved;

  if (btn) {
    btn.addEventListener('click', function () {
      var cur = document.documentElement.dataset.theme ||
        (window.matchMedia && matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light');
      var next = cur === 'dark' ? 'light' : 'dark';
      document.documentElement.dataset.theme = next;
      try { localStorage.setItem('site-theme', next); } catch (e) {}
    });
  }

  /* ---------- 首页：代表论文 ---------- */
  var selBox = document.getElementById('selected-pubs');
  if (selBox) {
    var sel = PUBS.filter(function (p) { return p.sel; });
    if (!sel.length) sel = PUBS.slice(0, 9);
    sel = sel.slice(0, 9);
    selBox.innerHTML = sel.map(pubHTML).join('');
    var cnt = document.getElementById('sel-count');
    if (cnt) cnt.textContent = sel.length;
  }

  /* ---------- 标签页切换（左栏导航 = 原站六个标签） ---------- */
  var tabs = [].slice.call(document.querySelectorAll('.tab'));
  var tabLinks = [].slice.call(document.querySelectorAll('#rail-nav a[data-tab]'));
  var inlineLinks = [].slice.call(document.querySelectorAll('main a[data-tab]'));

  function showTab(id) {
    var ok = false;
    tabs.forEach(function (t) {
      var on = t.id === id;
      if (on) ok = true;
      t.classList.toggle('on', on);
    });
    if (!ok) return false;
    tabLinks.forEach(function (a) {
      a.classList.toggle('on', a.dataset.tab === id);
    });
    window.scrollTo(0, 0);
    return true;
  }

  function currentTab() {
    return (location.hash || '#about').slice(1);
  }

  tabLinks.concat(inlineLinks).forEach(function (a) {
    a.addEventListener('click', function (e) {
      e.preventDefault();
      var id = a.dataset.tab;
      if (location.hash === '#' + id) showTab(id);
      else location.hash = id;
    });
  });

  window.addEventListener('hashchange', function () {
    if (!showTab(currentTab())) showTab('about');
  });
  if (tabs.length && !showTab(currentTab())) showTab('about');

  /* ---------- 单页版：滚动到哪，左栏亮哪个 ---------- */
  var spyNav = document.querySelector('#rail-nav[data-scrollspy]');
  if (spyNav && 'IntersectionObserver' in window) {
    var spyLinks = [].slice.call(spyNav.querySelectorAll('a[href^="#"]'));
    var spyMap = {};
    spyLinks.forEach(function (a) { spyMap[a.getAttribute('href').slice(1)] = a; });

    var spyObs = new IntersectionObserver(function (entries) {
      entries.forEach(function (e) {
        if (!e.isIntersecting) return;
        spyLinks.forEach(function (l) { l.classList.remove('on'); });
        var a = spyMap[e.target.id];
        if (a) a.classList.add('on');
      });
    }, { rootMargin: '-15% 0px -70% 0px' });

    document.querySelectorAll('main section[id]').forEach(function (s) { spyObs.observe(s); });
  }

  /* ---------- 论文库页：筛选 + 列表 ---------- */
  var list = document.getElementById('list');
  if (!list) return;

  var typeBox = document.getElementById('type-filters');
  var yearBox = document.getElementById('year-filters');
  var state = { type: 'all', year: 'all' };

  /* 类型按钮：点击后重建年份按钮（年份只列该类型下真实存在的年） */
  function buildType() {
    if (!typeBox) return;
    typeBox.innerHTML = '';
    [['All', 'all'], ['Journal', 'journal'], ['Conference', 'conference']]
      .forEach(function (pair) {
        var b = document.createElement('button');
        b.type = 'button';
        b.className = 'chip' + (state.type === pair[1] ? ' on' : '');
        b.textContent = pair[0];
        b.addEventListener('click', function () {
          if (state.type === pair[1]) return;
          state.type = pair[1];
          if (state.year !== 'all' && !hasYear(state.year)) state.year = 'all';
          buildType();
          buildYear();
          render();
        });
        typeBox.appendChild(b);
      });
  }

  function hasYear(y) {
    return PUBS.some(function (p) {
      return p.year === y && (state.type === 'all' || p.type === state.type);
    });
  }

  function buildYear() {
    if (!yearBox) return;
    var ys = [];
    PUBS.forEach(function (p) {
      if ((state.type === 'all' || p.type === state.type) && ys.indexOf(p.year) === -1) {
        ys.push(p.year);
      }
    });
    if (state.year !== 'all' && ys.indexOf(state.year) === -1) state.year = 'all';

    yearBox.innerHTML = '';
    var mk = function (label, val) {
      var b = document.createElement('button');
      b.type = 'button';
      b.className = 'chip' + (state.year === val ? ' on' : '');
      b.textContent = label;
      b.addEventListener('click', function () {
        if (state.year === val) return;
        state.year = val;
        buildYear();
        render();
      });
      yearBox.appendChild(b);
    };

    mk('All years', 'all');
    ys.forEach(function (y) { mk(String(y), y); });
  }

  function render() {
    var rows = PUBS.filter(function (p) {
      return (state.type === 'all' || p.type === state.type) &&
             (state.year === 'all' || p.year === state.year);
    });

    var out = document.getElementById('result-count');
    if (out) out.textContent = rows.length + ' / ' + PUBS.length + ' records';

    list.innerHTML = rows.length
      ? rows.map(pubHTML).join('')
      : '<p class="page-sub">No records for this filter.</p>';
  }

  buildType();
  buildYear();
  render();
})();
