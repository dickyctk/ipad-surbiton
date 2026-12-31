/* Minimal pure-JS QR Code SVG generator (Byte mode, ECC Level L, Versions 1-4)
 * Works 100% offline with zero external CDN dependencies — great for legacy iPads.
 */
(function (global) {
  'use strict';

  var GF_EXP = new Array(512);
  var GF_LOG = new Array(256);
  (function initGF() {
    var x = 1;
    for (var i = 0; i < 255; i++) {
      GF_EXP[i] = x;
      GF_LOG[x] = i;
      x <<= 1;
      if (x & 256) x ^= 0x11d;
    }
    for (var j = 255; j < 512; j++) GF_EXP[j] = GF_EXP[j - 255];
  })();

  function gfMul(a, b) {
    if (a === 0 || b === 0) return 0;
    return GF_EXP[GF_LOG[a] + GF_LOG[b]];
  }

  function polyMul(p, q) {
    var r = new Array(p.length + q.length - 1).fill(0);
    for (var i = 0; i < p.length; i++) {
      for (var j = 0; j < q.length; j++) {
        r[i + j] ^= gfMul(p[i], q[j]);
      }
    }
    return r;
  }

  function rsGenerator(deg) {
    var g = [1];
    for (var i = 0; i < deg; i++) {
      g = polyMul(g, [1, GF_EXP[i]]);
    }
    return g;
  }

  function rsRemainder(data, ecLen) {
    var gen = rsGenerator(ecLen);
    var res = data.slice();
    for (var i = 0; i < ecLen; i++) res.push(0);
    for (var k = 0; k < data.length; k++) {
      var coef = res[k];
      if (coef !== 0) {
        for (var j = 0; j < gen.length; j++) {
          res[k + j] ^= gfMul(gen[j], coef);
        }
      }
    }
    return res.slice(data.length);
  }

  // Version specs for ECC L (single block for versions 1-4)
  var SPECS = {
    1: { size: 21, dataBytes: 19, ecBytes: 7, align: [] },
    2: { size: 25, dataBytes: 34, ecBytes: 10, align: [6, 18] },
    3: { size: 29, dataBytes: 55, ecBytes: 15, align: [6, 22] },
    4: { size: 33, dataBytes: 80, ecBytes: 20, align: [6, 26] },
    5: { size: 37, dataBytes: 108, ecBytes: 26, align: [6, 30] }
  };

  function encodeUTF8(str) {
    var bytes = [];
    for (var i = 0; i < str.length; i++) {
      var c = str.charCodeAt(i);
      if (c < 0x80) bytes.push(c);
      else if (c < 0x800) bytes.push(0xc0 | (c >> 6), 0x80 | (c & 0x3f));
      else bytes.push(0xe0 | (c >> 12), 0x80 | ((c >> 6) & 0x3f), 0x80 | (c & 0x3f));
    }
    return bytes;
  }

  function makeMatrix(text) {
    var bytes = encodeUTF8(text);
    var ver = 1;
    while (ver <= 5 && bytes.length + 2 > SPECS[ver].dataBytes) ver++;
    if (ver > 5) ver = 5;
    var spec = SPECS[ver];
    var maxLen = spec.dataBytes - 2;
    if (bytes.length > maxLen) bytes = bytes.slice(0, maxLen);

    // Build bit stream: Byte mode (0100) + length (8 bits) + data + terminator
    var bits = [];
    function pushBits(val, len) {
      for (var i = len - 1; i >= 0; i--) bits.push((val >>> i) & 1);
    }
    pushBits(4, 4);
    pushBits(bytes.length, 8);
    for (var i = 0; i < bytes.length; i++) pushBits(bytes[i], 8);
    for (var t = 0; t < 4 && bits.length < spec.dataBytes * 8; t++) bits.push(0);
    while (bits.length % 8 !== 0) bits.push(0);

    var data = [];
    for (var b = 0; b < bits.length; b += 8) {
      var byte = 0;
      for (var k = 0; k < 8; k++) byte = (byte << 1) | bits[b + k];
      data.push(byte);
    }
    var pads = [0xec, 0x11];
    var pIdx = 0;
    while (data.length < spec.dataBytes) {
      data.push(pads[pIdx % 2]);
      pIdx++;
    }

    var ec = rsRemainder(data, spec.ecBytes);
    var full = data.concat(ec);
    var size = spec.size;
    var m = [];
    var fixed = [];
    for (var r = 0; r < size; r++) {
      m.push(new Array(size).fill(false));
      fixed.push(new Array(size).fill(false));
    }

    function setFunc(x, y, val) {
      if (x >= 0 && y >= 0 && x < size && y < size) {
        m[y][x] = val;
        fixed[y][x] = true;
      }
    }

    function drawFinder(ox, oy) {
      for (var dy = -1; dy <= 7; dy++) {
        for (var dx = -1; dx <= 7; dx++) {
          var inside = dx >= 0 && dx <= 6 && dy >= 0 && dy <= 6;
          var border = dx === 0 || dx === 6 || dy === 0 || dy === 6;
          var core = dx >= 2 && dx <= 4 && dy >= 2 && dy <= 4;
          setFunc(ox + dx, oy + dy, inside && (border || core));
        }
      }
    }
    drawFinder(0, 0);
    drawFinder(size - 7, 0);
    drawFinder(0, size - 7);

    // Timing patterns
    for (var i2 = 8; i2 < size - 8; i2++) {
      setFunc(i2, 6, i2 % 2 === 0);
      setFunc(6, i2, i2 % 2 === 0);
    }

    // Alignment pattern
    if (spec.align.length >= 2) {
      var a = spec.align[1];
      for (var dy2 = -2; dy2 <= 2; dy2++) {
        for (var dx2 = -2; dx2 <= 2; dx2++) {
          var dist = Math.max(Math.abs(dx2), Math.abs(dy2));
          setFunc(a + dx2, a + dy2, dist !== 1);
        }
      }
    }

    // Dark module & reserve format info
    setFunc(8, size - 8, true);
    for (var f = 0; f < 9; f++) {
      if (!fixed[8][f]) setFunc(f, 8, false);
      if (!fixed[f][8]) setFunc(8, f, false);
    }
    for (var f2 = 0; f2 < 8; f2++) {
      if (!fixed[8][size - 1 - f2]) setFunc(size - 1 - f2, 8, false);
      if (!fixed[size - 1 - f2][8]) setFunc(8, size - 1 - f2, false);
    }

    // Place data bits (mask 0: (x + y) % 2 === 0)
    var bitIdx = 0;
    var up = true;
    for (var col = size - 1; col > 0; col -= 2) {
      if (col === 6) col--;
      for (var rowStep = 0; rowStep < size; rowStep++) {
        var row = up ? size - 1 - rowStep : rowStep;
        for (var cOff = 0; cOff < 2; cOff++) {
          var cx = col - cOff;
          if (!fixed[row][cx]) {
            var bit = false;
            if (bitIdx < full.length * 8) {
              bit = ((full[bitIdx >>> 3] >>> (7 - (bitIdx & 7))) & 1) === 1;
              bitIdx++;
            }
            if ((row + cx) % 2 === 0) bit = !bit;
            m[row][cx] = bit;
          }
        }
      }
      up = !up;
    }

    // Format info for ECC L (01) + Mask 0 (000) => precomputed BCH = 0x77C4
    var fmt = 0x77c4;
    for (var fi = 0; fi < 15; fi++) {
      var fv = ((fmt >>> fi) & 1) === 1;
      if (fi < 6) m[fi][8] = fv;
      else if (fi < 8) m[fi + 1][8] = fv;
      else m[size - 15 + fi][8] = fv;

      if (fi < 8) m[8][size - fi - 1] = fv;
      else if (fi < 9) m[8][15 - fi] = fv;
      else m[8][15 - fi - 1] = fv;
    }

    return m;
  }

  function renderQRSVG(text, px) {
    var sizePx = px || 156;
    var matrix = makeMatrix(text);
    var n = matrix.length;
    var quiet = 3;
    var total = n + quiet * 2;
    var path = '';
    for (var y = 0; y < n; y++) {
      for (var x = 0; x < n; x++) {
        if (matrix[y][x]) {
          path += 'M' + (x + quiet) + ' ' + (y + quiet) + 'h1v1h-1z';
        }
      }
    }
    return '<svg xmlns="http://www.w3.org/2000/svg" width="' + sizePx + '" height="' + sizePx + '" viewBox="0 0 ' + total + ' ' + total + '" shape-rendering="crispEdges">' +
      '<rect width="' + total + '" height="' + total + '" fill="#ffffff"/>' +
      '<path d="' + path + '" fill="#111111"/>' +
      '</svg>';
  }

  global.OPAD_QR = { renderSVG: renderQRSVG };
})(window);
