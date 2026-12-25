// Reads everything from the user's own files; contains no game text or graphics itself.
const EU_CRC = 0x03048de6;
const STR = {
FOR_MARIO:0xbd1b8,LETS_HAVE_CAKE:0xbd18c,LISTEN_EVERYBODY:0xbd178,THANKS_TO_YOU:0xbd11c,POWER_STARS_RESTORED:0xbd0e4,THANK_YOU_MARIO:0xbd13c,
SOMETHING_SPECIAL:0xbd150,NO_SAVED_DATA_EXISTS:0x23800c,HEADSET:0x238298,ERASE:0x237ec8,COPY:0x237e96,ERASE_FILE_BUTTON:0x237ec8,
COPY_FILE_BUTTON:0x237e96,MYSCORE:0xbd23c,SCORE:0xbd23c,NORMAL_FIXED:0xbd2ce,NORMAL_UPCLOSE:0xbd298,CONTINUE_WITHOUT_SAVING:0xbd4d6,
EXIT_COURSE:0xbd31e,RETURN:0x237e4c,HI_SCORE:0xbd3be,CAMERA_ANGLE_R:0xbd360,SAVED_DATA_EXISTS:0x2380f4,CHECK_SCORE:0xbd23c,COURSE:0xbd21e,
MY_SCORE:0xbd23c,CONTINUE:0xbd2f4,COPY_IT_TO_WHERE:0x238080,COPYING_COMPLETED:0x2380b8,NO_FILE_TO_COPY_FROM:0x238132,YES:0x238150,NO:0x23815e,
SAVE_AND_CONTINUE:0xbd444,SAVE_AND_QUIT:0xbd488,SURE:0x2381a8,FILE_MARIO_A_JUST_ERASED:0x2381d8,SOUND_SELECT:0x238206,CHECK_FILE:0x237fbc,
ERASE_FILE:0x238186,NEW:0x238322,COPY_FILE:0x23804c,SELECT_FILE:0x237f1a,HUD_HI_SCORE:0xbd3be,CONGRATULATIONS:0xbd3f0,LANGUAGE_GERMAN:0x2382b6};
class ToolError extends Error { constructor(code, arg) { super(code + (arg ? ': ' + arg : '')); this.code = code; this.arg = arg; } }

// ---- basics ----
const CRCT = new Uint32Array(256).map((_, i) => { for (let k = 0; k < 8; k++) i = i & 1 ? i >>> 1 ^ 0xEDB88320 : i >>> 1; return i; });
function crc32(b) { let c = ~0; for (let i = 0; i < b.length; i++) c = CRCT[(c ^ b[i]) & 255] ^ c >>> 8; return ~c >>> 0; }
const T64 = Array.from({ length: 256 }, (_, i) => { let c = BigInt(i) << 56n;
  for (let k = 0; k < 8; k++) c = (c << 1n ^ (c >> 63n ? 0x42F0E1EBA9EA3693n : 0n)) & 0xFFFFFFFFFFFFFFFFn; return c; });
function crc64(s) { let c = 0xFFFFFFFFFFFFFFFFn; for (const b of new TextEncoder().encode(s))
  c = (c << 8n & 0xFFFFFFFFFFFFFFFFn) ^ T64[Number(c >> 56n) ^ b]; return c; }
const dv = b => new DataView(b.buffer, b.byteOffset, b.byteLength);
function cat(...p) { const r = new Uint8Array(p.reduce((n, x) => n + x.length, 0)); let o = 0; for (const x of p) { r.set(x, o); o += x.length; } return r; }
const le32 = v => new Uint8Array([v, v >>> 8, v >>> 16, v >>> 24]);
const pump = async (b, s) => new Uint8Array(await new Response(new Blob([b]).stream().pipeThrough(s)).arrayBuffer());

