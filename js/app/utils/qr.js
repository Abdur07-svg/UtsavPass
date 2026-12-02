/**
 * UtsavPass Pure Vanilla JS QR Matrix Generator & PNG Downloader
 * Generates crisp, scannable QR Codes (Byte mode, ECC Level M, Versions 1-9, up to 180 bytes)
 * with zero external dependencies. Also supports branded PNG card download.
 */
window.UtsavQR = (function () {
  // GF(256) log/exp tables for Reed-Solomon ECC (primitive poly 0x11D)
  const EXP = new Uint8Array(512);
  const LOG = new Uint8Array(256);
  (function initGF() {
    let x = 1;
    for (let i = 0; i < 255; i++) {
      EXP[i] = x;
      LOG[x] = i;
      x <<= 1;
      if (x & 0x100) x ^= 0x11d;
    }
    for (let i = 255; i < 512; i++) EXP[i] = EXP[i - 255];
  })();

  function gfMul(a, b) {
    if (a === 0 || b === 0) return 0;
    return EXP[LOG[a] + LOG[b]];
  }

  function rsGeneratorPoly(deg) {
    let poly = [1];
    for (let i = 0; i < deg; i++) {
      const next = new Array(poly.length + 1).fill(0);
      const factor = EXP[i];
      for (let j = 0; j < poly.length; j++) {
        next[j] ^= poly[j];
        next[j + 1] ^= gfMul(poly[j], factor);
      }
      poly = next;
    }
    return poly;
  }

  function rsEncode(data, ecCount) {
    const gen = rsGeneratorPoly(ecCount);
    const res = new Uint8Array(data.length + ecCount);
    res.set(data, 0);
    for (let i = 0; i < data.length; i++) {
      const coef = res[i];
      if (coef !== 0) {
        for (let j = 0; j < gen.length; j++) {
          res[i + j] ^= gfMul(gen[j], coef);
        }
      }
    }
    return res.slice(data.length);
  }

  // Version specs for ECC Level M: [version, size, totalDataBytes, ecBytesPerBlock, alignPos]
  const VERSIONS_M = [
    null,
    [1, 21, 16, 10, []],
    [2, 25, 28, 16, [6, 18]],
    [3, 29, 44, 26, [6, 22]],
    [4, 33, 64, 18, [6, 26]],     // 2 blocks of 32 data + 18 ec
    [5, 37, 86, 24, [6, 30]],     // 2 blocks of 43 data + 24 ec
    [6, 41, 108, 16, [6, 34]],    // 4 blocks of 27 data + 16 ec
    [7, 45, 124, 18, [6, 22, 38]],// 4 blocks of 31 data + 18 ec
    [8, 49, 154, 22, [6, 24, 42]],// 2x(38+22) + 2x(39+22)
    [9, 53, 182, 22, [6, 26, 46]] // 3x(36+22) + 2x(37+22)
  ];

  const BLOCKS_M = [
    null,
    [[1, 16, 10]],
    [[1, 28, 16]],
    [[1, 44, 26]],
    [[2, 32, 18]],
    [[2, 43, 24]],
    [[4, 27, 16]],
    [[4, 31, 18]],
    [[2, 38, 22], [2, 39, 22]],
    [[3, 36, 22], [2, 37, 22]]
  ];

  function encodeMatrix(text) {
    const bytes = new TextEncoder().encode(String(text || 'https://utsavpass.app'));
    let ver = 1;
    for (; ver < VERSIONS_M.length; ver++) {
      if (bytes.length + 2 <= VERSIONS_M[ver][2]) break;
    }
    if (ver >= VERSIONS_M.length) {
      throw new Error(`QR payload (${bytes.length} bytes) exceeds Version 9-M capacity (180 bytes).`);
    }

    const [, size, totalDataBytes, , alignPos] = VERSIONS_M[ver];
    const bitBuf = [];
    const pushBits = (val, len) => {
      for (let i = len - 1; i >= 0; i--) bitBuf.push((val >> i) & 1);
    };

    // Byte mode indicator 0100
    pushBits(0b0100, 4);
    pushBits(bytes.length, 8);
    for (let i = 0; i < bytes.length; i++) pushBits(bytes[i], 8);

    const maxBits = totalDataBytes * 8;
    const termLen = Math.min(4, maxBits - bitBuf.length);
    pushBits(0, termLen);
    while (bitBuf.length % 8 !== 0) bitBuf.push(0);
    let padToggle = true;
    while (bitBuf.length < maxBits) {
      pushBits(padToggle ? 0xec : 0x11, 8);
      padToggle = !padToggle;
    }

    const dataCodewords = new Uint8Array(totalDataBytes);
    for (let i = 0; i < totalDataBytes; i++) {
      let b = 0;
      for (let k = 0; k < 8; k++) b = (b << 1) | bitBuf[i * 8 + k];
      dataCodewords[i] = b;
    }

    // Split into blocks & compute ECC
    const blockSpecs = BLOCKS_M[ver];
    const dataBlocks = [];
    const ecBlocks = [];
    let offset = 0;
    for (const [count, dLen, ecLen] of blockSpecs) {
      for (let b = 0; b < count; b++) {
        const chunk = dataCodewords.slice(offset, offset + dLen);
        offset += dLen;
        dataBlocks.push(chunk);
        ecBlocks.push(rsEncode(chunk, ecLen));
      }
    }

    // Interleave data + ECC
    const finalBytes = [];
    const maxDataLen = Math.max(...dataBlocks.map(b => b.length));
    for (let i = 0; i < maxDataLen; i++) {
      for (const blk of dataBlocks) if (i < blk.length) finalBytes.push(blk[i]);
    }
    const maxEcLen = Math.max(...ecBlocks.map(b => b.length));
    for (let i = 0; i < maxEcLen; i++) {
      for (const blk of ecBlocks) if (i < blk.length) finalBytes.push(blk[i]);
    }

    // Build matrix: -1 unset, 0 light, 1 dark; track function modules
    const mat = Array.from({ length: size }, () => new Int8Array(size).fill(-1));
    const isFunc = Array.from({ length: size }, () => new Uint8Array(size));

    const setFunc = (r, c, val) => {
      if (r >= 0 && r < size && c >= 0 && c < size) {
        mat[r][c] = val ? 1 : 0;
        isFunc[r][c] = 1;
      }
    };

    const drawFinder = (top, left) => {
      for (let r = -1; r <= 7; r++) {
        for (let c = -1; c <= 7; c++) {
          const rr = top + r, cc = left + c;
          if (rr < 0 || rr >= size || cc < 0 || cc >= size) continue;
          const dark =
            r >= 0 && r <= 6 && c >= 0 && c <= 6 &&
            (r === 0 || r === 6 || c === 0 || c === 6 || (r >= 2 && r <= 4 && c >= 2 && c <= 4));
          setFunc(rr, cc, dark);
        }
      }
    };

    drawFinder(0, 0);
    drawFinder(0, size - 7);
    drawFinder(size - 7, 0);

    // Alignment patterns
    if (alignPos.length > 0) {
      for (const ar of alignPos) {
        for (const ac of alignPos) {
          if (isFunc[ar][ac]) continue;
          for (let dr = -2; dr <= 2; dr++) {
            for (let dc = -2; dc <= 2; dc++) {
              const dark = Math.abs(dr) === 2 || Math.abs(dc) === 2 || (dr === 0 && dc === 0);
              setFunc(ar + dr, ac + dc, dark);
            }
          }
        }
      }
    }

    // Timing patterns
    for (let i = 8; i < size - 8; i++) {
      if (!isFunc[6][i]) setFunc(6, i, i % 2 === 0);
      if (!isFunc[i][6]) setFunc(i, 6, i % 2 === 0);
    }

    // Dark module & reserve format info areas
    setFunc(size - 8, 8, true);
    for (let i = 0; i < 9; i++) {
      if (i !== 6) {
        if (!isFunc[8][i]) setFunc(8, i, false);
        if (!isFunc[i][8]) setFunc(i, 8, false);
      }
    }
    for (let i = 0; i < 8; i++) {
      if (!isFunc[8][size - 1 - i]) setFunc(8, size - 1 - i, false);
      if (!isFunc[size - 1 - i][8]) setFunc(size - 1 - i, 8, false);
    }

    // Reserve & write 18-bit BCH Version Information blocks for Versions 7+
    if (ver >= 7) {
      let rem = ver << 12;
      for (let bit = 17; bit >= 12; bit--) {
        if (rem & (1 << bit)) rem ^= (0x1f25 << (bit - 12));
      }
      const verInfo = (ver << 12) | rem;
      for (let i = 0; i < 18; i++) {
        const bit = Boolean((verInfo >> i) & 1);
        setFunc(Math.floor(i / 3), size - 11 + (i % 3), bit);
        setFunc(size - 11 + (i % 3), Math.floor(i / 3), bit);
      }
    }

    // Place data bits in zig-zag
    const allBits = [];
    for (const byte of finalBytes) {
      for (let k = 7; k >= 0; k--) allBits.push((byte >> k) & 1);
    }

    let bitIdx = 0;
    let upward = true;
    for (let col = size - 1; col >= 1; col -= 2) {
      if (col === 6) col--;
      for (let step = 0; step < size; step++) {
        const row = upward ? size - 1 - step : step;
        for (let dc = 0; dc < 2; dc++) {
          const cc = col - dc;
          if (!isFunc[row][cc]) {
            const bit = bitIdx < allBits.length ? allBits[bitIdx++] : 0;
            // Apply Mask Pattern 0: (row + col) % 2 === 0
            const masked = ((row + cc) % 2 === 0) ? (bit ^ 1) : bit;
            mat[row][cc] = masked;
          }
        }
      }
      upward = !upward;
    }

    // Write Format Info for ECC M (00) + Mask 0 (000) -> 15-bit BCH precomputed: 0x5412 (with XOR mask)
    // Actual ECC-M (00), Mask-0 (000) format string = 101010000010010 (0x5412)
    const fmt = 0b101010000010010;
    for (let i = 0; i < 15; i++) {
      const bit = (fmt >> (14 - i)) & 1;
      // Horizontal/vertical copies
      if (i < 6) mat[8][i] = bit;
      else if (i < 8) mat[8][i + 1] = bit;
      else mat[8][size - 15 + i] = bit;

      if (i < 8) mat[size - 1 - i][8] = bit;
      else if (i < 9) mat[15 - i][8] = bit;
      else mat[14 - i][8] = bit;
    }

    return mat;
  }

  function renderToCanvas(canvas, text, options = {}) {
    const sizePx = options.size || 180;
    const fg = options.fg || '#0f172a';
    const bg = options.bg || '#ffffff';
    const mat = encodeMatrix(text);
    const n = mat.length;
    const quiet = 2;
    const totalModules = n + quiet * 2;
    const cell = Math.floor(sizePx / totalModules) || 4;
    const actualSize = totalModules * cell;

    canvas.width = actualSize;
    canvas.height = actualSize;
    const ctx = canvas.getContext('2d');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, actualSize, actualSize);
    ctx.fillStyle = fg;

    for (let r = 0; r < n; r++) {
      for (let c = 0; c < n; c++) {
        if (mat[r][c] === 1) {
          ctx.fillRect((c + quiet) * cell, (r + quiet) * cell, cell, cell);
        }
      }
    }
  }

  function toSvgString(text, options = {}) {
    const sizePx = options.size || 180;
    const fg = options.fg || '#0f172a';
    const bg = options.bg || '#ffffff';
    const mat = encodeMatrix(text);
    const n = mat.length;
    const quiet = 2;
    const total = n + quiet * 2;
    let paths = '';
    for (let r = 0; r < n; r++) {
      for (let c = 0; c < n; c++) {
        if (mat[r][c] === 1) {
          paths += `M${c + quiet},${r + quiet}h1v1h-1z`;
        }
      }
    }
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${total} ${total}" width="${sizePx}" height="${sizePx}" shape-rendering="crispEdges"><rect width="${total}" height="${total}" fill="${bg}"/><path d="${paths}" fill="${fg}"/></svg>`;
  }

  function downloadQrPng(text, filename = 'utsavpass-qr.png', caption = 'UtsavPass QR') {
    const mat = encodeMatrix(text);
    const n = mat.length;
    const quiet = 3;
    const cell = 10;
    const qrDim = (n + quiet * 2) * cell;
    const padBottom = caption ? 48 : 0;

    const canvas = document.createElement('canvas');
    canvas.width = qrDim;
    canvas.height = qrDim + padBottom;
    const ctx = canvas.getContext('2d');

    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    ctx.fillStyle = '#0f172a';
    for (let r = 0; r < n; r++) {
      for (let c = 0; c < n; c++) {
        if (mat[r][c] === 1) {
          ctx.fillRect((c + quiet) * cell, (r + quiet) * cell, cell, cell);
        }
      }
    }

    if (caption) {
      ctx.fillStyle = '#475569';
      ctx.font = 'bold 14px -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(caption.slice(0, 38), canvas.width / 2, qrDim + 26);
    }

    const url = canvas.toDataURL('image/png');
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
  }

  return {
    encodeMatrix,
    renderToCanvas,
    toSvgString,
    downloadQrPng
  };
})();
