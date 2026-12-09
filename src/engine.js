/* FotoPulih engine — berjalan di Web Worker (atau langsung di halaman).
   Menerjemahkan prompt "professional photo editor" ke langkah otomatis:
   analisis dulu, lalu perbaiki HANYA aspek yang memang bermasalah.
   Bentuk, wajah, proporsi dan tekstur tidak pernah diubah: yang disentuh
   hanya cahaya, warna, kontras dan ketajaman. */
function fpEnhance(data, w, h) {
  var t0 = Date.now();
  var n = w * h, i, k;
  var clamp = function (v, a, b) { return v < a ? a : v > b ? b : v; };
  var lum = function (r, g, b) { return 0.2126 * r + 0.7152 * g + 0.0722 * b; };
  var report = [];
  var add = function (key, label, status, note) { report.push({ key: key, label: label, status: status, note: note }); };
  var pct = function (x) { return Math.round(x * 100); };

  // ---------- 1. Analisis awal (sampel ~400 ribu piksel) ----------
  var step = Math.max(1, Math.floor(Math.sqrt(n / 400000)));
  var S = [];
  for (var y = 0; y < h; y += step) for (var x = 0; x < w; x += step) {
    k = (y * w + x) * 4; S.push(data[k], data[k + 1], data[k + 2]);
  }
  var m = S.length / 3;
  var chromaSum = 0, o1 = 0, o2 = 0, oMag = 0;
  for (i = 0; i < S.length; i += 3) {
    var r = S[i], g = S[i + 1], b = S[i + 2];
    chromaSum += Math.max(r, g, b) - Math.min(r, g, b);
    var a1 = r - g, a2 = (r + g) / 2 - b;
    o1 += a1; o2 += a2; oMag += Math.sqrt(a1 * a1 + a2 * a2);
  }
  var meanChroma = chromaSum / m;
  var hueConsistency = Math.sqrt(o1 * o1 + o2 * o2) / (oMag || 1);
  var mono = meanChroma < 7;                                   // hitam-putih
  var toned = !mono && meanChroma < 60 && hueConsistency > 0.88; // sepia / menguning rata

  // ---------- 2. White balance ----------
  var gR = 1, gG = 1, gB = 1;
  if (mono) {
    add("wb", "White balance", "ok", "Foto hitam-putih, tidak ada rona warna yang perlu dikoreksi.");
  } else {
    // tiga patokan: area netral (abu-abu/putih), area paling terang, dan rata-rata seluruh foto
    var nr = 0, ng = 0, nb = 0, nc0 = 0, ar = 0, ag = 0, ab = 0, ac = 0, Ys = [];
    for (i = 0; i < S.length; i += 3) {
      var r2 = S[i], g2 = S[i + 1], b2 = S[i + 2], Y = lum(r2, g2, b2);
      if (Y < 35 || Y > 250) continue;
      ar += r2; ag += g2; ab += b2; ac++; Ys.push(Y);
      if ((Math.max(r2, g2, b2) - Math.min(r2, g2, b2)) / Y < 0.35) { nr += r2; ng += g2; nb += b2; nc0++; }
    }
    Ys.sort(function (a, b) { return a - b; });
    var yTop = Ys.length ? Ys[Math.floor(Ys.length * 0.97)] : 255, wr = 0, wg = 0, wb2 = 0, wc = 0;
    for (i = 0; i < S.length; i += 3) {
      var Yt = lum(S[i], S[i + 1], S[i + 2]);
      if (Yt >= yTop && Yt <= 250) { wr += S[i]; wg += S[i + 1]; wb2 += S[i + 2]; wc++; }
    }
    var dev = function (r3, g3, b3) { var a3 = (r3 + g3 + b3) / 3; return [r3 / a3 - 1, g3 / a3 - 1, b3 / a3 - 1]; };
    var D = null, src = "";
    if (nc0 >= Math.max(50, ac * 0.03)) { D = dev(nr, ng, nb); src = "neutral"; }
    else if (wc > 20 && ac > 0) {
      var Dw = dev(wr, wg, wb2), Dg = dev(ar, ag, ab);
      var dot = Dw[0] * Dg[0] + Dw[1] * Dg[1] + Dw[2] * Dg[2];
      var nw = Math.hypot(Dw[0], Dw[1], Dw[2]), ng2 = Math.hypot(Dg[0], Dg[1], Dg[2]);
      if (nw > 0 && ng2 > 0 && dot / (nw * ng2) > 0.8) { D = [(Dw[0] + Dg[0]) / 2, (Dw[1] + Dg[1]) / 2, (Dw[2] + Dg[2]) / 2]; src = "global"; }
    }
    if (!D) {
      add("wb", "White balance", "ok", "Tidak ada patokan warna putih yang meyakinkan, warna dibiarkan apa adanya.");
    } else {
      var cast = Math.max(Math.abs(D[0]), Math.abs(D[1]), Math.abs(D[2]));
      var s = clamp((cast - 0.04) / 0.14, 0, 1) * (toned ? 0.7 : 0.85) * (src === "global" ? 0.75 : 1);
      if (cast > 0.06 && s * cast > 0.02) {
        gR = clamp(1 + s * (1 / (1 + D[0]) - 1), 0.72, 1.35);
        gG = clamp(1 + s * (1 / (1 + D[1]) - 1), 0.72, 1.35);
        gB = clamp(1 + s * (1 / (1 + D[2]) - 1), 0.72, 1.35);
        var norm = lum(gR, gG, gB); gR /= norm; gG /= norm; gB /= norm;
        var tint = D[2] < D[0] ? (D[1] > D[2] && D[1] > -0.02 ? "kekuningan" : "kemerahan") : (D[2] > D[1] ? "kebiruan" : "kehijauan");
        if (toned) tint = "kuning/sepia karena usia";
        add("wb", "White balance", "fixed", "Rona " + tint + " terdeteksi (" + pct(cast) + "%), warna dinetralkan" + (toned ? " sebagian agar nuansa lamanya tetap terasa." : "."));
      } else add("wb", "White balance", "ok", "Warna putih dan abu-abu sudah netral.");
    }
  }

  // histogram luminans setelah WB
  var hist = new Float64Array(256);
  for (i = 0; i < S.length; i += 3) hist[clamp(Math.round(lum(S[i] * gR, S[i + 1] * gG, S[i + 2] * gB)), 0, 255)]++;
  var cum = new Float64Array(256), run = 0;
  for (i = 0; i < 256; i++) { run += hist[i]; cum[i] = run / m; }
  var P = function (p) { for (var j = 0; j < 256; j++) if (cum[j] >= p) return j; return 255; };

  // ---------- 3. Kurva nada: level, eksposur, bayangan, highlight, kontras ----------
  var lo = P(0.005), hi = P(0.995), black = 0, white = 255;
  if (lo > 12) black = Math.round(0.85 * Math.min(lo, 60));
  if (hi < 240) white = Math.round(255 - 0.85 * (255 - Math.max(hi, 180)));
  var levels = black > 0 || white < 255;
  var L = function (v) { return clamp((v - black) / (white - black), 0, 1); };
  var med = L(P(0.5)) * 255, gamma = 1, expo = "ok", expoNote = "Terang-gelap foto sudah seimbang.";
  var p90 = L(P(0.9)), lowKey = p90 > 0.78;
  if (med < 82 && lowKey) {
    expoNote = "Foto gelap tapi bagian terangnya normal (latar gelap yang disengaja), jadi tidak dicerahkan.";
  } else if (med < 82) {
    var tgt = med + 0.6 * (118 - med);
    gamma = clamp(Math.log(tgt / 255) / Math.log(Math.max(med, 4) / 255), 0.55, 1);
    expo = "fixed"; expoNote = "Foto terlalu gelap (nada tengah " + Math.round(med) + "/255), dicerahkan ke sekitar " + Math.round(tgt) + ".";
  } else if (med > 172 && L(P(0.05)) * 255 > 55) {
    var tgt2 = med - 0.6 * (med - 145);
    gamma = clamp(Math.log(tgt2 / 255) / Math.log(med / 255), 1, 1.7);
    expo = "fixed"; expoNote = "Foto terlalu terang/pucat (nada tengah " + Math.round(med) + "/255), diturunkan ke sekitar " + Math.round(tgt2) + ".";
  }
  add("exposure", "Eksposur", expo, expoNote);

  var base = function (v) { return Math.pow(L(v), gamma); };
  var shadowFrac = 0, hiFrac = 0, mean = 0, sq = 0, deepBlack = 0, clipped = 0;
  for (i = 0; i < 256; i++) {
    var f = hist[i] / m, t = base(i);
    if (t < 0.1) shadowFrac += f;
    if (t < 0.025) deepBlack += f;
    if (t > 0.94) hiFrac += f;
    if (i >= 253) clipped += f;
    mean += f * t; sq += f * t * t;
  }
  var std = Math.sqrt(Math.max(0, sq - mean * mean)) * 255;
  var lift = 0, recover = 0, sCurve = 0;
  var shadowDetail = shadowFrac > 0 && deepBlack / shadowFrac < 0.6;   // bukan latar hitam polos
  var hiDetail = hiFrac > 0 && clipped / hiFrac < 0.5;                // masih ada detail, bukan putih mati
  if (shadowFrac > 0.12 && shadowDetail) lift = clamp((shadowFrac - 0.08) * 0.8, 0.03, 0.11);
  if (hiFrac > 0.09 && hiDetail) recover = clamp((hiFrac - 0.06) * 0.8, 0.03, 0.12);
  if (std < 48 && !levels) sCurve = clamp((52 - std) / 60, 0.1, 0.4);
  else if (std < 40) sCurve = clamp((44 - std) / 80, 0.05, 0.25);

  add("lighting", "Pencahayaan & kontras", levels || sCurve ? "fixed" : "ok",
    levels ? "Nada pudar (rentang " + lo + "–" + hi + " dari 0–255) direntangkan agar hitam kembali hitam dan putih kembali putih" + (sCurve ? ", lalu kontras ditambah sedikit." : ".")
      : sCurve ? "Cahaya datar (sebaran nada " + Math.round(std) + "), kontras ditambah sedikit." : "Kontras sudah cukup.");
  add("shadows", "Bayangan", lift ? "fixed" : "ok",
    lift ? pct(shadowFrac) + "% area tenggelam di bayangan gelap, detailnya diangkat."
      : shadowFrac > 0.12 ? "Area gelapnya hitam polos (latar), dibiarkan agar tidak jadi abu-abu." : "Detail di area gelap masih terlihat.");
  add("highlights", "Highlight", recover ? "fixed" : "ok",
    recover ? pct(hiFrac) + "% area hampir putih polos, highlight diturunkan agar detail kembali."
      : hiFrac > 0.09 ? "Ada area putih yang sudah terbakar total; detailnya memang tidak tersimpan di foto." : "Area terang tidak terbakar.");

  var LUT = new Float32Array(1024);
  for (i = 0; i < 1024; i++) {
    var v = base(i / 4);
    if (lift) v = v + lift * (v * Math.pow(1 - v, 4)) / 0.08192;
    if (recover) v = v - recover * (Math.pow(v, 4) * (1 - v)) / 0.08192;
    if (sCurve) v = v - sCurve * Math.sin(2 * Math.PI * v) / (2 * Math.PI);
    LUT[i] = clamp(v, 0, 1) * 255;
  }

  // ---------- 4. Warna (saturasi) ----------
  var vib = 0;
  if (mono || toned) {
    add("colors", "Warna", "ok", mono ? "Foto hitam-putih dibiarkan hitam-putih." : "Foto bernuansa satu warna, saturasi tidak ditambah.");
  } else {
    var satSum = 0, sc = 0, chSum = 0;
    for (i = 0; i < S.length; i += 3 * 3) {
      var rr = LUT[clamp(Math.round(S[i] * gR * 4), 0, 1023)], gg = LUT[clamp(Math.round(S[i + 1] * gG * 4), 0, 1023)], bb = LUT[clamp(Math.round(S[i + 2] * gB * 4), 0, 1023)];
      var mx = Math.max(rr, gg, bb), mn = Math.min(rr, gg, bb);
      if (mx < 30) continue;
      satSum += (mx - mn) / mx; chSum += mx - mn; sc++;
    }
    var sat = sc ? satSum / sc : 0;
    if (sc && chSum / sc < 14) add("colors", "Warna", "ok", "Foto hampir tanpa warna (seperti hitam-putih), saturasi tidak ditambah.");
    else if (sat < 0.2) { vib = clamp((0.26 - sat) * 2.2, 0.08, 0.45); add("colors", "Warna", "fixed", "Warna kusam (saturasi " + pct(sat) + "%), dihidupkan secara halus tanpa membuat kulit oranye."); }
    else if (sat > 0.8) { vib = -0.08; add("colors", "Warna", "fixed", "Warna terlalu menyala (saturasi " + pct(sat) + "%), diturunkan sedikit."); }
    else add("colors", "Warna", "ok", "Saturasi warna sudah wajar (" + pct(sat) + "%).");
  }

  // ---------- 5. Terapkan WB + kurva + warna ----------
  var out = new Uint8ClampedArray(data.length);
  var Y0 = new Float32Array(n);
  var qR = gR * 4, qG = gG * 4, qB = gB * 4, ix;
  for (i = 0, k = 0; i < n; i++, k += 4) {
    ix = (data[k] * qR + 0.5) | 0; var R = LUT[ix > 1023 ? 1023 : ix];
    ix = (data[k + 1] * qG + 0.5) | 0; var G = LUT[ix > 1023 ? 1023 : ix];
    ix = (data[k + 2] * qB + 0.5) | 0; var B = LUT[ix > 1023 ? 1023 : ix];
    var Yv = lum(R, G, B);
    if (vib) {
      var mx2 = Math.max(R, G, B), ps = mx2 > 0 ? (mx2 - Math.min(R, G, B)) / mx2 : 0;
      var fac = 1 + vib * (vib > 0 ? (1 - ps) * (1 - ps) : 1);
      R = Yv + (R - Yv) * fac; G = Yv + (G - Yv) * fac; B = Yv + (B - Yv) * fac;
    }
    out[k] = R; out[k + 1] = G; out[k + 2] = B; out[k + 3] = data[k + 3];
    Y0[i] = 0.2126 * out[k] + 0.7152 * out[k + 1] + 0.0722 * out[k + 2];
  }

  // ---------- 6. Ketajaman, noise, kedalaman (diukur pada hasil tahap 5) ----------
  // noise (metode Immerkaer) pada sampel piksel
  var noise = 0, nc = 0, st2 = Math.max(1, Math.floor(Math.sqrt(n / 600000)));
  for (y = 1; y < h - 1; y += st2) for (x = 1; x < w - 1; x += st2) {
    var p = y * w + x;
    noise += Math.abs(Y0[p - w - 1] - 2 * Y0[p - w] + Y0[p - w + 1] - 2 * Y0[p - 1] + 4 * Y0[p] - 2 * Y0[p + 1] + Y0[p + w - 1] - 2 * Y0[p + w] + Y0[p + w + 1]);
    nc++;
  }
  var sigma = nc ? Math.sqrt(Math.PI / 2) * noise / (6 * nc) : 0;
  // ketajaman: di tepi-tepi terkuat, berapa bagian detail yang benar-benar halus (1 px)?
  var B1 = boxBlur(Y0, w, h, 1, 2), B3 = boxBlur(Y0, w, h, 3, 2), d3s = [];
  for (i = 0; i < n; i += st2 * 2) d3s.push(Math.abs(Y0[i] - B3[i]));
  d3s.sort(function (a, b) { return a - b; });
  var edgeThr = d3s.length ? d3s[Math.floor(d3s.length * 0.98)] : 0, e1 = 0, e3 = 0;
  for (i = 0; i < n; i++) { var a3 = Math.abs(Y0[i] - B3[i]); if (a3 >= edgeThr && a3 > 0) { e1 += Math.abs(Y0[i] - B1[i]); e3 += a3; } }
  B3 = null; d3s = null;
  var sharpIdx = e3 ? e1 / e3 : 1;
  if (sigma > 3) sharpIdx -= (sigma - 3) * 0.03;      // butiran menipu ukuran ketajaman
  var sharpAmt = 0, thr = Math.max(2, sigma * 1.5);
  if (sharpIdx < 0.42) sharpAmt = clamp((0.5 - sharpIdx) * 2.5, 0.3, 1.0);
  if (sigma > 5) sharpAmt *= 0.7;

  // kedalaman: kontras lokal dibanding kontras global
  var rBig = Math.max(4, Math.round(Math.max(w, h) / 70));
  var Bl = boxBlur(Y0, w, h, rBig, 3);
  var lc = 0, lcN = 0;
  for (i = 0; i < n; i += st2 * 3) { lc += Math.abs(Y0[i] - Bl[i]); lcN++; }
  lc /= lcN || 1;
  var clarity = lc < 10 ? clamp((12 - lc) * 0.05, 0.12, 0.4) : 0;

  add("sharpness", "Ketajaman", sharpAmt ? "fixed" : "ok",
    sharpAmt ? "Tepi objek kurang tegas, dipertajam" + (sigma > 5 ? " dengan hati-hati karena ada butiran/noise." : ".")
      : "Foto sudah cukup tajam" + (sigma > 5 ? "; butiran halus dibiarkan agar tekstur asli terjaga." : "."));
  add("depth", "Kedalaman", clarity ? "fixed" : "ok",
    clarity ? "Gambar terlihat datar, kontras lokal ditambah agar objek lebih 'keluar' dari latar." : "Pemisahan objek dan latar sudah baik.");

  if (sharpAmt || clarity) {
    var Y1 = Y0;
    if (clarity) {
      Y1 = new Float32Array(n);
      for (i = 0; i < n; i++) { var t2 = Y0[i] / 255, wgt = 4 * t2 * (1 - t2); Y1[i] = Y0[i] + clarity * wgt * (Y0[i] - Bl[i]); }
    }
    Bl = null; B1 = null;
    if (sharpAmt) {
      var Bs = boxBlur(Y1, w, h, 1, 2);
      if (Y1 === Y0) Y1 = new Float32Array(Y0);
      for (i = 0; i < n; i++) {
        var dd = Y1[i] - Bs[i], ad = Math.abs(dd);
        if (ad > thr) Y1[i] += sharpAmt * (dd > 0 ? ad - thr : thr - ad);
      }
    }
    for (i = 0, k = 0; i < n; i++, k += 4) {
      var delta = Y1[i] - Y0[i];
      if (delta) { out[k] += delta; out[k + 1] += delta; out[k + 2] += delta; }
    }
  }

  add("composition", "Komposisi & framing", "skip", "Tidak diubah. Memotong atau meluruskan foto bisa membuang bagian yang penting bagimu.");
  add("distraction", "Elemen pengganggu", "skip", "Tidak dihapus. Menghapus objek butuh AI generatif yang bisa mengubah isi foto.");
  add("identity", "Wajah, tubuh & tekstur", "kept", "Dijaga 100%: hanya cahaya, warna dan ketajaman yang diubah, bentuk dan wajah tidak disentuh.");

  var order = ["lighting", "exposure", "wb", "shadows", "highlights", "colors", "sharpness", "depth", "composition", "distraction", "identity"];
  report.sort(function (a, b) { return order.indexOf(a.key) - order.indexOf(b.key); });
  return { data: out, report: report, ms: Date.now() - t0, mono: mono,
    metrics: { cast: [gR, gG, gB], black: black, white: white, gamma: gamma, lift: lift, recover: recover, sCurve: sCurve, vib: vib, sharpIdx: sharpIdx, sigma: sigma, sharpAmt: sharpAmt, lc: lc, clarity: clarity } };
}