// ---- zip (.o2r) ----
class Zip {
  static async open(blob) {
    const z = new Zip(); z.blob = blob; z.map = new Map();
    const read = async (o, n) => new Uint8Array(await blob.slice(o, o + n).arrayBuffer()); z.read_ = read;
    const t0 = Math.max(0, blob.size - 65557), tail = await read(t0, 65557), d = dv(tail);
    let e = tail.length - 22; while (e >= 0 && d.getUint32(e, true) !== 0x06054b50) e--;
    if (e < 0) throw new ToolError('notzip', blob.name);
    let n = d.getUint16(e + 10, true), size = d.getUint32(e + 12, true), off = d.getUint32(e + 16, true);
    if ((off === 0xFFFFFFFF || n === 0xFFFF || size === 0xFFFFFFFF) && e >= 20 && d.getUint32(e - 20, true) === 0x07064b50) {
      const q = dv(await read(Number(d.getBigUint64(e - 12, true)), 56));
      n = Number(q.getBigUint64(32, true)); size = Number(q.getBigUint64(40, true)); off = Number(q.getBigUint64(48, true));
    }
    const c = await read(off, size), v = dv(c), td = new TextDecoder();
    for (let i = 0, p = 0; i < n; i++) {
      if (v.getUint32(p, true) !== 0x02014b50) throw new ToolError('notzip', blob.name);
      const nl = v.getUint16(p + 28, true), xl = v.getUint16(p + 30, true), cl = v.getUint16(p + 32, true);
      const f = { m: v.getUint16(p + 10, true), cs: v.getUint32(p + 20, true), us: v.getUint32(p + 24, true), o: v.getUint32(p + 42, true) };
      for (let x = p + 46 + nl, end = x + xl; x + 4 <= end; x += 4 + v.getUint16(x + 2, true)) if (v.getUint16(x, true) === 1) {
        let y = x + 4; for (const k of ['us', 'cs', 'o']) if (f[k] === 0xFFFFFFFF) { f[k] = Number(v.getBigUint64(y, true)); y += 8; } }
      z.map.set(td.decode(c.subarray(p + 46, p + 46 + nl)), f); p += 46 + nl + xl + cl;
    }
    return z;
  }
  has(n) { return this.map.has(n); }
  async get(n) {
    const f = this.map.get(n); if (!f) throw new ToolError('missing', n);
    const h = dv(await this.read_(f.o, 30)), b = await this.read_(f.o + 30 + h.getUint16(26, true) + h.getUint16(28, true), f.cs);
    return f.m ? pump(b, new DecompressionStream('deflate-raw')) : b;
  }
}
async function makeZip(files) {
  const parts = [], dir = []; let off = 0, n = 0;
  for (const [name, data] of files) {
    const nb = new TextEncoder().encode(name), c = await pump(data, new CompressionStream('deflate-raw'));
    const h = new Uint8Array(26), v = dv(h);
    v.setUint16(0, 20, true); v.setUint16(4, 8, true); v.setUint16(8, 0x5D99, true); v.setUint32(10, crc32(data), true);
    v.setUint32(14, c.length, true); v.setUint32(18, data.length, true); v.setUint16(22, nb.length, true);
    parts.push(le32(0x04034b50), h, nb, c);
    dir.push(le32(0x02014b50), new Uint8Array([20, 0]), h, new Uint8Array(10), le32(off), nb);
    off += 30 + nb.length + c.length; n++;
  }
  const d = cat(...dir), e = new Uint8Array(18), v = dv(e);
  v.setUint16(4, n, true); v.setUint16(6, n, true); v.setUint32(8, d.length, true); v.setUint32(12, off, true);
  return new Blob([...parts, d, le32(0x06054b50), e]);
}

