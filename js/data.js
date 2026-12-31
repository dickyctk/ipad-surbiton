/* oPad Data Layer — Default location: Surbiton, London (KT6) */
(function (global) {
  'use strict';

  var OPAD_DEFAULT_LOCATION = {
    name: 'Surbiton, London',
    shortName: 'Surbiton (KT6)',
    lat: 51.3941,
    lon: -0.3065,
    timezone: 'Europe/London',
    source: 'default' // 'default' | 'gps' | 'manual'
  };

  var OPAD_PRESET_LOCATIONS = [
    { name: 'Surbiton, London', lat: 51.3941, lon: -0.3065, timezone: 'Europe/London' },
    { name: 'Kingston upon Thames', lat: 51.4123, lon: -0.3007, timezone: 'Europe/London' },
    { name: 'Central London (Waterloo)', lat: 51.5033, lon: -0.1145, timezone: 'Europe/London' },
    { name: 'Wimbledon, London', lat: 51.4214, lon: -0.2064, timezone: 'Europe/London' },
    { name: 'Hong Kong (Tsim Sha Tsui)', lat: 22.2988, lon: 114.1722, timezone: 'Asia/Hong_Kong' }
  ];

  // Default card layouts saved separately for landscape and portrait
  var OPAD_DEFAULT_LAYOUTS = {
    landscape: {
      main: [
        { id: 'clock', size: 'md' },
        { id: 'weather', size: 'md' },
        { id: 'wifi', size: 'sm' },
        { id: 'transit', size: 'lg' }
      ],
      commute: [
        { id: 'weather', size: 'lg' },
        { id: 'air', size: 'sm' },
        { id: 'transit', size: 'md' },
        { id: 'traffic', size: 'md' },
        { id: 'travel', size: 'sm' },
        { id: 'queues', size: 'sm' },
        { id: 'tides', size: 'sm' }
      ],
      family: [
        { id: 'calendar', size: 'md' },
        { id: 'notes', size: 'md' },
        { id: 'checklists', size: 'md' },
        { id: 'meds', size: 'md' },
        { id: 'anniversaries', size: 'sm' },
        { id: 'timer', size: 'lg' }
      ],
      life: [
        { id: 'clock', size: 'md' },
        { id: 'photo', size: 'md' },
        { id: 'almanac', size: 'md' },
        { id: 'verse', size: 'md' },
        { id: 'sounds', size: 'md' },
        { id: 'wifi', size: 'md' }
      ],
      home: [
        { id: 'homecontrol', size: 'full' }
      ],
      markets: [
        { id: 'markets', size: 'full' }
      ]
    },
    portrait: {
      main: [
        { id: 'clock', size: 'full' },
        { id: 'weather', size: 'full' },
        { id: 'transit', size: 'full' },
        { id: 'wifi', size: 'full' }
      ],
      commute: [
        { id: 'weather', size: 'full' },
        { id: 'transit', size: 'full' },
        { id: 'air', size: 'md' },
        { id: 'tides', size: 'md' },
        { id: 'traffic', size: 'full' },
        { id: 'travel', size: 'md' },
        { id: 'queues', size: 'md' }
      ],
      family: [
        { id: 'notes', size: 'full' },
        { id: 'calendar', size: 'full' },
        { id: 'checklists', size: 'full' },
        { id: 'meds', size: 'full' },
        { id: 'timer', size: 'full' },
        { id: 'anniversaries', size: 'full' }
      ],
      life: [
        { id: 'clock', size: 'full' },
        { id: 'photo', size: 'full' },
        { id: 'sounds', size: 'full' },
        { id: 'verse', size: 'full' },
        { id: 'almanac', size: 'full' },
        { id: 'wifi', size: 'full' }
      ],
      home: [
        { id: 'homecontrol', size: 'full' }
      ],
      markets: [
        { id: 'markets', size: 'full' }
      ]
    }
  };

  var OPAD_FALLBACK_WEATHER = {
    source: 'demo',
    temp: 9,
    feelsLike: 6,
    humidity: 78,
    uv: 1,
    wind: 14,
    code: 3,
    condition: '多雲',
    warning: '無特別天氣警告',
    updatedAt: '示範數據',
    daily: [
      { day: '今日', icon: '☁️', hi: 10, lo: 5, rain: 20 },
      { day: '明日', icon: '🌧️', hi: 9, lo: 6, rain: 65 },
      { day: '週六', icon: '🌦️', hi: 11, lo: 6, rain: 40 },
      { day: '週日', icon: '⛅', hi: 10, lo: 4, rain: 15 },
      { day: '週一', icon: '🌤️', hi: 9, lo: 3, rain: 10 },
      { day: '週二', icon: '☁️', hi: 8, lo: 4, rain: 25 },
      { day: '週三', icon: '🌧️', hi: 9, lo: 5, rain: 70 },
      { day: '週四', icon: '⛅', hi: 10, lo: 4, rain: 20 },
      { day: '週五', icon: '☀️', hi: 11, lo: 4, rain: 5 }
    ]
  };

  var OPAD_FALLBACK_AIR = {
    source: 'demo',
    station: 'Kingston / Surbiton (就近)',
    aqi: 24,
    level: '良好',
    pm25: 6.8,
    pm10: 11.2,
    no2: 18.4,
    series: [22, 20, 19, 18, 21, 24, 29, 32, 28, 25, 23, 24]
  };

  var OPAD_TRANSIT_DATA = {
    rail: [
      { code: 'SWR', cls: 'rail', title: 'London Waterloo（快車）', sub: 'Surbiton 月台 2 · 經 Clapham Junction', eta: '4 分鐘' },
      { code: 'SWR', cls: 'rail', title: 'Woking / Guildford', sub: 'Surbiton 月台 3 · 慢車', eta: '8 分鐘' },
      { code: 'SWR', cls: 'rail', title: 'London Waterloo', sub: 'Surbiton 月台 2 · 經 Wimbledon', eta: '12 分鐘' },
      { code: 'SWR', cls: 'rail', title: 'Hampton Court', sub: 'Surbiton 月台 3 · 支線', eta: '19 分鐘' }
    ],
    bus: [
      { code: '281', cls: '', title: 'Hounslow / Twickenham', sub: 'Surbiton Station (Stop NB)', eta: '3 分鐘' },
      { code: '71', cls: '', title: 'Kingston Cromwell Rd', sub: 'Victoria Road (Stop NF)', eta: '5 分鐘' },
      { code: 'K2', cls: '', title: 'Kingston Hospital', sub: 'Claremont Road (Stop NR)', eta: '9 分鐘' },
      { code: '406', cls: '', title: 'Epsom / Ewell', sub: 'Surbiton Hill Rd', eta: '11 分鐘' },
      { code: '418', cls: '', title: 'Kingston / Tolworth', sub: 'Surbiton Station', eta: '14 分鐘' }
    ],
    tube: [
      { code: 'DIST', cls: 'tube', title: 'District Line（Richmond / Wimbledon）', sub: '良好服務 Good Service', eta: '正常' },
      { code: 'OVER', cls: '', title: 'Windrush Line（Overground）', sub: '良好服務 Good Service', eta: '正常' },
      { code: 'ELIZ', cls: 'rail', title: 'Elizabeth Line', sub: '良好服務 Good Service', eta: '正常' }
    ],
    ferry: [
      { code: 'THM', cls: 'ferry', title: 'Kingston ↔ Hampton Court', sub: 'Turks Launches · 冬季時間表', eta: '每 60 分' },
      { code: 'RB1', cls: 'ferry', title: 'Thames Clipper（Putney / Waterloo）', sub: '市區河船 · 正常班次', eta: '15 分鐘' }
    ]
  };

  var OPAD_TRAFFIC_DATA = [
    { road: 'A3 (Tolworth → Hook)', status: '順暢', level: 'live', time: '8 分鐘', note: '無意外報告' },
    { road: 'Kingston Bridge (A308)', status: '繁忙', level: 'warm', time: '14 分鐘', note: '往市中心方向車多' },
    { road: 'M25 (J9–J10 Wisley)', status: '慢駛', level: 'warn', time: '22 分鐘', note: '修路工程路段' },
    { road: 'A240 Ewell Road', status: '順暢', level: 'live', time: '6 分鐘', note: 'Surbiton 往 Tolworth' }
  ];

  var OPAD_TRAVEL_DATA = {
    flights: [
      { code: 'BA852', dest: 'LHR T5 · 往維也納', time: '18:20', status: '準時', cls: 'live' },
      { code: 'CX250', dest: 'LHR T3 · 往香港 HKG', time: '18:25', status: '登機中', cls: 'warm' },
      { code: 'VS206', dest: 'LHR T3 · 往香港 HKG', time: '21:15', status: '準時', cls: 'live' },
      { code: 'LGW', dest: 'Gatwick 機場快線', time: '48 分', status: '正常', cls: 'live' }
    ],
    eurostar: [
      { code: 'ES9032', dest: 'St Pancras → 巴黎北站', time: '18:31', status: '準時', cls: 'live' },
      { code: 'BORDER', dest: 'St Pancras 入境輪候', time: '~25 分', status: '一般', cls: 'warm' }
    ]
  };

  var OPAD_QUEUES_DATA = {
    hospital: [
      { name: 'Kingston Hospital A&E', wait: '約 2 小時 45 分', level: 'warm' },
      { name: 'St George\'s Hospital A&E', wait: '約 3 小時 15 分', level: 'warn' },
      { name: 'Queen Mary\'s Urgent Care', wait: '約 55 分鐘', level: 'live' }
    ],
    dining: [
      { name: 'The Antelope (Surbiton)', wait: '毋須等位', level: 'live' },
      { name: 'Gail\'s Bakery (Surbiton)', wait: '約 5 分鐘', level: 'live' },
      { name: 'Dishoom / Kingston 市中心', wait: '約 20 分鐘', level: 'warm' }
    ]
  };

  var OPAD_TIDE_DATA = {
    station: 'Richmond / Teddington Lock（泰晤士河）',
    high: '14:28 (2.4m)',
    low: '21:05 (0.4m)',
    nextHigh: '02:52 (2.2m)',
    points: [1.1, 0.7, 0.5, 0.8, 1.4, 2.0, 2.4, 2.1, 1.5, 0.9, 0.5, 0.4, 0.7, 1.3]
  };

  var OPAD_WORLD_CLOCKS = [
    { city: '倫敦 London', tz: 'Europe/London' },
    { city: '香港 Hong Kong', tz: 'Asia/Hong_Kong' },
    { city: '多倫多 Toronto', tz: 'America/Toronto' },
    { city: '悉尼 Sydney', tz: 'Australia/Sydney' },
    { city: '東京 Tokyo', tz: 'Asia/Tokyo' }
  ];

  var OPAD_PHOTOS = [
    {
      src: './assets/thames_surbiton.jpg',
      title: '泰晤士河畔黃昏 · Surbiton / Kingston',
      desc: '傍晚的河畔步道與垂柳，水面倒映著金色夕陽。'
    },
    {
      src: './assets/mountain.jpg',
      title: '晨霧山谷',
      desc: '日出前的淡薄山嵐，最適合作為客廳數碼相框的靜謐背景。'
    },
    {
      src: './assets/hk_harbour.jpg',
      title: '維多利亞港暮色',
      desc: '遠方家鄉的夜景記憶，跨時區也能望一眼熟悉的維港燈火。'
    }
  ];

  var OPAD_ALMANAC = [
    {
      cat: '英國自然',
      title: '垂柳（Weeping Willow）與泰晤士河',
      body: '在 Surbiton 至 Hampton Court 沿岸常見的垂柳，枝條柔韌，根系能穩固河岸土壤，春夏時為河畔步道遮蔭。',
      img: './assets/thames_surbiton.jpg'
    },
    {
      cat: '天文科普',
      title: '冬季大三角（Winter Triangle）',
      body: '北半球冬夜的晴朗夜空，抬頭可見由天狼星、參宿四及南河三組成的亮眼三角形，是倫敦郊外觀星的最佳指標。',
      img: './assets/mountain.jpg'
    },
    {
      cat: '城市記憶',
      title: '維多利亞港天星小輪',
      body: '自 1888 年起航行的天星小輪，見證兩岸高樓變遷，至今仍是往來中環、灣仔與尖沙咀最經典的慢速交通。',
      img: './assets/hk_harbour.jpg'
    }
  ];

  var OPAD_VERSES = [
    {
      ref: '詩篇 Psalm 23:1–2',
      zh: '耶和華是我的牧者，我必不致缺乏。他使我躺臥在青草地上，領我在可安歇的水邊。',
      en: 'Yahweh is my shepherd: I shall lack nothing. He makes me lie down in green pastures. He leads me beside still waters.'
    },
    {
      ref: '腓立比書 Philippians 4:6–7',
      zh: '應當一無掛慮，只要凡事藉著禱告、祈求，和感謝，將你們所要的告訴神。神所賜、出人意外的平安必在基督耶穌裡保守你們的心懷意念。',
      en: 'In nothing be anxious, but in everything, by prayer and petition with thanksgiving, let your requests be made known to God. And the peace of God, which surpasses all understanding, will guard your hearts and your thoughts in Christ Jesus.'
    },
    {
      ref: '箴言 Proverbs 3:5–6',
      zh: '你要專心仰賴耶和華，不可倚靠自己的聰明，在你一切所行的事上都要認定他，他必指引你的路。',
      en: 'Trust in Yahweh with all your heart, and don’t lean on your own understanding. In all your ways acknowledge him, and he will make your paths straight.'
    },
    {
      ref: '馬太福音 Matthew 11:28',
      zh: '凡勞苦擔重擔的人可以到我這裡來，我就使你們得安息。',
      en: 'Come to me, all you who labor and are heavily burdened, and I will give you rest.'
    }
  ];

  var OPAD_MARKETS = [
    { sym: 'FTSE 100', name: '英國富時 100', price: '8,264.30', chg: '+0.42%', up: true, spark: [8180, 8200, 8215, 8190, 8230, 8250, 8264] },
    { sym: 'S&P 500', name: '標普 500 指數', price: '5,972.15', chg: '+0.68%', up: true, spark: [5900, 5915, 5930, 5920, 5948, 5960, 5972] },
    { sym: 'HSI', name: '恒生指數', price: '20,059.95', chg: '-0.31%', up: false, spark: [20190, 20150, 20180, 20100, 20090, 20070, 20060] },
    { sym: 'GBP/HKD', name: '英鎊兌港元', price: '9.7420', chg: '+0.15%', up: true, spark: [9.71, 9.72, 9.71, 9.73, 9.735, 9.74, 9.742] },
    { sym: 'GBP/USD', name: '英鎊兌美元', price: '1.2545', chg: '+0.09%', up: true, spark: [1.251, 1.252, 1.250, 1.253, 1.252, 1.254, 1.2545] },
    { sym: 'GOLD', name: '黃金 (USD/oz)', price: '2,624.80', chg: '+0.54%', up: true, spark: [2598, 2605, 2602, 2612, 2618, 2620, 2624.8] },
    { sym: 'BTC', name: 'Bitcoin (GBP)', price: '74,980', chg: '-1.12%', up: false, spark: [76200, 75900, 75700, 75400, 75600, 75100, 74980] },
    { sym: '0700.HK', name: '騰訊控股', price: '417.60', chg: '+0.85%', up: true, spark: [410, 412, 411, 414, 415, 416, 417.6] },
    { sym: 'AAPL', name: 'Apple Inc.', price: '254.20', chg: '+0.33%', up: true, spark: [251, 252, 251.5, 253, 253.4, 253.8, 254.2] }
  ];

  var OPAD_TICKER_ITEMS = [
    '倫敦 Surbiton 天氣：即時連線 Open-Meteo 氣溫與九天預報',
    'SWR 南西鐵路：Surbiton 往 London Waterloo 班次大致正常',
    'FTSE 100  8,264.30 (+0.42%)',
    'GBP/HKD  9.7420 (+0.15%)',
    'HSI 恒指  20,059.95 (-0.31%)',
    '泰晤士河 Richmond 高潮時間 14:28 · 低潮 21:05',
    '提醒：部分金融報價有延遲，僅供參考'
  ];

  var OPAD_DEFAULT_STATE = {
    page: 'main',
    nightMode: false,
    perfMode: false,
    dimLevel: 0, // 0..65
    autoDim: false,
    autoDimStart: '22:00',
    autoDimEnd: '07:00',
    showTicker: true,
    keepAwake: true,
    haUrl: '',
    haToken: '',
    railApiKey: '',
    location: OPAD_DEFAULT_LOCATION,
    layouts: OPAD_DEFAULT_LAYOUTS,
    notes: [
      { id: 'n1', text: '晚飯在雪櫃，返來叮 3 分鐘', tint: 'yellow' },
      { id: 'n2', text: '倫敦落雨記得帶遮及防水外套', tint: 'blue' },
      { id: 'n3', text: '星期四記得推黑色垃圾桶出門口', tint: 'green' }
    ],
    checklists: {
      shopping: [
        { id: 'c1', text: '鮮奶（Waitrose / Sainsbury\'s）', done: false },
        { id: 'c2', text: '酸種麵包 Sourdough', done: true },
        { id: 'c3', text: '雞蛋一盒（6隻）', done: false }
      ],
      travel: [
        { id: 't1', text: '護照 / eVisa 資料', done: false },
        { id: 't2', text: 'Oyster / Contactless 卡', done: true },
        { id: 't3', text: '萬用轉插及充電線', done: false }
      ],
      chores: [
        { id: 'h1', text: '清洗咖啡機', done: false },
        { id: 'h2', text: '吸塵（客廳及玄關）', done: false },
        { id: 'h3', text: '換床單', done: true }
      ]
    },
    events: [
      { id: 'e1', dayOffset: 0, time: '09:30', title: '牙醫覆診（Kingston）', member: '爸', color: '#2d5a88' },
      { id: 'e2', dayOffset: 0, time: '16:00', title: '足球訓練', member: '仔', color: '#1d5b54' },
      { id: 'e3', dayOffset: 1, time: '19:00', title: '家庭晚餐', member: '全家', color: '#b5651d' },
      { id: 'e4', dayOffset: 3, time: '11:00', title: 'Bushy Park 散步', member: '全家', color: '#2a6f4e' },
      { id: 'e5', dayOffset: 5, time: '14:00', title: '與香港親友視像', member: '媽', color: '#8f4756' }
    ],
    meds: [
      { id: 'm1', name: '維他命 D3', dose: '1000 IU · 1粒', time: '08:30', days: [1, 1, 1, 1, 1, 0, 1] },
      { id: 'm2', name: '魚油 Omega-3', dose: '1粒（隨餐）', time: '19:30', days: [1, 0, 1, 1, 1, 1, 0] }
    ],
    anniversaries: [
      { id: 'a1', title: '農曆新年', date: '2027-02-06', lunar: '農曆正月初一' },
      { id: 'a2', title: '結婚周年紀念', date: '2027-05-18', lunar: '' },
      { id: 'a3', title: '暑假返香港探親', date: '2027-07-24', lunar: '' }
    ],
    wifi: {
      ssid: 'Surbiton-Guest',
      password: 'WelcomeHome2026',
      enc: 'WPA'
    },
    homeDevices: [
      { id: 'd1', name: '客廳主燈', type: 'light', icon: '💡', on: true, val: 75 },
      { id: 'd2', name: '餐桌吊燈', type: 'light', icon: '🛋️', on: false, val: 40 },
      { id: 'd3', name: '暖氣 / 冷氣', type: 'ac', icon: '🌡️', on: true, val: 20 },
      { id: 'd4', name: '循環風扇', type: 'fan', icon: '🌀', on: false, val: 2 },
      { id: 'd5', name: '咖啡機插座', type: 'plug', icon: '🔌', on: true, val: 1 },
      { id: 'd6', name: '大門門鎖', type: 'lock', icon: '🔒', locked: true },
      { id: 'd7', name: '車房捲門', type: 'garage', icon: '🚗', locked: true }
    ]
  };

  global.OPAD_DATA = {
    DEFAULT_LOCATION: OPAD_DEFAULT_LOCATION,
    PRESET_LOCATIONS: OPAD_PRESET_LOCATIONS,
    DEFAULT_LAYOUTS: OPAD_DEFAULT_LAYOUTS,
    FALLBACK_WEATHER: OPAD_FALLBACK_WEATHER,
    FALLBACK_AIR: OPAD_FALLBACK_AIR,
    TRANSIT_DATA: OPAD_TRANSIT_DATA,
    TRAFFIC_DATA: OPAD_TRAFFIC_DATA,
    TRAVEL_DATA: OPAD_TRAVEL_DATA,
    QUEUES_DATA: OPAD_QUEUES_DATA,
    TIDE_DATA: OPAD_TIDE_DATA,
    WORLD_CLOCKS: OPAD_WORLD_CLOCKS,
    PHOTOS: OPAD_PHOTOS,
    ALMANAC: OPAD_ALMANAC,
    VERSES: OPAD_VERSES,
    MARKETS: OPAD_MARKETS,
    TICKER_ITEMS: OPAD_TICKER_ITEMS,
    DEFAULT_STATE: OPAD_DEFAULT_STATE
  };
})(window);
