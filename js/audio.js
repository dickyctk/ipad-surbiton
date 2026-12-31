/* Web Audio API Ambient Sound & Generative Lo-Fi Jazz Engine (iPadOS 15+ safe) */
(function (global) {
  'use strict';

  var ctx = null;
  var masterGain = null;
  var channels = {};
  var jazzTimer = null;
  var sleepTimeout = null;
  var playing = false;
  var volumes = { rain: 0.45, ocean: 0, fan: 0, jazz: 0.25 };

  function ensureContext() {
    if (!ctx) {
      var AudioCtx = global.AudioContext || global.webkitAudioContext;
      if (!AudioCtx) return false;
      ctx = new AudioCtx();
      masterGain = ctx.createGain();
      masterGain.gain.value = 0.7;
      masterGain.connect(ctx.destination);
    }
    if (ctx.state === 'suspended') {
      ctx.resume().catch(function () {});
    }
    return true;
  }

  function createNoiseBuffer(seconds, brown) {
    var len = ctx.sampleRate * seconds;
    var buf = ctx.createBuffer(1, len, ctx.sampleRate);
    var out = buf.getChannelData(0);
    var last = 0;
    for (var i = 0; i < len; i++) {
      var white = Math.random() * 2 - 1;
      if (brown) {
        last = (last + 0.02 * white) / 1.02;
        out[i] = last * 3.2;
      } else {
        out[i] = white * 0.45;
      }
    }
    return buf;
  }

  function startChannels() {
    if (!ensureContext()) return;
    stopChannels();

    // Rain (filtered white/pink noise)
    var rainSrc = ctx.createBufferSource();
    rainSrc.buffer = createNoiseBuffer(3, false);
    rainSrc.loop = true;
    var rainFilter = ctx.createBiquadFilter();
    rainFilter.type = 'bandpass';
    rainFilter.frequency.value = 1100;
    rainFilter.Q.value = 0.45;
    var rainGain = ctx.createGain();
    rainGain.gain.value = volumes.rain * 0.6;
    rainSrc.connect(rainFilter);
    rainFilter.connect(rainGain);
    rainGain.connect(masterGain);
    rainSrc.start();
    channels.rain = { src: rainSrc, gain: rainGain };

    // Ocean (brown noise + slow LFO swell)
    var oceanSrc = ctx.createBufferSource();
    oceanSrc.buffer = createNoiseBuffer(4, true);
    oceanSrc.loop = true;
    var oceanFilter = ctx.createBiquadFilter();
    oceanFilter.type = 'lowpass';
    oceanFilter.frequency.value = 420;
    var oceanGain = ctx.createGain();
    oceanGain.gain.value = volumes.ocean * 0.7;
    var lfo = ctx.createOscillator();
    lfo.frequency.value = 0.12;
    var lfoGain = ctx.createGain();
    lfoGain.gain.value = 180;
    lfo.connect(lfoGain);
    lfoGain.connect(oceanFilter.frequency);
    oceanSrc.connect(oceanFilter);
    oceanFilter.connect(oceanGain);
    oceanGain.connect(masterGain);
    oceanSrc.start();
    lfo.start();
    channels.ocean = { src: oceanSrc, lfo: lfo, gain: oceanGain };

    // Fan (low hum brown noise)
    var fanSrc = ctx.createBufferSource();
    fanSrc.buffer = createNoiseBuffer(2, true);
    fanSrc.loop = true;
    var fanFilter = ctx.createBiquadFilter();
    fanFilter.type = 'lowpass';
    fanFilter.frequency.value = 220;
    var fanGain = ctx.createGain();
    fanGain.gain.value = volumes.fan * 0.7;
    fanSrc.connect(fanFilter);
    fanFilter.connect(fanGain);
    fanGain.connect(masterGain);
    fanSrc.start();
    channels.fan = { src: fanSrc, gain: fanGain };

    // Generative soft jazz electric-piano chords
    var chords = [
      [261.63, 329.63, 392.00, 493.88], // Cmaj7
      [220.00, 261.63, 329.63, 392.00], // Am7
      [293.66, 349.23, 440.00, 523.25], // Dm7
      [196.00, 246.94, 293.66, 349.23]  // G7
    ];
    var idx = 0;
    function playChord() {
      if (!playing || volumes.jazz <= 0.01) return;
      var notes = chords[idx % chords.length];
      idx++;
      var now = ctx.currentTime;
      notes.forEach(function (freq, n) {
        var osc = ctx.createOscillator();
        osc.type = 'triangle';
        osc.frequency.value = freq;
        var filt = ctx.createBiquadFilter();
        filt.type = 'lowpass';
        filt.frequency.value = 850;
        var g = ctx.createGain();
        g.gain.setValueAtTime(0.0001, now + n * 0.07);
        g.gain.exponentialRampToValueAtTime(0.09 * volumes.jazz, now + n * 0.07 + 0.12);
        g.gain.exponentialRampToValueAtTime(0.0001, now + 3.4);
        osc.connect(filt);
        filt.connect(g);
        g.connect(masterGain);
        osc.start(now + n * 0.07);
        osc.stop(now + 3.5);
      });
    }
    playChord();
    jazzTimer = setInterval(playChord, 3800);
    playing = true;
  }

  function stopChannels() {
    Object.keys(channels).forEach(function (k) {
      try {
        if (channels[k].src) channels[k].src.stop();
        if (channels[k].lfo) channels[k].lfo.stop();
      } catch (e) {}
    });
    channels = {};
    if (jazzTimer) {
      clearInterval(jazzTimer);
      jazzTimer = null;
    }
    playing = false;
  }

  function setVolume(name, val) {
    volumes[name] = Math.max(0, Math.min(1, val));
    if (channels[name] && channels[name].gain && ctx) {
      var scale = name === 'rain' ? 0.6 : 0.7;
      channels[name].gain.gain.setTargetAtTime(volumes[name] * scale, ctx.currentTime, 0.08);
    }
  }

  function setSleepTimer(minutes, onDone) {
    if (sleepTimeout) {
      clearTimeout(sleepTimeout);
      sleepTimeout = null;
    }
    if (minutes > 0) {
      sleepTimeout = setTimeout(function () {
        stopChannels();
        if (onDone) onDone();
      }, minutes * 60000);
    }
  }

  global.OPAD_AUDIO = {
    toggle: function () {
      if (playing) stopChannels();
      else startChannels();
      return playing;
    },
    isPlaying: function () { return playing; },
    getVolumes: function () { return volumes; },
    setVolume: setVolume,
    setSleepTimer: setSleepTimer
  };
})(window);