// ---- ROM ----
function normalizeRom(b) {
  const r = new Uint8Array(b);
  if (r[0] === 0x37) for (let i = 0; i + 1 < r.length; i += 2) { const t = r[i]; r[i] = r[i + 1]; r[i + 1] = t; }
  else if (r[0] === 0x40) for (let i = 0; i + 3 < r.length; i += 4) { let t = r[i]; r[i] = r[i + 3]; r[i + 3] = t; t = r[i + 1]; r[i + 1] = r[i + 2]; r[i + 2] = t; }
  if (r[0] !== 0x80 || String.fromCharCode(...r.subarray(0x3B, 0x3E)) !== 'NSM') throw new ToolError('notrom');
  if (r[0x3E] !== 0x50) throw new ToolError('noteu');
  if (crc32(r) !== EU_CRC) throw new ToolError('modrom');
  return r;
}
function mio0(rom, o) {
  const d = dv(rom); if (d.getUint32(o) !== 0x4D494F30) throw new ToolError('modrom');
  const size = d.getUint32(o + 4), r = new Uint8Array(size); let ci = o + d.getUint32(o + 8), ui = o + d.getUint32(o + 12), n = 0;
  for (let i = 0; n < size; i++) if (rom[o + 16 + (i >> 3)] >> (7 - i % 8) & 1) r[n++] = rom[ui++];
    else { const v = rom[ci] << 8 | rom[ci + 1]; ci += 2; for (let k = (v >> 12) + 3; k && n < size; k--, n++) r[n] = r[n - (v & 0xFFF) - 1]; }
  return r;
}
const hx = (v, n) => v.toString(16).toUpperCase().padStart(n, '0');

