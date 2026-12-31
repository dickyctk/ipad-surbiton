/* iPad 家庭看板 — Main Dashboard Application (iPadOS 15+ compatible ES5/ES6 safe) */
(function () {
  'use strict';

  var STORAGE_KEY = 'opad_state_v1';
  var D = window.OPAD_DATA;
  var state = loadState();
  var weatherData = clone(D.FALLBACK_WEATHER);
  var airData = clone(D.FALLBACK_AIR);
  var swrStatus = { source: 'demo', status: 'Good Service', isGood: true, updatedAt: '' };
  var surWaterlooData = { source: 'demo', updatedAt: '', services: [] };

  // Ephemeral UI state
  var editMode = false;
  var weatherTab = 'forecast'; // forecast | radar
  var transitTab = 'rail';     // rail | bus | tube | ferry
  var travelTab = 'flights';   // flights | eurostar
  var queueTab = 'hospital';   // hospital | dining
  var checklistTab = 'shopping';
  var clockMode = 'flip';      // flip | analog
  var photoIdx = 0;
  var customPhotos = [];
  var almanacIdx = 0;
  var verseIdx = 0;
  var focusCardId = null;
  var dragCardId = null;
  var sleepMinutes = 0;

  // Timer state
  var timerMode = 'countdown'; // countdown | stopwatch | pomodoro
  var timerRunning = false;
  var timerSeconds = 1500;     // 25:00 default
  var timerPresetMin = 25;
  var timerInterval = null;

  function clone(obj) {
    return JSON.parse(JSON.stringify(obj));
  }

  function loadState() {
    var base = clone(D.DEFAULT_STATE);
    try {
      var raw = localStorage.getItem(STORAGE_KEY);
      if (raw) {
        var saved = JSON.parse(raw);
        Object.keys(saved).forEach(function (k) {
          if (saved[k] !== undefined && saved[k] !== null) base[k] = saved[k];
        });
      }
    } catch (e) {}
    return base;
  }

  function saveState() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch (e) {}
  }

  function getOrientation() {
    return window.innerWidth >= window.innerHeight ? 'landscape' : 'portrait';
  }

  function getCurrentLayout() {
    var orient = getOrientation();
    if (!state.layouts[orient]) state.layouts[orient] = clone(D.DEFAULT_LAYOUTS[orient]);
    if (!state.layouts[orient][state.page]) state.layouts[orient][state.page] = clone(D.DEFAULT_LAYOUTS[orient][state.page] || []);
    return state.layouts[orient][state.page];
  }

  function showToast(msg) {
    var el = document.getElementById('toast');
    if (!el) return;
    el.textContent = msg;
    el.classList.add('show');
    clearTimeout(showToast._t);
    showToast._t = setTimeout(function () { el.classList.remove('show'); }, 2400);
  }

  function escapeHTML(str) {
    return String(str == null ? '' : str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function makeSparklineSVG(values, strokeColor, fillColor) {
    if (!values || values.length < 2) return '';
    var w = 300, h = 76, pad = 6;
    var min = Math.min.apply(null, values);
    var max = Math.max.apply(null, values);
    var span = (max - min) || 1;
    var pts = values.map(function (v, i) {
      var x = pad + (i / (values.length - 1)) * (w - pad * 2);
      var y = h - pad - ((v - min) / span) * (h - pad * 2);
      return x.toFixed(1) + ',' + y.toFixed(1);
    });
    var areaPts = pad + ',' + (h - pad) + ' ' + pts.join(' ') + ' ' + (w - pad) + ',' + (h - pad);
    return '<svg viewBox="0 0 ' + w + ' ' + h + '" preserveAspectRatio="none">' +
      '<polygon points="' + areaPts + '" fill="' + (fillColor || 'rgba(29,91,84,0.14)') + '"/>' +
      '<polyline points="' + pts.join(' ') + '" fill="none" stroke="' + (strokeColor || '#1d5b54') + '" stroke-width="2.5" stroke-linejoin="round" stroke-linecap="round"/>' +
      '</svg>';
  }

  function getLunarDateString(date) {
    try {
      var fmt = new Intl.DateTimeFormat('zh-Hant-u-ca-chinese', { month: 'long', day: 'numeric' });
      return '農曆 ' + fmt.format(date);
    } catch (e) {
      return '農曆十一月廿二';
    }
  }

  function applyThemeAndPrefs() {
    document.body.classList.toggle('night-mode', !!state.nightMode);
    document.body.classList.toggle('perf-mode', !!state.perfMode);
    document.body.classList.toggle('ticker-hidden', !state.showTicker);
    document.body.classList.toggle('edit-mode', editMode);

    var dimmer = document.getElementById('dimmer-overlay');
    if (dimmer) {
      var effectiveDim = state.dimLevel || 0;
      if (state.autoDim && isWithinDimHours()) {
        effectiveDim = Math.max(effectiveDim, 38);
      }
      dimmer.style.opacity = String(effectiveDim / 100);
    }

    var locLabel = document.getElementById('location-label');
    if (locLabel) locLabel.textContent = state.location.name || 'Surbiton, London';

    var nightBtn = document.getElementById('btn-night');
    if (nightBtn) nightBtn.classList.toggle('active', !!state.nightMode);
    var editBtn = document.getElementById('btn-edit');
    if (editBtn) editBtn.classList.toggle('active', editMode);

    var orientLbl = document.getElementById('orientation-label');
    if (orientLbl) orientLbl.textContent = getOrientation() === 'landscape' ? '橫向版面' : '直向版面';

    document.querySelectorAll('.page-tab').forEach(function (btn) {
      btn.classList.toggle('active', btn.getAttribute('data-page') === state.page);
    });
  }

  function isWithinDimHours() {
    var now = new Date();
    var mins = now.getHours() * 60 + now.getMinutes();
    var p1 = (state.autoDimStart || '22:00').split(':');
    var p2 = (state.autoDimEnd || '07:00').split(':');
    var s = parseInt(p1[0], 10) * 60 + parseInt(p1[1], 10);
    var e = parseInt(p2[0], 10) * 60 + parseInt(p2[1], 10);
    if (s <= e) return mins >= s && mins < e;
    return mins >= s || mins < e;
  }

  function renderTicker() {
    var track = document.getElementById('ticker-track');
    if (!track) return;
    var items = D.TICKER_ITEMS.slice();
    items[0] = state.location.name + ' 天氣：' + weatherData.temp + '°C ' + weatherData.condition +
      '（' + (weatherData.source === 'live' ? '實時' : '示範') + '）';
    var doubled = items.concat(items);
    track.innerHTML = doubled.map(function (t) {
      return '<span class="ticker-item">' + escapeHTML(t) + '</span>';
    }).join('');
  }

  /* =========================================================
   * Card Registry (Title, Badge, Inner HTML Generator)
   * ========================================================= */
  var CARDS = {
    weather: {
      title: '天氣與預報',
      badge: function () {
        return weatherData.source === 'live'
          ? '<span class="badge badge-live">實時</span>'
          : '<span class="badge badge-demo">示範數據</span>';
      },
      render: function () {
        var w = weatherData;
        var tabs = '<div class="seg-tabs">' +
          '<button class="seg-btn ' + (weatherTab === 'forecast' ? 'active' : '') + '" data-action="weather-tab" data-val="forecast">九天預報</button>' +
          '<button class="seg-btn ' + (weatherTab === 'radar' ? 'active' : '') + '" data-action="weather-tab" data-val="radar">雷達 / 衛星</button>' +
          '</div>';
        if (weatherTab === 'radar') {
          return tabs +
            '<div class="radar-frame">' +
            '<svg viewBox="0 0 400 170" style="width:100%;height:100%;position:absolute;inset:0">' +
            '<defs><radialGradient id="rg1" cx="42%" cy="48%" r="48%"><stop offset="0%" stop-color="#38bdf8" stop-opacity="0.55"/><stop offset="60%" stop-color="#0ea5e9" stop-opacity="0.18"/><stop offset="100%" stop-color="#0f172a" stop-opacity="0"/></radialGradient></defs>' +
            '<rect width="400" height="170" fill="#13222b"/>' +
            '<circle cx="200" cy="85" r="70" fill="none" stroke="rgba(255,255,255,0.12)" stroke-dasharray="4 4"/>' +
            '<circle cx="200" cy="85" r="35" fill="none" stroke="rgba(255,255,255,0.12)" stroke-dasharray="4 4"/>' +
            '<line x1="0" y1="85" x2="400" y2="85" stroke="rgba(255,255,255,0.08)"/>' +
            '<line x1="200" y1="0" x2="200" y2="170" stroke="rgba(255,255,255,0.08)"/>' +
            '<ellipse cx="165" cy="78" rx="75" ry="42" fill="url(#rg1)"/>' +
            '<circle cx="200" cy="85" r="5" fill="#e09c5a"/>' +
            '<text x="210" y="89" fill="#f8fafc" font-size="11" font-family="sans-serif">' + escapeHTML(state.location.shortName || state.location.name) + '</text>' +
            '</svg>' +
            '<div style="position:relative;z-index:2;text-align:center;margin-top:95px">' +
            '<a class="btn btn-sm" style="background:rgba(255,255,255,0.18);color:#fff;border-color:rgba(255,255,255,0.28);text-decoration:none" target="_blank" rel="noopener" href="https://www.rainviewer.com/map.html?loc=' + state.location.lat + ',' + state.location.lon + ',8">開啟互動降雨雷達 ↗</a>' +
            '</div></div>' +
            '<div class="muted-note">提示：舊款 iPad 為免耗電預設顯示輕量雷達示意，點擊按鈕可開 RainViewer 實時圖。</div>';
        }
        var daysHtml = w.daily.slice(0, 9).map(function (d) {
          return '<div class="forecast-day">' +
            '<div class="f-date">' + escapeHTML(d.day) + '</div>' +
            '<div class="f-icon">' + d.icon + '</div>' +
            '<div class="f-hi">' + d.hi + '°</div>' +
            '<div class="f-lo">' + d.lo + '° · ' + d.rain + '%</div>' +
            '</div>';
        }).join('');
        return '<div class="weather-hero">' +
          '<div class="weather-temp-wrap">' +
          '<span style="font-size:38px">' + (w.icon || '☁️') + '</span>' +
          '<span class="weather-temp">' + w.temp + '°</span>' +
          '<div><div class="weather-cond">' + escapeHTML(w.condition) + '</div>' +
          '<div class="weather-sub">' + escapeHTML(state.location.name) + ' · ' + escapeHTML(w.updatedAt) + '</div></div>' +
          '</div>' + tabs + '</div>' +
          '<div class="weather-stats">' +
          '<div class="stat-pill"><div class="stat-label">體感溫度</div><div class="stat-val">' + w.feelsLike + '°C</div></div>' +
          '<div class="stat-pill"><div class="stat-label">相對濕度</div><div class="stat-val">' + w.humidity + '%</div></div>' +
          '<div class="stat-pill"><div class="stat-label">紫外線 UV</div><div class="stat-val">' + w.uv + '</div></div>' +
          '<div class="stat-pill"><div class="stat-label">風速</div><div class="stat-val">' + w.wind + ' km/h</div></div>' +
          '</div>' +
          '<div class="forecast-strip">' + daysHtml + '</div>' +
          '<div class="muted-note">天氣警告：' + escapeHTML(w.warning) + ' · 數據來源：Open-Meteo</div>';
      }
    },

    air: {
      title: '空氣質素與 24 小時走勢',
      badge: function () {
        return airData.source === 'live'
          ? '<span class="badge badge-live">實時</span>'
          : '<span class="badge badge-demo">示範數據</span>';
      },
      render: function () {
        var a = airData;
        return '<div class="row-inline" style="justify-content:space-between">' +
          '<div><div style="font-size:30px;font-weight:700;line-height:1.1">' + a.aqi + ' <span class="badge badge-live" style="vertical-align:middle">' + escapeHTML(a.level) + '</span></div>' +
          '<div class="row-sub mt-8">' + escapeHTML(a.station) + '</div></div>' +
          '<div style="text-align:right;font-size:12px;color:var(--text-secondary)">' +
          '<div>PM2.5: <strong>' + a.pm25 + '</strong></div>' +
          '<div>PM10: <strong>' + a.pm10 + '</strong></div>' +
          '<div>NO₂: <strong>' + a.no2 + '</strong></div></div></div>' +
          '<div class="chart-wrap">' + makeSparklineSVG(a.series, '#2a6f4e', 'rgba(42,111,78,0.14)') + '</div>' +
          '<div class="muted-note">歐洲空氣質素指數 (EAQI)，自動跟隨目前 iPad 地點。</div>';
      }
    },

    transit: {
      title: '公共交通（Surbiton → Waterloo）',
      badge: function () {
        if (transitTab === 'rail' && surWaterlooData.source === 'live') {
          return '<span class="badge badge-live">實時班次</span>';
        }
        if (transitTab === 'rail' && swrStatus.source === 'live') {
          return '<span class="badge ' + (swrStatus.isGood ? 'badge-live' : 'badge-warn') + '">SWR 實時狀態</span>';
        }
        return '<span class="badge badge-demo">Surbiton / TfL</span>';
      },
      render: function () {
        var tabs = '<div class="seg-tabs">' +
          '<button class="seg-btn ' + (transitTab === 'rail' ? 'active' : '') + '" data-action="transit-tab" data-val="rail">火車 SWR</button>' +
          '<button class="seg-btn ' + (transitTab === 'bus' ? 'active' : '') + '" data-action="transit-tab" data-val="bus">巴士</button>' +
          '<button class="seg-btn ' + (transitTab === 'tube' ? 'active' : '') + '" data-action="transit-tab" data-val="tube">地鐵 / 輕鐵</button>' +
          '<button class="seg-btn ' + (transitTab === 'ferry' ? 'active' : '') + '" data-action="transit-tab" data-val="ferry">河船</button>' +
          '</div>';

        if (transitTab === 'rail') {
          var statusBar = '<div class="row-inline" style="justify-content:space-between;flex-wrap:wrap;margin-bottom:8px;padding:7px 10px;border-radius:10px;background:var(--bg-surface-alt);font-size:12px">' +
            '<span><strong>Surbiton (SUR) → Waterloo (WAT)</strong> · ' +
            '<span class="badge ' + (swrStatus.isGood ? 'badge-live' : 'badge-warn') + '">' + escapeHTML(swrStatus.status) + '</span>' +
            (swrStatus.updatedAt ? ' <span class="row-sub">(' + escapeHTML(swrStatus.updatedAt) + ')</span>' : '') + '</span>' +
            '<button class="btn btn-sm" data-action="refresh-rail">重新整理</button></div>';

          var trains = (surWaterlooData.source === 'live' && surWaterlooData.services.length > 0)
            ? surWaterlooData.services
            : D.TRANSIT_DATA.rail;

          var listHtml = '<div class="data-list">' + trains.map(function (item) {
            var badgeCls = item.statusCls ? 'badge badge-' + item.statusCls : 'eta-val';
            return '<div class="data-row">' +
              '<div class="row-inline" style="min-width:0">' +
              '<span class="route-badge ' + (item.cls || 'rail') + '">' + escapeHTML(item.code) + '</span>' +
              '<div class="row-main"><span class="row-title">' + escapeHTML(item.title) + '</span>' +
              '<span class="row-sub">' + escapeHTML(item.sub) + '</span></div></div>' +
              '<span class="' + badgeCls + '">' + escapeHTML(item.eta) + '</span></div>';
          }).join('') + '</div>';

          var footerHtml = '<div class="row-inline mt-8" style="flex-wrap:wrap;gap:6px">' +
            '<a class="btn btn-sm" style="text-decoration:none" target="_blank" rel="noopener" href="https://www.nationalrail.co.uk/live-trains/departures/surbiton/to/london-waterloo/">National Rail 實時板 ↗</a>' +
            '<a class="btn btn-sm" style="text-decoration:none" target="_blank" rel="noopener" href="https://www.realtimetrains.co.uk/search/simple/gb-nr:SUR/to/gb-nr:WAT">RealTimeTrains ↗</a>' +
            (state.railApiKey ? '' : '<button class="btn btn-sm" data-action="open-settings">設定實時 API Key</button>') +
            '</div>' +
            '<div class="muted-note">' + (surWaterlooData.source === 'live'
              ? '已連接官方 Rail Data Marketplace (Darwin) 實時班次。'
              : 'SWR 路線狀態已即時連線 TfL；班次時間目前為示範資料。於「設定」填入免費 Rail Data Marketplace Key 即可直接顯示實時月台及延誤資訊。') + '</div>';

          return tabs + statusBar + listHtml + footerHtml;
        }

        var list = D.TRANSIT_DATA[transitTab] || [];
        return tabs +
          '<div class="data-list">' +
          list.map(function (item) {
            return '<div class="data-row">' +
              '<div class="row-inline" style="min-width:0">' +
              '<span class="route-badge ' + item.cls + '">' + escapeHTML(item.code) + '</span>' +
              '<div class="row-main"><span class="row-title">' + escapeHTML(item.title) + '</span>' +
              '<span class="row-sub">' + escapeHTML(item.sub) + '</span></div></div>' +
              '<span class="eta-val">' + escapeHTML(item.eta) + '</span></div>';
          }).join('') + '</div>';
      }
    },

    traffic: {
      title: '路面狀況與行車時間',
      badge: function () { return '<span class="badge badge-demo">倫敦西南</span>'; },
      render: function () {
        return '<div class="data-list">' +
          D.TRAFFIC_DATA.map(function (t) {
            return '<div class="data-row">' +
              '<div class="row-main"><span class="row-title">' + escapeHTML(t.road) + '</span>' +
              '<span class="row-sub">' + escapeHTML(t.note) + '</span></div>' +
              '<div class="row-inline"><span class="badge badge-' + t.level + '">' + escapeHTML(t.status) + '</span>' +
              '<span class="eta-val">' + escapeHTML(t.time) + '</span></div></div>';
          }).join('') + '</div>' +
          '<div class="muted-note">涵蓋 A3、Kingston Bridge、M25 及 A240 主要幹道（示範資料，出發前建議查看 TfL / Google Maps）。</div>';
      }
    },

    travel: {
      title: '機場航班與口岸',
      badge: function () { return '<span class="badge badge-demo">LHR / Eurostar</span>'; },
      render: function () {
        var list = D.TRAVEL_DATA[travelTab] || [];
        return '<div class="seg-tabs">' +
          '<button class="seg-btn ' + (travelTab === 'flights' ? 'active' : '') + '" data-action="travel-tab" data-val="flights">機場航班</button>' +
          '<button class="seg-btn ' + (travelTab === 'eurostar' ? 'active' : '') + '" data-action="travel-tab" data-val="eurostar">Eurostar / 關口</button>' +
          '</div><div class="data-list">' +
          list.map(function (f) {
            return '<div class="data-row">' +
              '<div class="row-main"><span class="row-title">' + escapeHTML(f.code) + ' · ' + escapeHTML(f.dest) + '</span>' +
              '<span class="row-sub">預計 ' + escapeHTML(f.time) + '</span></div>' +
              '<span class="badge badge-' + f.cls + '">' + escapeHTML(f.status) + '</span></div>';
          }).join('') + '</div>';
      }
    },

    queues: {
      title: '排隊與輪候情況',
      badge: function () { return '<span class="badge badge-demo">Kingston 區</span>'; },
      render: function () {
        var list = D.QUEUES_DATA[queueTab] || [];
        return '<div class="seg-tabs">' +
          '<button class="seg-btn ' + (queueTab === 'hospital' ? 'active' : '') + '" data-action="queue-tab" data-val="hospital">醫院急症室</button>' +
          '<button class="seg-btn ' + (queueTab === 'dining' ? 'active' : '') + '" data-action="queue-tab" data-val="dining">附近餐廳</button>' +
          '</div><div class="data-list">' +
          list.map(function (q) {
            return '<div class="data-row"><span class="row-title">' + escapeHTML(q.name) + '</span>' +
              '<span class="badge badge-' + q.level + '">' + escapeHTML(q.wait) + '</span></div>';
          }).join('') + '</div>';
      }
    },

    tides: {
      title: '泰晤士河潮汐曲線',
      badge: function () { return '<span class="badge badge-demo">Richmond</span>'; },
      render: function () {
        var td = D.TIDE_DATA;
        return '<div class="row-sub">' + escapeHTML(td.station) + '</div>' +
          '<div class="chart-wrap">' + makeSparklineSVG(td.points, '#2d5a88', 'rgba(45,90,136,0.16)') + '</div>' +
          '<div class="weather-stats" style="grid-template-columns:repeat(3,1fr);margin-top:8px;margin-bottom:0">' +
          '<div class="stat-pill"><div class="stat-label">高潮</div><div class="stat-val">' + escapeHTML(td.high) + '</div></div>' +
          '<div class="stat-pill"><div class="stat-label">低潮</div><div class="stat-val">' + escapeHTML(td.low) + '</div></div>' +
          '<div class="stat-pill"><div class="stat-label">下次高潮</div><div class="stat-val">' + escapeHTML(td.nextHigh) + '</div></div>' +
          '</div>';
      }
    },

    calendar: {
      title: '家庭日程（未來七天）',
      badge: function () { return '<span class="badge badge-live">' + state.events.length + ' 項</span>'; },
      render: function () {
        var today = new Date();
        var items = state.events.slice().sort(function (a, b) { return a.dayOffset - b.dayOffset; });
        var html = '<div class="data-list">' + items.map(function (ev) {
          var d = new Date(today.getTime() + ev.dayOffset * 86400000);
          var lbl = ev.dayOffset === 0 ? '今日' : (ev.dayOffset === 1 ? '明日' : (d.getMonth() + 1) + '/' + d.getDate());
          return '<div class="data-row">' +
            '<div class="row-inline" style="min-width:0">' +
            '<span style="width:10px;height:10px;border-radius:50%;background:' + ev.color + ';flex-shrink:0"></span>' +
            '<div class="row-main"><span class="row-title">' + escapeHTML(ev.title) + '</span>' +
            '<span class="row-sub">' + lbl + ' · ' + escapeHTML(ev.time) + ' · ' + escapeHTML(ev.member) + '</span></div></div>' +
            '<button class="card-tool-btn" data-action="del-event" data-id="' + ev.id + '" title="刪除">✕</button></div>';
        }).join('') + '</div>';
        html += '<div class="row-inline mt-8">' +
          '<input id="new-event-title" class="input" type="text" placeholder="新增行程（例如：接小朋友放學）">' +
          '<button class="btn btn-primary btn-sm" data-action="add-event">新增</button></div>' +
          '<div class="muted-note">提示：網頁版無法直接讀取 Apple 日曆，可直接在此記錄或未來匯入 iCal 連結。</div>';
        return html;
      }
    },

    notes: {
      title: '家庭便條',
      badge: function () { return '<span class="badge badge-warm">置頂</span>'; },
      render: function () {
        var grid = '<div class="note-grid">' + state.notes.map(function (n) {
          var cls = n.tint === 'green' ? 'tint-green' : (n.tint === 'blue' ? 'tint-blue' : '');
          return '<div class="sticky-note ' + cls + '">' +
            '<button class="sticky-del" data-action="del-note" data-id="' + n.id + '">✕</button>' +
            '<div>' + escapeHTML(n.text) + '</div></div>';
        }).join('') + '</div>';
        return grid +
          '<div class="row-inline">' +
          '<input id="new-note-text" class="input" type="text" placeholder="寫低提醒事項（例如：晚飯在雪櫃）">' +
          '<button class="btn btn-primary btn-sm" data-action="add-note">貼上</button></div>';
      }
    },

    checklists: {
      title: '清單',
      badge: function () { return ''; },
      render: function () {
        var items = state.checklists[checklistTab] || [];
        return '<div class="seg-tabs">' +
          '<button class="seg-btn ' + (checklistTab === 'shopping' ? 'active' : '') + '" data-action="list-tab" data-val="shopping">購物</button>' +
          '<button class="seg-btn ' + (checklistTab === 'travel' ? 'active' : '') + '" data-action="list-tab" data-val="travel">旅行用品</button>' +
          '<button class="seg-btn ' + (checklistTab === 'chores' ? 'active' : '') + '" data-action="list-tab" data-val="chores">家務分工</button>' +
          '</div>' +
          '<div class="data-list">' +
          items.map(function (it) {
            return '<div class="check-item ' + (it.done ? 'done' : '') + '" data-action="toggle-check" data-id="' + it.id + '" style="cursor:pointer">' +
              '<span class="check-box">' + (it.done ? '✓' : '') + '</span>' +
              '<span class="check-text">' + escapeHTML(it.text) + '</span>' +
              '<button class="card-tool-btn" data-action="del-check" data-id="' + it.id + '">✕</button></div>';
          }).join('') + '</div>' +
          '<div class="row-inline mt-8">' +
          '<input id="new-check-text" class="input" type="text" placeholder="新增項目…">' +
          '<button class="btn btn-primary btn-sm" data-action="add-check">加入</button></div>';
      }
    },

    meds: {
      title: '服藥提醒與 7 日紀錄',
      badge: function () { return ''; },
      render: function () {
        var labels = ['一', '二', '三', '四', '五', '六', '日'];
        return '<div class="data-list">' + state.meds.map(function (m) {
          var dots = m.days.map(function (v, idx) {
            return '<button class="med-dot ' + (v ? 'taken' : '') + '" data-action="toggle-med" data-id="' + m.id + '" data-day="' + idx + '">' + (v ? '✓' : labels[idx]) + '</button>';
          }).join('');
          return '<div class="data-row" style="align-items:flex-start">' +
            '<div class="row-main"><span class="row-title">' + escapeHTML(m.name) + ' · ' + escapeHTML(m.dose) + '</span>' +
            '<span class="row-sub">時間：' + escapeHTML(m.time) + '</span>' +
            '<div class="med-dots">' + dots + '</div></div></div>';
        }).join('') + '</div>' +
        '<div class="muted-note">免責聲明：此功能僅用作提醒及個人紀錄，不提供任何用藥建議。</div>';
      }
    },

    anniversaries: {
      title: '紀念日與倒數',
      badge: function () { return ''; },
      render: function () {
        var now = new Date();
        return '<div class="data-list">' + state.anniversaries.map(function (a) {
          var target = new Date(a.date + 'T00:00:00');
          var diff = Math.ceil((target - now) / 86400000);
          return '<div class="data-row">' +
            '<div class="row-main"><span class="row-title">' + escapeHTML(a.title) + '</span>' +
            '<span class="row-sub">' + escapeHTML(a.date) + (a.lunar ? ' · ' + escapeHTML(a.lunar) : '') + '</span></div>' +
            '<span class="eta-val">' + (diff >= 0 ? diff + ' 日' : '已過') + '</span></div>';
        }).join('') + '</div>';
      }
    },

    timer: {
      title: '計時器 / 秒錶 / 番茄鐘',
      badge: function () { return timerRunning ? '<span class="badge badge-warm">計時中</span>' : ''; },
      render: function () {
        var mm = String(Math.floor(timerSeconds / 60)).padStart(2, '0');
        var ss = String(timerSeconds % 60).padStart(2, '0');
        return '<div class="seg-tabs">' +
          '<button class="seg-btn ' + (timerMode === 'countdown' ? 'active' : '') + '" data-action="timer-mode" data-val="countdown">倒數</button>' +
          '<button class="seg-btn ' + (timerMode === 'pomodoro' ? 'active' : '') + '" data-action="timer-mode" data-val="pomodoro">番茄鐘</button>' +
          '<button class="seg-btn ' + (timerMode === 'stopwatch' ? 'active' : '') + '" data-action="timer-mode" data-val="stopwatch">秒錶</button>' +
          '</div>' +
          '<div id="timer-readout" class="timer-readout">' + mm + ':' + ss + '</div>' +
          (timerMode !== 'stopwatch'
            ? '<input id="timer-slider" class="timer-dial-slider" type="range" min="1" max="90" value="' + timerPresetMin + '">'
            : '') +
          '<div class="row-inline" style="justify-content:center">' +
          '<button class="btn btn-primary" data-action="timer-toggle">' + (timerRunning ? '暫停' : '開始') + '</button>' +
          '<button class="btn" data-action="timer-reset">重設</button>' +
          '</div>';
      }
    },

    clock: {
      title: '時鐘與世界時間',
      badge: function () { return ''; },
      render: function () {
        var now = new Date();
        var tz = state.location.timezone || 'Europe/London';
        var hh = new Intl.DateTimeFormat('en-GB', { hour: '2-digit', hour12: false, timeZone: tz }).format(now);
        var mm = new Intl.DateTimeFormat('en-GB', { minute: '2-digit', timeZone: tz }).format(now);
        var dateStr = new Intl.DateTimeFormat('zh-Hant', { weekday: 'long', month: 'long', day: 'numeric', timeZone: tz }).format(now);
        var lunar = getLunarDateString(now);

        var face = '';
        if (clockMode === 'flip') {
          face = '<div class="flip-clock"><div class="flip-digit" id="flip-hh">' + hh + '</div>' +
            '<span class="flip-colon">:</span>' +
            '<div class="flip-digit" id="flip-mm">' + mm + '</div></div>';
        } else {
          var hNum = parseInt(hh, 10) % 12;
          var mNum = parseInt(mm, 10);
          var hAng = hNum * 30 + mNum * 0.5;
          var mAng = mNum * 6;
          face = '<svg width="136" height="136" viewBox="0 0 120 120">' +
            '<circle cx="60" cy="60" r="54" fill="var(--bg-surface-alt)" stroke="var(--border-strong)" stroke-width="3"/>' +
            '<line x1="60" y1="60" x2="60" y2="30" stroke="var(--text-primary)" stroke-width="4" stroke-linecap="round" transform="rotate(' + hAng + ' 60 60)"/>' +
            '<line x1="60" y1="60" x2="60" y2="18" stroke="var(--accent)" stroke-width="2.5" stroke-linecap="round" transform="rotate(' + mAng + ' 60 60)"/>' +
            '<circle cx="60" cy="60" r="4" fill="var(--accent)"/></svg>';
        }

        var world = '<div class="world-grid">' + D.WORLD_CLOCKS.map(function (wc) {
          var wt = new Intl.DateTimeFormat('en-GB', { hour: '2-digit', minute: '2-digit', hour12: false, timeZone: wc.tz }).format(now);
          var hr = parseInt(wt.split(':')[0], 10);
          var isDay = hr >= 6 && hr < 19;
          return '<div class="world-item"><span>' + (isDay ? '☀️' : '🌙') + ' ' + escapeHTML(wc.city) + '</span>' +
            '<strong style="font-family:var(--font-mono)">' + wt + '</strong></div>';
        }).join('') + '</div>';

        return '<div class="seg-tabs">' +
          '<button class="seg-btn ' + (clockMode === 'flip' ? 'active' : '') + '" data-action="clock-mode" data-val="flip">翻頁鐘</button>' +
          '<button class="seg-btn ' + (clockMode === 'analog' ? 'active' : '') + '" data-action="clock-mode" data-val="analog">指針錶面</button>' +
          '</div>' +
          '<div class="clock-display">' + face +
          '<div class="mt-8" style="font-weight:600">' + escapeHTML(dateStr) + '</div>' +
          '<div class="row-sub">' + escapeHTML(lunar) + '</div>' +
          world + '</div>';
      }
    },

    photo: {
      title: '電子相框',
      badge: function () { return ''; },
      render: function () {
        var all = D.PHOTOS.concat(customPhotos);
        var p = all[photoIdx % all.length];
        return '<div class="photo-stage">' +
          '<img src="' + p.src + '" alt="' + escapeHTML(p.title) + '">' +
          '<div class="photo-caption"><strong>' + escapeHTML(p.title) + '</strong><br>' + escapeHTML(p.desc || '') + '</div></div>' +
          '<div class="row-inline mt-8" style="justify-content:space-between">' +
          '<div class="row-inline">' +
          '<button class="btn btn-sm" data-action="photo-prev">上一張</button>' +
          '<button class="btn btn-sm" data-action="photo-next">下一張</button>' +
          '</div>' +
          '<label class="btn btn-sm" style="cursor:pointer">加入相片<input id="photo-upload" type="file" accept="image/*" style="display:none"></label>' +
          '</div>';
      }
    },

    almanac: {
      title: '每日圖鑑',
      badge: function () { return ''; },
      render: function () {
        var a = D.ALMANAC[almanacIdx % D.ALMANAC.length];
        return '<div class="photo-stage" style="height:145px">' +
          '<img src="' + a.img + '" alt="' + escapeHTML(a.title) + '">' +
          '<div class="photo-caption"><span class="badge badge-warm">' + escapeHTML(a.cat) + '</span> ' + escapeHTML(a.title) + '</div></div>' +
          '<div class="mt-8" style="font-size:13px;line-height:1.55">' + escapeHTML(a.body) + '</div>' +
          '<div class="mt-8"><button class="btn btn-sm" data-action="almanac-next">看另一則</button></div>';
      }
    },

    verse: {
      title: '每日聖經金句',
      badge: function () { return '<span class="badge badge-demo">中英對照</span>'; },
      render: function () {
        var v = D.VERSES[verseIdx % D.VERSES.length];
        return '<div class="verse-zh">「' + escapeHTML(v.zh) + '」</div>' +
          '<div class="verse-en">"' + escapeHTML(v.en) + '"</div>' +
          '<div class="row-inline mt-12" style="justify-content:space-between">' +
          '<span class="row-sub"><strong>' + escapeHTML(v.ref) + '</strong></span>' +
          '<button class="btn btn-sm" data-action="verse-next">下一句</button></div>' +
          '<div class="muted-note">離線收錄新標點和合本 / World English Bible 精選經文。</div>';
      }
    },

    sounds: {
      title: '放鬆聲音與即時爵士樂',
      badge: function () { return window.OPAD_AUDIO.isPlaying() ? '<span class="badge badge-live">播放中</span>' : ''; },
      render: function () {
        var vols = window.OPAD_AUDIO.getVolumes();
        var playing = window.OPAD_AUDIO.isPlaying();
        return '<div class="sound-row"><label>🌧️ 雨聲</label><input type="range" min="0" max="100" value="' + Math.round(vols.rain * 100) + '" data-sound="rain"></div>' +
          '<div class="sound-row"><label>🌊 海浪</label><input type="range" min="0" max="100" value="' + Math.round(vols.ocean * 100) + '" data-sound="ocean"></div>' +
          '<div class="sound-row"><label>🌀 風扇</label><input type="range" min="0" max="100" value="' + Math.round(vols.fan * 100) + '" data-sound="fan"></div>' +
          '<div class="sound-row"><label>🎷 爵士樂</label><input type="range" min="0" max="100" value="' + Math.round(vols.jazz * 100) + '" data-sound="jazz"></div>' +
          '<div class="row-inline mt-8" style="justify-content:space-between">' +
          '<button class="btn btn-primary btn-sm" data-action="audio-toggle">' + (playing ? '停止播放' : '開始播放') + '</button>' +
          '<select id="sleep-select" class="select" style="width:auto">' +
          '<option value="0"' + (sleepMinutes === 0 ? ' selected' : '') + '>不自動停止</option>' +
          '<option value="15"' + (sleepMinutes === 15 ? ' selected' : '') + '>15 分鐘後停止</option>' +
          '<option value="30"' + (sleepMinutes === 30 ? ' selected' : '') + '>30 分鐘後停止</option>' +
          '<option value="60"' + (sleepMinutes === 60 ? ' selected' : '') + '>60 分鐘後停止</option>' +
          '</select></div>';
      }
    },

    wifi: {
      title: '訪客 Wi-Fi 二維碼',
      badge: function () { return '<span class="badge badge-live">離線可用</span>'; },
      render: function () {
        var w = state.wifi;
        var payload = 'WIFI:T:' + (w.enc || 'WPA') + ';S:' + w.ssid + ';P:' + w.password + ';;';
        var svg = window.OPAD_QR.renderSVG(payload, 140);
        return '<div class="qr-layout">' +
          '<div class="qr-box">' + svg + '</div>' +
          '<div style="flex:1;min-width:170px;display:flex;flex-direction:column;gap:7px">' +
          '<label class="row-sub">網絡名稱 (SSID)<input id="wifi-ssid" class="input" value="' + escapeHTML(w.ssid) + '"></label>' +
          '<label class="row-sub">密碼<input id="wifi-pass" class="input" value="' + escapeHTML(w.password) + '"></label>' +
          '<button class="btn btn-primary btn-sm" data-action="save-wifi">更新二維碼</button>' +
          '</div></div>';
      }
    },

    homecontrol: {
      title: '家居控制中心',
      badge: function () { return state.haUrl ? '<span class="badge badge-live">已設定 HA</span>' : '<span class="badge badge-demo">模擬介面</span>'; },
      render: function () {
        var scenes = '<div class="row-inline" style="flex-wrap:wrap;margin-bottom:12px">' +
          '<button class="btn btn-sm" data-action="home-scene" data-scene="home">🏠 回家模式</button>' +
          '<button class="btn btn-sm" data-action="home-scene" data-scene="sleep">🌙 睡覺模式</button>' +
          '<button class="btn btn-sm" data-action="home-scene" data-scene="away">🚪 外出模式</button>' +
          '<button class="btn btn-sm" data-action="home-scene" data-scene="movie">🎬 睇戲模式</button>' +
          '</div>';
        var tiles = '<div class="home-grid">' + state.homeDevices.map(function (dev) {
          var isSec = dev.type === 'lock' || dev.type === 'garage';
          var cls = isSec ? (dev.locked ? 'locked' : 'unlocked') : (dev.on ? 'on' : '');
          var stateText = isSec
            ? (dev.locked ? '已上鎖 / 關閉' : '已解鎖 / 開啟')
            : (dev.type === 'ac' ? (dev.on ? '開啟 · ' + dev.val + '°C' : '關閉')
              : (dev.type === 'light' ? (dev.on ? '開啟 · ' + dev.val + '%' : '關閉')
                : (dev.on ? '開啟' : '關閉')));
          return '<button class="home-tile ' + cls + '" data-action="toggle-device" data-id="' + dev.id + '">' +
            '<span class="tile-icon">' + dev.icon + '</span>' +
            '<span class="tile-name">' + escapeHTML(dev.name) + '</span>' +
            '<span class="tile-state">' + escapeHTML(stateText) + '</span>' +
            (isSec ? '<span class="badge badge-warn" style="align-self:flex-start">需再次確認</span>' : '') +
            '</button>';
        }).join('') + '</div>';
        return scenes + tiles +
          '<div class="muted-note">提示：網頁版不能直接控制 Apple「家居」HomeKit；如家中有 Home Assistant / Homebridge，可在右上角「設定」填入伺服器位址作連動。操作大門鎖及車房捲門前會強制要求再次確認。</div>';
      }
    },

    markets: {
      title: '投資資訊與走勢',
      badge: function () { return '<span class="badge badge-demo">示範報價 · 有延遲</span>'; },
      render: function () {
        return '<div class="market-grid">' + D.MARKETS.map(function (m) {
          return '<div class="market-card">' +
            '<div class="market-sym">' + escapeHTML(m.sym) + '</div>' +
            '<div class="market-name">' + escapeHTML(m.name) + '</div>' +
            '<div class="market-price">' + escapeHTML(m.price) + '</div>' +
            '<div class="market-chg ' + (m.up ? 'up' : 'dn') + '">' + escapeHTML(m.chg) + '</div>' +
            '<div style="height:36px;margin-top:4px">' + makeSparklineSVG(m.spark, m.up ? '#2a6f4e' : '#b33a2e', m.up ? 'rgba(42,111,78,0.12)' : 'rgba(179,58,46,0.12)') + '</div>' +
            '</div>';
        }).join('') + '</div>' +
        '<div class="muted-note">免責聲明：涵蓋港股、美股、英國富時指數、外匯、商品及加密貨幣。部分報價有延遲，僅供參考，並不構成投資建議。</div>';
      }
    }
  };

  /* =========================================================
   * Board Rendering & Drag/Size Layout Manager
   * ========================================================= */
  function renderBoard() {
    var grid = document.getElementById('board-grid');
    if (!grid) return;
    var layout = getCurrentLayout();
    grid.innerHTML = layout.map(function (entry, idx) {
      var def = CARDS[entry.id];
      if (!def) return '';
      var sizeLabel = entry.size === 'sm' ? '小' : (entry.size === 'md' ? '中' : (entry.size === 'lg' ? '大' : '全寬'));
      return '<article class="card" data-card-id="' + entry.id + '" data-size="' + entry.size + '" draggable="' + (editMode ? 'true' : 'false') + '">' +
        '<div class="card-header">' +
        '<div class="card-title-group"><h2 class="card-title">' + escapeHTML(def.title) + '</h2>' + (def.badge ? def.badge() : '') + '</div>' +
        '<div class="card-actions">' +
        '<div class="edit-controls">' +
        '<button class="card-tool-btn" data-action="move-card" data-dir="-1" data-idx="' + idx + '" title="移前">◀</button>' +
        '<button class="card-tool-btn" data-action="move-card" data-dir="1" data-idx="' + idx + '" title="移後">▶</button>' +
        '<button class="card-tool-btn" data-action="cycle-size" data-idx="' + idx + '" title="調整大小">' + sizeLabel + '</button>' +
        '</div>' +
        '<button class="card-tool-btn" data-action="focus-card" data-id="' + entry.id + '" title="專注模式放大查看">⤢</button>' +
        '</div></div>' +
        '<div class="card-body">' + def.render() + '</div>' +
        '</article>';
    }).join('');

    if (editMode) bindDragEvents();
    bindCardInputs();
  }

  function bindDragEvents() {
    var cards = document.querySelectorAll('#board-grid .card');
    cards.forEach(function (card) {
      card.addEventListener('dragstart', function () {
        dragCardId = card.getAttribute('data-card-id');
        card.style.opacity = '0.5';
      });
      card.addEventListener('dragend', function () {
        card.style.opacity = '1';
        dragCardId = null;
      });
      card.addEventListener('dragover', function (e) {
        e.preventDefault();
      });
      card.addEventListener('drop', function (e) {
        e.preventDefault();
        var targetId = card.getAttribute('data-card-id');
        if (!dragCardId || dragCardId === targetId) return;
        var layout = getCurrentLayout();
        var fromIdx = layout.findIndex(function (x) { return x.id === dragCardId; });
        var toIdx = layout.findIndex(function (x) { return x.id === targetId; });
        if (fromIdx < 0 || toIdx < 0) return;
        var moved = layout.splice(fromIdx, 1)[0];
        layout.splice(toIdx, 0, moved);
        saveState();
        renderBoard();
      });
    });
  }

  function bindCardInputs() {
    var slider = document.getElementById('timer-slider');
    if (slider) {
      slider.addEventListener('input', function () {
        timerPresetMin = parseInt(slider.value, 10);
        if (!timerRunning) {
          timerSeconds = timerPresetMin * 60;
          updateTimerReadout();
        }
      });
    }

    document.querySelectorAll('[data-sound]').forEach(function (el) {
      el.addEventListener('input', function () {
        window.OPAD_AUDIO.setVolume(el.getAttribute('data-sound'), parseInt(el.value, 10) / 100);
      });
    });

    var sleepSel = document.getElementById('sleep-select');
    if (sleepSel) {
      sleepSel.addEventListener('change', function () {
        sleepMinutes = parseInt(sleepSel.value, 10);
        window.OPAD_AUDIO.setSleepTimer(sleepMinutes, function () {
          showToast('定時停止播放已完成');
          renderBoard();
        });
        if (sleepMinutes > 0) showToast('將於 ' + sleepMinutes + ' 分鐘後自動停止播放');
      });
    }

    var upload = document.getElementById('photo-upload');
    if (upload) {
      upload.addEventListener('change', function () {
        var file = upload.files && upload.files[0];
        if (!file) return;
        var reader = new FileReader();
        reader.onload = function (ev) {
          customPhotos.push({ src: ev.target.result, title: file.name, desc: '已加入本機相框' });
          photoIdx = D.PHOTOS.length + customPhotos.length - 1;
          renderBoard();
          showToast('已加入相片到相框');
        };
        reader.readAsDataURL(file);
      });
    }
  }

  function updateTimerReadout() {
    var mm = String(Math.floor(timerSeconds / 60)).padStart(2, '0');
    var ss = String(timerSeconds % 60).padStart(2, '0');
    document.querySelectorAll('#timer-readout').forEach(function (el) {
      el.textContent = mm + ':' + ss;
    });
  }

  function toggleTimer() {
    if (timerRunning) {
      clearInterval(timerInterval);
      timerInterval = null;
      timerRunning = false;
    } else {
      timerRunning = true;
      timerInterval = setInterval(function () {
        if (timerMode === 'stopwatch') {
          timerSeconds++;
        } else {
          if (timerSeconds > 0) timerSeconds--;
          else {
            clearInterval(timerInterval);
            timerInterval = null;
            timerRunning = false;
            showToast('計時完成！');
          }
        }
        updateTimerReadout();
      }, 1000);
    }
    renderBoard();
    if (focusCardId === 'timer') openFocusModal('timer');
  }

  /* =========================================================
   * Modals: Focus Mode, Settings, Location, Security Confirm
   * ========================================================= */
  function openModal(title, html, isFocus) {
    var backdrop = document.getElementById('modal-backdrop');
    var panel = document.getElementById('modal-panel');
    document.getElementById('modal-title').textContent = title;
    document.getElementById('modal-body').innerHTML = html;
    panel.classList.toggle('focus-panel', !!isFocus);
    backdrop.classList.add('open');
    backdrop.setAttribute('aria-hidden', 'false');
  }

  function closeModal() {
    var backdrop = document.getElementById('modal-backdrop');
    backdrop.classList.remove('open');
    backdrop.setAttribute('aria-hidden', 'true');
    focusCardId = null;
  }

  function openFocusModal(cardId) {
    var def = CARDS[cardId];
    if (!def) return;
    focusCardId = cardId;
    openModal(def.title + ' · 專注模式', def.render(), true);
  }

  function openLocationModal() {
    var presets = D.PRESET_LOCATIONS.map(function (p, i) {
      var active = p.name === state.location.name ? 'btn-primary' : '';
      return '<button class="btn btn-sm ' + active + '" data-action="pick-loc" data-idx="' + i + '">' + escapeHTML(p.name) + '</button>';
    }).join('');
    openModal('地點設定（預設 Surbiton, London）',
      '<div class="setting-group">' +
      '<div class="row-sub">目前位置：<strong>' + escapeHTML(state.location.name) + '</strong>（' + state.location.lat.toFixed(4) + ', ' + state.location.lon.toFixed(4) + '）</div>' +
      '<button class="btn btn-primary" data-action="use-gps">📍 使用目前 iPad GPS 位置</button>' +
      '</div>' +
      '<div class="setting-group"><div class="row-sub">或選擇常用地點：</div>' +
      '<div class="row-inline" style="flex-wrap:wrap">' + presets + '</div></div>' +
      '<div class="muted-note">注意：使用 iPad GPS 定位需要於 Safari 允許「位置」權限。天氣與空氣質素會自動跟隨所選地點更新。</div>',
      false
    );
  }

  function openSettingsModal() {
    openModal('系統設定',
      '<div class="setting-group">' +
      '<div class="setting-row"><div><strong>效能模式（舊機推薦）</strong><div class="row-sub">減少動畫與陰影，適合 iPad Air 2 / mini 4</div></div>' +
      '<label class="switch"><input id="set-perf" type="checkbox"' + (state.perfMode ? ' checked' : '') + '><span class="slider-toggle"></span></label></div>' +
      '<div class="setting-row"><div><strong>夜間模式</strong><div class="row-sub">低藍光暖色深色主題</div></div>' +
      '<label class="switch"><input id="set-night" type="checkbox"' + (state.nightMode ? ' checked' : '') + '><span class="slider-toggle"></span></label></div>' +
      '<div class="setting-row"><div><strong>底部滾動資訊欄</strong><div class="row-sub">顯示新聞與報價跑馬燈</div></div>' +
      '<label class="switch"><input id="set-ticker" type="checkbox"' + (state.showTicker ? ' checked' : '') + '><span class="slider-toggle"></span></label></div>' +
      '<div class="setting-row"><div><strong>螢幕常亮（防止休眠）</strong><div class="row-sub">使用 Wake Lock API（iPadOS 16.4+）；舊機請同時將 iPad「自動鎖定」設為「永不」</div></div>' +
      '<label class="switch"><input id="set-awake" type="checkbox"' + (state.keepAwake !== false ? ' checked' : '') + '><span class="slider-toggle"></span></label></div>' +
      '</div>' +
      '<div class="setting-group">' +
      '<div class="setting-row"><div><strong>螢幕調暗程度</strong></div><span id="dim-val">' + state.dimLevel + '%</span></div>' +
      '<input id="set-dim" type="range" min="0" max="65" value="' + state.dimLevel + '" style="width:100%;accent-color:var(--accent)">' +
      '<div class="setting-row"><div><strong>夜間自動調光（22:00–07:00）</strong></div>' +
      '<label class="switch"><input id="set-autodim" type="checkbox"' + (state.autoDim ? ' checked' : '') + '><span class="slider-toggle"></span></label></div>' +
      '</div>' +
      '<div class="setting-group">' +
      '<strong>Surbiton → Waterloo 火車實時班次（可選）</strong>' +
      '<div class="row-sub">填入免費 Rail Data Marketplace Consumer Key（Live Departure Board），即可直接顯示實時月台與延誤：</div>' +
      '<input id="set-rail-key" class="input" placeholder="x-apikey (Consumer Key)" value="' + escapeHTML(state.railApiKey || '') + '">' +
      '<button class="btn btn-sm btn-primary" data-action="save-rail" style="align-self:flex-start">儲存並更新班次</button>' +
      '</div>' +
      '<div class="setting-group">' +
      '<strong>Home Assistant 連動（可選）</strong>' +
      '<div class="row-sub">如欲連接家中 Apple「家居」或 Home Assistant，可填入位址：</div>' +
      '<input id="set-ha-url" class="input" placeholder="http://homeassistant.local:8123" value="' + escapeHTML(state.haUrl || '') + '">' +
      '<button class="btn btn-sm btn-primary" data-action="save-ha" style="align-self:flex-start">儲存設定</button>' +
      '</div>',
      false
    );

    document.getElementById('set-perf').addEventListener('change', function (e) {
      state.perfMode = e.target.checked; saveState(); applyThemeAndPrefs();
    });
    document.getElementById('set-night').addEventListener('change', function (e) {
      state.nightMode = e.target.checked; saveState(); applyThemeAndPrefs();
    });
    document.getElementById('set-ticker').addEventListener('change', function (e) {
      state.showTicker = e.target.checked; saveState(); applyThemeAndPrefs();
    });
    document.getElementById('set-awake').addEventListener('change', function (e) {
      state.keepAwake = e.target.checked; saveState(); syncWakeLock();
      showToast(state.keepAwake ? '已開啟螢幕常亮' : '已關閉螢幕常亮');
    });
    document.getElementById('set-dim').addEventListener('input', function (e) {
      state.dimLevel = parseInt(e.target.value, 10);
      document.getElementById('dim-val').textContent = state.dimLevel + '%';
      saveState(); applyThemeAndPrefs();
    });
    document.getElementById('set-autodim').addEventListener('change', function (e) {
      state.autoDim = e.target.checked; saveState(); applyThemeAndPrefs();
    });
  }

  function confirmSecurityAction(dev) {
    var verb = dev.locked ? '解鎖 / 開啟' : '上鎖 / 關閉';
    openModal('安全操作確認',
      '<p style="font-size:15px;line-height:1.6">您確定要將 <strong>' + escapeHTML(dev.name) + '</strong> 切換為 <strong>' + verb + '</strong> 嗎？</p>' +
      '<div class="row-inline mt-12" style="justify-content:flex-end">' +
      '<button class="btn" data-action="modal-cancel">取消</button>' +
      '<button class="btn btn-danger" data-action="confirm-device" data-id="' + dev.id + '">確認執行</button>' +
      '</div>',
      false
    );
  }

  /* =========================================================
   * Event Delegation
   * ========================================================= */
  document.addEventListener('click', function (e) {
    var tab = e.target.closest('.page-tab');
    if (tab) {
      state.page = tab.getAttribute('data-page');
      saveState();
      applyThemeAndPrefs();
      renderBoard();
      return;
    }

    var actionEl = e.target.closest('[data-action]');
    if (!actionEl) return;
    var act = actionEl.getAttribute('data-action');

    if (act === 'weather-tab') { weatherTab = actionEl.getAttribute('data-val'); renderBoard(); }
    else if (act === 'transit-tab') { transitTab = actionEl.getAttribute('data-val'); renderBoard(); }
    else if (act === 'travel-tab') { travelTab = actionEl.getAttribute('data-val'); renderBoard(); }
    else if (act === 'queue-tab') { queueTab = actionEl.getAttribute('data-val'); renderBoard(); }
    else if (act === 'list-tab') { checklistTab = actionEl.getAttribute('data-val'); renderBoard(); }
    else if (act === 'clock-mode') { clockMode = actionEl.getAttribute('data-val'); renderBoard(); }
    else if (act === 'focus-card') { openFocusModal(actionEl.getAttribute('data-id')); }
    else if (act === 'photo-next') { photoIdx++; renderBoard(); }
    else if (act === 'photo-prev') { photoIdx = Math.max(0, photoIdx - 1); renderBoard(); }
    else if (act === 'almanac-next') { almanacIdx++; renderBoard(); }
    else if (act === 'verse-next') { verseIdx++; renderBoard(); }
    else if (act === 'modal-cancel') { closeModal(); }
    else if (act === 'audio-toggle') {
      var playing = window.OPAD_AUDIO.toggle();
      showToast(playing ? '開始播放放鬆聲音' : '已停止播放');
      renderBoard();
    }
    else if (act === 'timer-mode') {
      timerMode = actionEl.getAttribute('data-val');
      timerRunning = false;
      clearInterval(timerInterval);
      timerInterval = null;
      if (timerMode === 'stopwatch') timerSeconds = 0;
      else if (timerMode === 'pomodoro') { timerPresetMin = 25; timerSeconds = 1500; }
      else { timerPresetMin = 10; timerSeconds = 600; }
      renderBoard();
    }
    else if (act === 'timer-toggle') { toggleTimer(); }
    else if (act === 'timer-reset') {
      clearInterval(timerInterval);
      timerInterval = null;
      timerRunning = false;
      timerSeconds = timerMode === 'stopwatch' ? 0 : timerPresetMin * 60;
      renderBoard();
    }
    else if (act === 'add-note') {
      var inp = document.getElementById('new-note-text');
      var val = inp && inp.value.trim();
      if (!val) return;
      var tints = ['yellow', 'blue', 'green'];
      state.notes.unshift({ id: 'n' + Date.now(), text: val, tint: tints[state.notes.length % tints.length] });
      saveState(); renderBoard();
    }
    else if (act === 'del-note') {
      var nid = actionEl.getAttribute('data-id');
      state.notes = state.notes.filter(function (n) { return n.id !== nid; });
      saveState(); renderBoard();
    }
    else if (act === 'add-check') {
      var cinp = document.getElementById('new-check-text');
      var cval = cinp && cinp.value.trim();
      if (!cval) return;
      state.checklists[checklistTab].push({ id: 'c' + Date.now(), text: cval, done: false });
      saveState(); renderBoard();
    }
    else if (act === 'toggle-check') {
      if (e.target.closest('[data-action="del-check"]')) return;
      var cid = actionEl.getAttribute('data-id');
      state.checklists[checklistTab].forEach(function (it) { if (it.id === cid) it.done = !it.done; });
      saveState(); renderBoard();
    }
    else if (act === 'del-check') {
      var dcid = actionEl.getAttribute('data-id');
      state.checklists[checklistTab] = state.checklists[checklistTab].filter(function (it) { return it.id !== dcid; });
      saveState(); renderBoard();
    }
    else if (act === 'add-event') {
      var einp = document.getElementById('new-event-title');
      var evalTxt = einp && einp.value.trim();
      if (!evalTxt) return;
      state.events.push({ id: 'e' + Date.now(), dayOffset: 0, time: '18:00', title: evalTxt, member: '全家', color: '#1d5b54' });
      saveState(); renderBoard();
    }
    else if (act === 'del-event') {
      var eid = actionEl.getAttribute('data-id');
      state.events = state.events.filter(function (ev) { return ev.id !== eid; });
      saveState(); renderBoard();
    }
    else if (act === 'toggle-med') {
      var mid = actionEl.getAttribute('data-id');
      var dayIdx = parseInt(actionEl.getAttribute('data-day'), 10);
      state.meds.forEach(function (m) {
        if (m.id === mid) m.days[dayIdx] = m.days[dayIdx] ? 0 : 1;
      });
      saveState(); renderBoard();
    }
    else if (act === 'save-wifi') {
      state.wifi.ssid = (document.getElementById('wifi-ssid').value || '').trim();
      state.wifi.password = (document.getElementById('wifi-pass').value || '').trim();
      saveState(); renderBoard(); showToast('Wi-Fi 二維碼已更新');
    }
    else if (act === 'toggle-device') {
      var devId = actionEl.getAttribute('data-id');
      var dev = state.homeDevices.find(function (d) { return d.id === devId; });
      if (!dev) return;
      if (dev.type === 'lock' || dev.type === 'garage') {
        confirmSecurityAction(dev);
      } else {
        dev.on = !dev.on;
        saveState(); renderBoard();
        showToast(dev.name + (dev.on ? ' 已開啟' : ' 已關閉'));
      }
    }
    else if (act === 'confirm-device') {
      var cdid = actionEl.getAttribute('data-id');
      var cdev = state.homeDevices.find(function (d) { return d.id === cdid; });
      if (cdev) {
        cdev.locked = !cdev.locked;
        saveState(); renderBoard();
        showToast(cdev.name + (cdev.locked ? ' 已上鎖 / 關閉' : ' 已解鎖 / 開啟'));
      }
      closeModal();
    }
    else if (act === 'home-scene') {
      var scene = actionEl.getAttribute('data-scene');
      state.homeDevices.forEach(function (d) {
        if (d.type === 'lock' || d.type === 'garage') return;
        if (scene === 'sleep') d.on = false;
        else if (scene === 'away') d.on = false;
        else if (scene === 'home') d.on = (d.type === 'light' || d.type === 'ac');
        else if (scene === 'movie') d.on = (d.id === 'd2');
      });
      saveState(); renderBoard(); showToast('已執行家居場景');
    }
    else if (act === 'move-card') {
      var idx = parseInt(actionEl.getAttribute('data-idx'), 10);
      var dir = parseInt(actionEl.getAttribute('data-dir'), 10);
      var lay = getCurrentLayout();
      var nIdx = idx + dir;
      if (nIdx >= 0 && nIdx < lay.length) {
        var tmp = lay[idx]; lay[idx] = lay[nIdx]; lay[nIdx] = tmp;
        saveState(); renderBoard();
      }
    }
    else if (act === 'cycle-size') {
      var sIdx = parseInt(actionEl.getAttribute('data-idx'), 10);
      var sizes = ['sm', 'md', 'lg', 'full'];
      var sLay = getCurrentLayout();
      var curPos = sizes.indexOf(sLay[sIdx].size);
      sLay[sIdx].size = sizes[(curPos + 1) % sizes.length];
      saveState(); renderBoard();
    }
    else if (act === 'pick-loc') {
      var pIdx = parseInt(actionEl.getAttribute('data-idx'), 10);
      var preset = D.PRESET_LOCATIONS[pIdx];
      if (preset) {
        state.location = { name: preset.name, shortName: preset.name.split(',')[0], lat: preset.lat, lon: preset.lon, timezone: preset.timezone, source: 'manual' };
        saveState(); applyThemeAndPrefs(); closeModal(); refreshLiveData();
        showToast('地點已切換為 ' + preset.name);
      }
    }
    else if (act === 'use-gps') {
      showToast('正在偵測 iPad 位置…');
      window.OPAD_LIVE.detectCurrentLocation().then(function (loc) {
        state.location = loc;
        saveState(); applyThemeAndPrefs(); closeModal(); refreshLiveData();
        showToast('已更新為：' + loc.name);
      }).catch(function (err) {
        showToast('無法定位：' + err.message);
      });
    }
    else if (act === 'open-settings') {
      openSettingsModal();
    }
    else if (act === 'refresh-rail') {
      refreshRailData(true);
    }
    else if (act === 'save-rail') {
      var railInp = document.getElementById('set-rail-key');
      state.railApiKey = railInp ? railInp.value.trim() : '';
      saveState();
      refreshRailData(true);
      showToast(state.railApiKey ? '已儲存 Rail API Key，正在更新班次…' : '已清除 API Key，改用示範班次');
    }
    else if (act === 'save-ha') {
      var haInp = document.getElementById('set-ha-url');
      state.haUrl = haInp ? haInp.value.trim() : '';
      saveState(); renderBoard(); showToast('Home Assistant 設定已儲存');
    }
  });

  // Topbar Buttons
  document.getElementById('location-btn').addEventListener('click', openLocationModal);
  document.getElementById('btn-settings').addEventListener('click', openSettingsModal);
  document.getElementById('btn-night').addEventListener('click', function () {
    state.nightMode = !state.nightMode;
    saveState(); applyThemeAndPrefs();
  });
  document.getElementById('btn-edit').addEventListener('click', function () {
    editMode = !editMode;
    applyThemeAndPrefs(); renderBoard();
  });
  document.getElementById('btn-done-edit').addEventListener('click', function () {
    editMode = false;
    applyThemeAndPrefs(); renderBoard();
  });
  document.getElementById('btn-reset-layout').addEventListener('click', function () {
    var orient = getOrientation();
    state.layouts[orient][state.page] = clone(D.DEFAULT_LAYOUTS[orient][state.page]);
    saveState(); renderBoard(); showToast('已重設此頁版面');
  });
  document.getElementById('modal-close').addEventListener('click', closeModal);
  document.getElementById('modal-backdrop').addEventListener('click', function (e) {
    if (e.target === e.currentTarget) closeModal();
  });

  function updateClocks() {
    var now = new Date();
    var tz = state.location.timezone || 'Europe/London';
    var hh = new Intl.DateTimeFormat('en-GB', { hour: '2-digit', hour12: false, timeZone: tz }).format(now);
    var mm = new Intl.DateTimeFormat('en-GB', { minute: '2-digit', timeZone: tz }).format(now);
    var mini = document.getElementById('mini-clock');
    if (mini) mini.textContent = hh + ':' + mm;
    var fhh = document.getElementById('flip-hh');
    var fmm = document.getElementById('flip-mm');
    if (fhh) fhh.textContent = hh;
    if (fmm) fmm.textContent = mm;
  }

  function refreshRailData(notify) {
    window.OPAD_LIVE.fetchSWRStatus().then(function (st) {
      swrStatus = st;
      if (state.page === 'commute' || state.page === 'main') renderBoard();
      if (notify) showToast('SWR 狀態已更新：' + st.status);
    }).catch(function () {});

    if (state.railApiKey) {
      window.OPAD_LIVE.fetchSurbitonToWaterloo(state.railApiKey).then(function (board) {
        surWaterlooData = board;
        if (state.page === 'commute' || state.page === 'main') renderBoard();
        if (notify) showToast('已更新 Surbiton → Waterloo 實時班次');
      }).catch(function () {
        surWaterlooData = { source: 'demo', updatedAt: '', services: [] };
        if (notify) showToast('未能讀取實時班次，請檢查 Rail API Key');
      });
    } else {
      surWaterlooData = { source: 'demo', updatedAt: '', services: [] };
      if (state.page === 'commute' || state.page === 'main') renderBoard();
    }
  }

  function refreshLiveData() {
    var loc = state.location;
    window.OPAD_LIVE.fetchWeather(loc.lat, loc.lon).then(function (w) {
      weatherData = w;
      renderTicker();
      if (state.page === 'commute' || state.page === 'main') renderBoard();
    }).catch(function () {
      weatherData = clone(D.FALLBACK_WEATHER);
      renderTicker();
    });

    window.OPAD_LIVE.fetchAirQuality(loc.lat, loc.lon, loc.shortName || loc.name).then(function (a) {
      airData = a;
      if (state.page === 'commute') renderBoard();
    }).catch(function () {
      airData = clone(D.FALLBACK_AIR);
    });

    refreshRailData(false);
  }

  window.addEventListener('resize', function () {
    applyThemeAndPrefs();
    renderBoard();
  });

  // Screen Wake Lock (prevents screen sleep on iPadOS 16.4+ Safari / PWA)
  var wakeLockSentinel = null;
  function syncWakeLock() {
    if (!('wakeLock' in navigator) || !navigator.wakeLock || !navigator.wakeLock.request) return;
    if (state.keepAwake === false) {
      if (wakeLockSentinel) {
        wakeLockSentinel.release().catch(function () {});
        wakeLockSentinel = null;
      }
      return;
    }
    if (document.visibilityState !== 'visible' || wakeLockSentinel) return;
    navigator.wakeLock.request('screen').then(function (sentinel) {
      wakeLockSentinel = sentinel;
      sentinel.addEventListener('release', function () {
        if (wakeLockSentinel === sentinel) wakeLockSentinel = null;
      });
    }).catch(function () {});
  }
  document.addEventListener('visibilitychange', syncWakeLock);
  document.addEventListener('touchstart', syncWakeLock, { passive: true });
  document.addEventListener('click', syncWakeLock, { passive: true });

  // Init
  applyThemeAndPrefs();
  renderBoard();
  renderTicker();
  updateClocks();
  refreshLiveData();
  syncWakeLock();

  setInterval(updateClocks, 15000);
  setInterval(refreshRailData, 120000); // every 2 minutes
  setInterval(refreshLiveData, 600000); // every 10 minutes
  setInterval(function () {
    if (!state.perfMode && state.page === 'life') {
      photoIdx++;
      var img = document.querySelector('.photo-stage img');
      if (img) renderBoard();
    }
  }, 18000);

  if ('serviceWorker' in navigator) {
    navigator.serviceWorker.register('./sw.js').catch(function () {});
  }
})();
