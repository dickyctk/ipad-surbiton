/* Live Data Fetchers — Open-Meteo Weather & Air Quality + Geolocation */
(function (global) {
  'use strict';

  var WMO_MAP = {
    0: { text: '晴朗', icon: '☀️' },
    1: { text: '大致天晴', icon: '🌤️' },
    2: { text: '局部多雲', icon: '⛅' },
    3: { text: '多雲', icon: '☁️' },
    45: { text: '有霧', icon: '🌫️' },
    48: { text: '濃霧', icon: '🌫️' },
    51: { text: '毛毛雨', icon: '🌦️' },
    53: { text: '微雨', icon: '🌦️' },
    55: { text: '細雨', icon: '🌧️' },
    61: { text: '小雨', icon: '🌧️' },
    63: { text: '中雨', icon: '🌧️' },
    65: { text: '大雨', icon: '🌧️' },
    71: { text: '小雪', icon: '❄️' },
    73: { text: '中雪', icon: '❄️' },
    75: { text: '大雪', icon: '❄️' },
    80: { text: '陣雨', icon: '🌦️' },
    81: { text: '間中有雨', icon: '🌧️' },
    82: { text: '狂風驟雨', icon: '⛈️' },
    95: { text: '雷暴', icon: '⛈️' }
  };

  function wmoInfo(code) {
    return WMO_MAP[code] || { text: '多雲', icon: '☁️' };
  }

  function aqiLevel(aqi) {
    if (aqi <= 20) return '極佳';
    if (aqi <= 40) return '良好';
    if (aqi <= 60) return '一般';
    if (aqi <= 80) return '偏高';
    return '甚高';
  }

  function formatDayName(isoDate, idx) {
    if (idx === 0) return '今日';
    if (idx === 1) return '明日';
    var d = new Date(isoDate + 'T12:00:00');
    var days = ['週日', '週一', '週二', '週三', '週四', '週五', '週六'];
    return days[d.getDay()];
  }

  function fetchWeather(lat, lon) {
    var url = 'https://api.open-meteo.com/v1/forecast?latitude=' + encodeURIComponent(lat) +
      '&longitude=' + encodeURIComponent(lon) +
      '&current=temperature_2m,relative_humidity_2m,apparent_temperature,weather_code,wind_speed_10m' +
      '&daily=weather_code,temperature_2m_max,temperature_2m_min,precipitation_probability_max,uv_index_max' +
      '&forecast_days=9&timezone=auto';

    return fetch(url).then(function (r) {
      if (!r.ok) throw new Error('HTTP ' + r.status);
      return r.json();
    }).then(function (j) {
      var cur = j.current;
      var info = wmoInfo(cur.weather_code);
      var daily = [];
      for (var i = 0; i < j.daily.time.length; i++) {
        var dInfo = wmoInfo(j.daily.weather_code[i]);
        daily.push({
          day: formatDayName(j.daily.time[i], i),
          icon: dInfo.icon,
          hi: Math.round(j.daily.temperature_2m_max[i]),
          lo: Math.round(j.daily.temperature_2m_min[i]),
          rain: j.daily.precipitation_probability_max[i] || 0
        });
      }
      var nowStr = new Date().toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' });
      return {
        source: 'live',
        temp: Math.round(cur.temperature_2m),
        feelsLike: Math.round(cur.apparent_temperature),
        humidity: Math.round(cur.relative_humidity_2m),
        uv: Math.round((j.daily.uv_index_max && j.daily.uv_index_max[0]) || 0),
        wind: Math.round(cur.wind_speed_10m),
        code: cur.weather_code,
        condition: info.text,
        icon: info.icon,
        warning: cur.wind_speed_10m > 45 ? '強風提示' : '無特別天氣警告',
        updatedAt: '實時 ' + nowStr,
        daily: daily
      };
    });
  }

  function fetchAirQuality(lat, lon, stationLabel) {
    var url = 'https://air-quality-api.open-meteo.com/v1/air-quality?latitude=' + encodeURIComponent(lat) +
      '&longitude=' + encodeURIComponent(lon) +
      '&current=european_aqi,pm10,pm2_5,nitrogen_dioxide' +
      '&hourly=european_aqi&forecast_days=2&timezone=auto';

    return fetch(url).then(function (r) {
      if (!r.ok) throw new Error('HTTP ' + r.status);
      return r.json();
    }).then(function (j) {
      var cur = j.current || {};
      var aqi = Math.round(cur.european_aqi || 24);
      var rawSeries = (j.hourly && j.hourly.european_aqi) || [];
      var series = rawSeries.slice(0, 24).filter(function (v) { return typeof v === 'number'; });
      if (series.length < 4) series = [aqi, aqi, aqi, aqi];
      return {
        source: 'live',
        station: stationLabel + '（就近）',
        aqi: aqi,
        level: aqiLevel(aqi),
        pm25: cur.pm2_5 != null ? Number(cur.pm2_5).toFixed(1) : '--',
        pm10: cur.pm10 != null ? Number(cur.pm10).toFixed(1) : '--',
        no2: cur.nitrogen_dioxide != null ? Number(cur.nitrogen_dioxide).toFixed(1) : '--',
        series: series
      };
    });
  }

  function detectCurrentLocation() {
    return new Promise(function (resolve, reject) {
      if (!navigator.geolocation) {
        reject(new Error('此裝置瀏覽器不支援定位功能'));
        return;
      }
      navigator.geolocation.getCurrentPosition(function (pos) {
        var lat = pos.coords.latitude;
        var lon = pos.coords.longitude;
        var tz = Intl.DateTimeFormat().resolvedOptions().timeZone || 'Europe/London';
        // Optional reverse geocode via OpenStreetMap Nominatim
        fetch('https://nominatim.openstreetmap.org/reverse?format=jsonv2&lat=' + lat + '&lon=' + lon)
          .then(function (r) { return r.json(); })
          .then(function (addrObj) {
            var a = addrObj.address || {};
            var place = a.suburb || a.town || a.city_district || a.city || '目前位置';
            var region = a.city || a.county || a.country || '';
            var label = region && region !== place ? place + ', ' + region : place;
            resolve({ name: label, shortName: place, lat: lat, lon: lon, timezone: tz, source: 'gps' });
          })
          .catch(function () {
            resolve({
              name: 'iPad 目前位置 (' + lat.toFixed(2) + ', ' + lon.toFixed(2) + ')',
              shortName: '目前位置',
              lat: lat,
              lon: lon,
              timezone: tz,
              source: 'gps'
            });
          });
      }, function (err) {
        reject(new Error(err && err.message ? err.message : '未能取得位置權限'));
      }, { enableHighAccuracy: false, timeout: 10000, maximumAge: 300000 });
    });
  }

  function fetchSWRStatus() {
    return fetch('https://api.tfl.gov.uk/Line/south-western-railway/Status')
      .then(function (r) {
        if (!r.ok) throw new Error('HTTP ' + r.status);
        return r.json();
      })
      .then(function (arr) {
        var line = arr && arr[0];
        var st = line && line.lineStatuses && line.lineStatuses[0];
        var desc = (st && st.statusSeverityDescription) || 'Good Service';
        var reason = (st && st.reason) || '';
        return {
          source: 'live',
          status: desc,
          isGood: /good service/i.test(desc),
          reason: reason,
          updatedAt: new Date().toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' })
        };
      });
  }

  function fetchSurbitonToWaterloo(apiKey) {
    if (!apiKey) {
      return Promise.reject(new Error('NO_KEY'));
    }
    var url = 'https://api1.raildata.org.uk/1010-live-departure-board-dep1_2/LDBWS/api/20220120/GetDepartureBoard/SUR?filterCrs=WAT&filterType=to&numRows=6';
    return fetch(url, {
      headers: { 'x-apikey': apiKey.trim() }
    }).then(function (r) {
      if (!r.ok) throw new Error('HTTP ' + r.status);
      return r.json();
    }).then(function (j) {
      var services = j.trainServices || [];
      var nowStr = new Date().toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' });
      return {
        source: 'live',
        updatedAt: '實時 ' + nowStr,
        services: services.map(function (s) {
          var destName = (s.destination && s.destination[0] && s.destination[0].locationName) || 'London Waterloo';
          var plat = s.platform ? '月台 ' + s.platform : '待定';
          var etd = s.etd || 'On time';
          var isDelayed = etd !== 'On time' && !/cancel/i.test(etd);
          var isCancelled = !!s.isCancelled || /cancel/i.test(etd);
          return {
            code: 'SWR',
            cls: 'rail',
            std: s.std || '--:--',
            etd: etd,
            title: destName + '（' + (s.std || '--:--') + ' 開）',
            sub: 'Surbiton ' + plat + ' · ' + (s.operator || 'South Western Railway'),
            eta: isCancelled ? '取消' : (etd === 'On time' ? '準時' : '預計 ' + etd),
            statusCls: isCancelled ? 'warn' : (isDelayed ? 'warm' : 'live')
          };
        })
      };
    });
  }

  global.OPAD_LIVE = {
    fetchWeather: fetchWeather,
    fetchAirQuality: fetchAirQuality,
    detectCurrentLocation: detectCurrentLocation,
    fetchSWRStatus: fetchSWRStatus,
    fetchSurbitonToWaterloo: fetchSurbitonToWaterloo
  };
})(window);