// ---- texts and letters ----
async function buildGerman(rom, z) {
  const text = mio0(rom, 0x0EF960), seg2 = mio0(rom, 0x0DE190), menu = mio0(rom, 0x286420), files = new Map(), used = new Set();
  const T = dv(text), S = dv(seg2), hdr = async n => (await z.get(n)).slice(0, 64);
  const until = (b, p) => b.slice(p, b.indexOf(0xFF, p) + 1);
  const eustr = p => until(text, p & 0xFFFFFF).map(c => c === 0xF0 ? 0xED : c);   // 0xF0 is a Japanese mark in the US renderer
  const use = b => { for (const c of b) used.add(c); };
  for (let i = 0; i < 170; i++) {
    const p = T.getUint32(40124 + 4 * i) & 0xFFFFFF, b = eustr(T.getUint32(p + 12));
    const n = [hx(i, 2), String(i).padStart(3, '0'), hx(i, 2).toLowerCase()].map(s => 'texts/dialogs/dialog_' + s).find(n => z.has(n));
    if (!n) throw new ToolError('missing', 'texts/dialogs/' + i);
    const h = new Uint8Array(9), v = dv(h);
    v.setUint32(0, T.getUint32(p), true); h[4] = text[p + 4]; v.setInt16(5, T.getInt16(p + 6), true); v.setInt16(7, T.getInt16(p + 8), true);
    use(b); files.set(n, cat(await hdr(n), h, le32(b.length), b));
  }
  for (const [tab, cnt, pre] of [[41376, 26, 'texts/courses/course_'], [44024, 97, 'texts/acts/act_']]) for (let i = 0; i < cnt; i++) {
    const n = pre + hx(i, 2), b = eustr(T.getUint32(tab + 4 * i)), o = await z.get(n), old = o.slice(68);
    if (b.length < 2 || (!(old.length === 1 && old[0] === 0xFF) && b.every(c => c === 0x9E || c === 0xFF))) continue;
    use(b); files.set(n, cat(o.slice(0, 64), le32(b.length), b));
  }
  const gn = 'texts/strings/global', g = await z.get(gn), G = dv(g), strings = new Map(); let o = 68;
  const blob = () => { const l = G.getUint32(o, true), v = g.slice(o + 4, o + 4 + l); o += 4 + l; return v; };
  for (let i = G.getUint32(64, true); i; i--) { const k = new TextDecoder().decode(blob()); strings.set(k, blob()); }
  for (const k in STR) { if (k !== 'LANGUAGE_GERMAN' && k !== 'CONGRATULATIONS' && !strings.has('TEXT_' + k)) throw new ToolError('missing', 'TEXT_' + k); strings.set('TEXT_' + k, until(rom, STR[k])); }
  strings.set('TEXT_CLEAR', new Uint8Array([0xFF]));
  const gp = [g.slice(0, 64), le32(strings.size)];
  for (const [k, v] of strings) { use(v); const kb = new TextEncoder().encode(k); gp.push(le32(kb.length), kb, le32(v.length), v); }
  files.set(gn, cat(...gp));

  const names = new Map(); for (const n of z.map.keys()) names.set(crc64(n), n);
  const lut = async n => { const b = await z.get(n), v = dv(b); return Array.from({ length: v.getUint32(64, true) }, (_, i) => v.getBigUint64(68 + 8 * i, true)); };
  const writeLut = async (n, l) => { const b = new Uint8Array(4 + 8 * l.length), v = dv(b); v.setUint32(0, l.length, true); l.forEach((x, i) => v.setBigUint64(4 + 8 * i, x, true)); files.set(n, cat(await hdr(n), b)); };
  const addTex = async (n, like, px) => { const t = await z.get(like); if (t.length !== 80 + px.length) throw new ToolError('base', like); files.set(n, cat(t.slice(0, 80), px)); return crc64(n); };
  const nameOf = h => { const n = names.get(h); if (!n) throw new ToolError('base', 'font'); return n; };

  const FL = 'bin/segment2/main_font_lut', f = await lut(FL), flut = 0x6D2C;
  const grid = fn => Array.from({ length: 8 }, (_, y) => Array.from({ length: 16 }, (_, x) => fn(x, y)));
  const eug = c => { const p = S.getUint32(flut + 4 * c) & 0xFFFFFF; return grid((x, y) => 15 * (seg2[p + y * 2 + (x >> 3)] >> (7 - x % 8) & 1)); };
  const usg = async c => { const b = (await z.get(nameOf(f[c]))).subarray(80); return grid((x, y) => b[y * 8 + (x >> 1)] >> (4 * (1 - x % 2)) & 15); };
  const shift = (g, up) => grid((x, y) => g[y][x - up] ?? 0), over = (a, b) => grid((x, y) => Math.max(a[y][x], b[y][x]));
  const pack = g => { const r = new Uint8Array(64); for (let y = 0; y < 8; y++) for (let x = 0; x < 16; x += 2) r[y * 8 + x / 2] = g[y][x] << 4 | g[y][x + 1]; return r; };
  const like = nameOf(f[0x0A]), dots = eug(0xE9), glyphs = [];
  for (const [c, base] of [[0x62, 0x24], [0x92, 0x32], [0x82, 0x38], [0x66, 0x0A], [0x96, 0x18], [0x86, 0x1E]])
    glyphs.push([c, over(await usg(base), shift(dots, (c & 15) === 6 ? 4 : 0))]);
  glyphs.push([0xEC, eug(0xEC)], [0xED, shift(eug(0xF6), -8)]);
  for (const [c, gl] of glyphs) f[c] = await addTex('textures/german/font_' + hx(c, 2), like, pack(gl));
  await writeLut(FL, f);
  for (const c of used) if (c < 0xF0 && !f[c] && ![0x40, 0x41, 0x9E, 0xD0, 0xD1, 0xD2, 0xE0, 0x3A, 0x3B, 0x3C].includes(c)) throw new ToolError('base', 'glyph ' + hx(c, 2));

  const ML = 'levels/menu/menu_font_lut', m = await lut(ML), mp = dv(menu).getUint32(0xB900 + 4 * 0xE9) & 0xFFFFFF;
  m[0xE9] = await addTex('textures/german/menu_umlaut', nameOf(m[0x0A]), menu.slice(mp, mp + 64)); await writeLut(ML, m);

  const HL = 'bin/segment2/main_hud_lut', h = await lut(HL), hl = flut - 4 * 59, hlike = nameOf(h[0x0A]);
  for (let c = 0x0A; c < 0x24; c++) { const q = S.getUint32(hl + 4 * c); if (!h[c] && q) h[c] = await addTex('textures/german/hud_' + hx(c, 2), hlike, seg2.slice(q & 0xFFFFFF, (q & 0xFFFFFF) + 512)); }
  const q = S.getUint32(hl + 4 * 0x3A) & 0xFFFFFF; while (h.length < 0x3D) h.push(0n);
  h[0x3A] = h[0x3B] = h[0x3C] = await addTex('textures/german/hud_umlaut', hlike, seg2.slice(q, q + 512)); await writeLut(HL, h);
  return files;
}