/* blur kotak terpisah (horizontal lalu vertikal), diulang beberapa kali ≈ gaussian */
function boxBlur(src, w, h, r, passes) {
  var a = new Float32Array(src), b = new Float32Array(src.length), x, y, i, acc, inv = 1 / (2 * r + 1);
  for (var p = 0; p < passes; p++) {
    for (y = 0; y < h; y++) {
      var row = y * w, last = row + w - 1; acc = 0;
      for (x = -r; x <= r; x++) acc += a[row + (x < 0 ? 0 : x >= w ? w - 1 : x)];
      for (x = 0; x < w; x++) {
        b[row + x] = acc * inv;
        var ad = row + x + r + 1, rm = row + x - r;
        acc += a[ad > last ? last : ad] - a[rm < row ? row : rm];
      }
    }
    // vertikal: proses per baris agar akses memori berurutan
    var col = new Float64Array(w), lastRow = (h - 1) * w;
    for (x = 0; x < w; x++) col[x] = 0;
    for (y = -r; y <= r; y++) { var yy = (y < 0 ? 0 : y >= h ? h - 1 : y) * w; for (x = 0; x < w; x++) col[x] += b[yy + x]; }
    for (y = 0; y < h; y++) {
      var o = y * w, addR = (y + r + 1) * w, remR = (y - r) * w;
      if (addR > lastRow) addR = lastRow; if (remR < 0) remR = 0;
      for (x = 0; x < w; x++) { a[o + x] = col[x] * inv; col[x] += b[addR + x] - b[remR + x]; }
    }
  }
  return a;
}
if (typeof module !== "undefined") module.exports = { fpEnhance: fpEnhance };