// ---- HD letters for a texture pack ----
class Img { constructor(w, h, d) { this.w = w; this.h = h; this.d = d || new Uint8ClampedArray(w * h * 4); if (!d) for (let i = 0; i < this.d.length; i++) this.d[i] = i % 4 === 3 ? 0 : 255; } }
function rot(im, cw) { const r = new Img(im.h, im.w), s = new Uint32Array(im.d.slice().buffer), t = new Uint32Array(r.d.buffer);
  for (let y = 0; y < im.h; y++) for (let x = 0; x < im.w; x++) t[(cw ? x : im.w - 1 - x) * r.w + (cw ? im.h - 1 - y : y)] = s[y * im.w + x]; return r; }
function disc(im, cx, cy, rx, ry = rx) {      // white, with a soft edge
  for (let y = Math.max(0, Math.floor(cy - ry - 1)); y <= Math.min(im.h - 1, cy + ry + 1); y++) for (let x = Math.max(0, Math.floor(cx - rx - 1)); x <= Math.min(im.w - 1, cx + rx + 1); x++) {
    const a = 255 * Math.min(1, (1 - Math.hypot((x - cx) / rx, (y - cy) / ry)) * Math.min(rx, ry) + .5), i = (y * im.w + x) * 4;
    if (a > im.d[i + 3]) { im.d[i] = im.d[i + 1] = im.d[i + 2] = 255; im.d[i + 3] = a; } } }
function stroke(im, pts, r) { const p = [pts[0], ...pts, pts[pts.length - 1]], k = im.w / 256;
  for (let i = 1; i < p.length - 2; i++) { const [a, b, c, e] = p.slice(i - 1, i + 3);
    for (let n = 0; n < 200; n++) { const t = n / 199, q = j => .5 * (2 * b[j] + (c[j] - a[j]) * t + (2 * a[j] - 5 * b[j] + 4 * c[j] - e[j]) * t * t + (3 * b[j] - a[j] - 3 * c[j] + e[j]) * t ** 3); disc(im, q(0) * k, q(1) * k, r * k); } } }
function resample(src, w, h, W, H) {          // bicubic, one channel
  const pass = (s, n, m, lines, get, set) => { const sc = n / m; for (let i = 0; i < m; i++) { const c = (i + .5) * sc, a = Math.floor(c - 1.5), ws = []; let sum = 0;
      for (let k = a; k < a + 4; k++) { const x = Math.abs(k + .5 - c), v = x < 1 ? 1.5 * x ** 3 - 2.5 * x * x + 1 : x < 2 ? -.5 * x ** 3 + 2.5 * x * x - 4 * x + 2 : 0; if (k >= 0 && k < n) { ws.push([k, v]); sum += v; } }
      for (let l = 0; l < lines; l++) { let v = 0; for (const [k, q] of ws) v += get(k, l) * q; set(i, l, Math.max(0, Math.min(255, v / sum))); } } };
  const t = new Float32Array(W * h), r = new Float32Array(W * H);
  pass(src, w, W, h, (k, l) => src[l * w + k], (i, l, v) => t[l * W + i] = v); pass(t, h, H, W, (k, l) => t[k * W + l], (i, l, v) => r[i * W + l] = v); return r; }
function blur(s, w, h, sg) { const R = Math.ceil(sg * 3), g = []; let sum = 0; for (let i = -R; i <= R; i++) { g.push(Math.exp(-i * i / (2 * sg * sg))); sum += g[i + R]; }
  const go = (s, n, st, lines, ls) => { const r = new Float32Array(s.length); for (let l = 0; l < lines; l++) for (let i = 0; i < n; i++) { let v = 0; for (let k = -R; k <= R; k++) v += s[l * ls + Math.max(0, Math.min(n - 1, i + k)) * st] * g[k + R]; r[l * ls + i * st] = v / sum; } return r; };
  return go(go(s, w, 1, h, w), h, w, w, 1); }

async function buildHD(zp, zb, german) {
  const files = new Map();
  const load = async n => { if (!zp.has(n)) throw new ToolError('pack', n); const b = await zp.get(n), v = dv(b), w = v.getUint32(68, true), h = v.getUint32(72, true);
    if (b.length !== 92 + w * h * 4) throw new ToolError('pack', n); return [b.slice(0, 92), new Img(w, h, new Uint8ClampedArray(b.slice(92).buffer))]; };
  const save = (n, head, im) => files.set('alt/textures/german/' + n, cat(head, new Uint8Array(im.d.buffer)));
  const names = new Map(); for (const n of zb.map.keys()) if (n.includes('segment2')) names.set(crc64(n), n);
  const L = dv(await zb.get('bin/segment2/main_font_lut')), glyph = c => load('alt/' + names.get(L.getBigUint64(68 + 8 * c, true)));
  let head, W, H;                             // the drawing is upright, the game stores it turned
  for (const [code, b] of [[0x62, 0x24], [0x92, 0x32], [0x82, 0x38], [0x66, 0x0A], [0x96, 0x18], [0x86, 0x1E]]) {
    const [hd, raw] = await glyph(b), im = rot(raw, false); head = hd; W = im.w; H = im.h; const k = W / 256; let x0 = W, x1 = 0, y0 = H;
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (im.d[(y * W + x) * 4 + 3]) { x0 = Math.min(x0, x); x1 = Math.max(x1, x + 1); y0 = Math.min(y0, y); }
    const m = (x0 + x1) / 2 + 4 * k, y = Math.max(20 * k, y0 - ((code & 15) === 6 ? 34 : 46) * k);
    disc(im, m - 32 * k, y, 17 * k); disc(im, m + 32 * k, y, 17 * k); save('font_' + hx(code, 2), hd, rot(im, true));
  }
  let im = new Img(W, H);
  stroke(im, [[112, 408], [112, 230], [124, 160], [164, 142], [196, 172], [182, 222], [146, 250], [190, 286], [212, 340], [196, 390], [158, 400]], 15); save('font_EC', head, rot(im, true));
  im = new Img(W, H); for (const x of [120, 180]) stroke(im, [[x + 14, 372], [x + 8, 404], [x - 10, 430]], 14); save('font_ED', head, rot(im, true));
  const [mh, mi] = await load('alt/levels/menu/main_menu_seg7.0AEC0'), s = mi.w / 8; im = new Img(mi.w, mi.h);
  for (const c of [2.5, 4.5]) disc(im, c * s, 2.5 * s, .42 * s); save('menu_umlaut', mh, im);
  const [rh, ref] = await load('alt/textures/segment2/segment2.01400'), RW = ref.w, RH = ref.h;
  for (const [n, t] of german) {
    if (!n.startsWith('textures/german/hud_')) continue;
    let a = new Float32Array(256), c = [0, 1, 2].map(() => new Float32Array(256)), al = new Uint8Array(256);
    for (let i = 0; i < 256; i++) { const p = t[80 + 2 * i] << 8 | t[81 + 2 * i]; a[i] = 255 * (p & 1); al[i] = p & 1; [11, 6, 1].forEach((s, k) => c[k][i] = Math.floor((p >> s & 31) * 255 / 31)); }
    for (let r = 0; r < 4; r++) {             // spread the colours below the transparent edge
      const g = c.map(x => x.slice()), na = al.slice();
      for (let i = 0; i < 256; i++) if (!al[i]) { const q = []; for (const dx of [-1, 0, 1]) for (const dy of [-1, 0, 1]) { const x = i % 16 + dx, y = (i >> 4) + dy; if (x >= 0 && x < 16 && y >= 0 && y < 16 && al[y * 16 + x]) q.push(y * 16 + x); }
        if (q.length) { na[i] = 1; g.forEach((ch, k) => ch[i] = Math.floor(q.reduce((v, j) => v + c[k][j], 0) / q.length)); } }
      c = g; al = na;
    }
    const A = blur(resample(a, 16, 16, RW, RH), RW, RH, 8 * RW / 512), C = c.map(x => resample(x, 16, 16, RW, RH)), o = new Img(RW, RH);
    for (let i = 0; i < RW * RH; i++) { for (let k = 0; k < 3; k++) o.d[4 * i + k] = C[k][i]; o.d[4 * i + 3] = (A[i] - 118) * 12; }
    save(n.slice(n.lastIndexOf('/') + 1), rh, o);
  }
  return files;
}
