/* =====================================================================
   Mitochondrion diagrams — animated canvas renderers for the Lab
   (../lab/mito-lab.jsx) plus three in-level pieces registered into the
   game's fx groups:
     machines.route     a pathway built slot by slot (pyruvate's road,
                        fat's road, ER → mitochondrion lipid supply)
     machines.importer  protein import through TOM/TIM, step by step
     stations.fusion    a partner mitochondrion fusing with a mutant one

   Every Lab diagram draws into a 320×180 logical canvas (scaled up with
   pixelated rendering, like the game) and is a pure function of its
   inputs + time — no timers, no listeners, nothing to clean up. Heavy
   static layers (EM grain, muscle and liver sections) are generated
   once and cached.

   Exports on window.CELLBIO_FX.diagrams:
     mito(ctx, { t, overlay, focus })         overlay ∈ em | mitotracker |
                                               mao | sdh | flow | transport
     mitoAnchors                              { partId: { x, y } }
     muscle(ctx, { t, stain, picks, reveal, selected })
     muscleLayout()                           { fibers:[{ type, cx, cy }], fiberAt(x,y) }
     liver(ctx, { t, stain })
     network(ctx, { t, units, selected, threshold })
     importScene(ctx, { x, y, w, h, t, step, sockets })
   ===================================================================== */
(function () {
  const W = 320, H = 180, TAU = Math.PI * 2;
  const G = () => window.CELLBIO_GFX;
  const fract = (v) => v - Math.floor(v);
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  function rng(seed) { let s = seed >>> 0; return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; }; }
  function offscreen(w, h) { const c = document.createElement("canvas"); c.width = w; c.height = h; return c; }

  /* ---------- geometry of the inspector mitochondrion ---------------- */
  // Outer membrane capsule, inner membrane capsule 6 px inside it, eight
  // cristae alternating from the top and the bottom, leaving a free lane
  // along y≈90 where acetyl-CoA travels to the Krebs wheel.
  const OMM = { x: 22, y: 26, w: 276, h: 128 };
  const IMM = { x: 28, y: 32, w: 264, h: 116 };
  const CRISTAE = [78, 102, 126, 150, 174, 198, 222, 246].map((x, i) => ({ x, top: i % 2 === 0 }));
  const CRISTA_DEPTH = 52;
  function capsulePath(ctx, b) {
    const r = b.h / 2;
    ctx.beginPath();
    ctx.moveTo(b.x + r, b.y); ctx.lineTo(b.x + b.w - r, b.y);
    ctx.arc(b.x + b.w - r, b.y + r, r, -Math.PI / 2, Math.PI / 2);
    ctx.lineTo(b.x + r, b.y + b.h);
    ctx.arc(b.x + r, b.y + r, r, Math.PI / 2, Math.PI * 1.5);
    ctx.closePath();
  }
  // y of a capsule's top / bottom edge at x
  function edgeY(b, x, top) {
    const r = b.h / 2, cy = b.y + r;
    const cx = clamp(x, b.x + r, b.x + b.w - r);
    const dx = x - cx, dy = Math.sqrt(Math.max(0, r * r - dx * dx));
    return top ? cy - dy : cy + dy;
  }
  const cristaSpan = (c) => {
    const base = edgeY(IMM, c.x, c.top);
    return c.top ? { y0: base, y1: IMM.y + CRISTA_DEPTH } : { y0: IMM.y + IMM.h - CRISTA_DEPTH, y1: base };
  };

  const mitoAnchors = {
    omm: { x: 150, y: 26 }, ims: { x: 25, y: 90 }, imm: { x: 270, y: 135 }, crista: { x: 126, y: 60 },
    matrix: { x: 188, y: 60 }, mtdna: { x: 138, y: 122 }, ribosome: { x: 150, y: 54 },
    porin: { x: 110, y: 26 }, mao: { x: 210, y: 26 }, acyl: { x: 60, y: 149 }, cytc: { x: 150, y: 130 },
    adk: { x: 295, y: 90 }, cardiolipin: { x: 110, y: 148 }, chain: { x: 222, y: 58 }, synthase: { x: 246, y: 116 },
    symport: { x: 60, y: 38 }, ant: { x: 186, y: 32 }, krebs: { x: 268, y: 90 }, betaox: { x: 88, y: 122 },
  };

  const PAL = {
    em: { bg: "#bdb7ad", omm: "#2b2724", imm: "#2b2724", ims: "#d3cdc3", matrix: "#8f8a83", lw: 1.6 },
    mitotracker: { bg: "#050208", omm: "#ff6a50", imm: "#ff4030", ims: "#a01818", matrix: "#c82020", lw: 1.6 },
    mao: { bg: "#030806", omm: "#8aff7a", imm: "#11301a", ims: "#06140a", matrix: "#081a0c", lw: 2 },
    sdh: { bg: "#efe7da", omm: "#c4b6d0", imm: "#33246e", ims: "#e8e0ee", matrix: "#ddd2e6", lw: 2.2 },
    flow: { bg: "#1a0a14", omm: "#c45a6a", imm: "#e88a98", ims: "#3a1420", matrix: "#5a1e30", lw: 1.6 },
    transport: { bg: "#1a0a14", omm: "#c45a6a", imm: "#e88a98", ims: "#3a1420", matrix: "#5a1e30", lw: 1.6 },
  };

  let grain = null;
  function emGrain() {
    if (grain) return grain;
    grain = offscreen(W, H);
    const g = grain.getContext("2d"), R = rng(77), img = g.createImageData(W, H);
    for (let i = 0; i < W * H; i++) {
      const v = R();
      img.data[i * 4] = img.data[i * 4 + 1] = img.data[i * 4 + 2] = v < 0.5 ? 0 : 255;
      img.data[i * 4 + 3] = Math.floor(R() * 34);
    }
    g.putImageData(img, 0, 0);
    return grain;
  }

  function drawBody(ctx, p, t, wobble) {
    // outer membrane + intermembrane space
    capsulePath(ctx, OMM); ctx.fillStyle = p.ims; ctx.fill();
    ctx.lineWidth = p.lw; ctx.strokeStyle = p.omm; ctx.stroke();
    // matrix
    capsulePath(ctx, IMM); ctx.fillStyle = p.matrix; ctx.fill();
    ctx.strokeStyle = p.imm; ctx.stroke();
    // cristae: inner-membrane folds whose lumen opens into the IMS
    for (let i = 0; i < CRISTAE.length; i++) {
      const c = CRISTAE[i], s = cristaSpan(c), sway = wobble ? Math.sin(t * 1.3 + i) * 0.6 : 0;
      const x = c.x + sway;
      ctx.fillStyle = p.imm;
      ctx.beginPath();
      if (c.top) { ctx.moveTo(x - 3.5, s.y0 - 2); ctx.lineTo(x - 3.5, s.y1 - 3); ctx.quadraticCurveTo(x, s.y1 + 2, x + 3.5, s.y1 - 3); ctx.lineTo(x + 3.5, s.y0 - 2); }
      else { ctx.moveTo(x - 3.5, s.y1 + 2); ctx.lineTo(x - 3.5, s.y0 + 3); ctx.quadraticCurveTo(x, s.y0 - 2, x + 3.5, s.y0 + 3); ctx.lineTo(x + 3.5, s.y1 + 2); }
      ctx.closePath(); ctx.fill();
      ctx.fillStyle = p.ims;
      if (c.top) ctx.fillRect(x - 1.2, s.y0 - 6, 2.4, s.y1 - s.y0 + 3);
      else ctx.fillRect(x - 1.2, s.y0 + 1, 2.4, s.y1 - s.y0 + 5);
    }
  }

  function proton(ctx, x, y, a) {
    ctx.globalAlpha = a; ctx.fillStyle = "#ff7a8c";
    ctx.fillRect(Math.round(x) - 1, Math.round(y), 3, 1); ctx.fillRect(Math.round(x), Math.round(y) - 1, 1, 3);
    ctx.globalAlpha = 1;
  }
  function dot(ctx, x, y, r, c, a = 1) { ctx.globalAlpha = a; ctx.fillStyle = c; ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); ctx.fill(); ctx.globalAlpha = 1; }
  function along(path, u) {
    // u in [0,1] along a polyline
    let total = 0; const seg = [];
    for (let i = 1; i < path.length; i++) { const d = Math.hypot(path[i][0] - path[i - 1][0], path[i][1] - path[i - 1][1]); seg.push(d); total += d; }
    let k = clamp(u, 0, 1) * total;
    for (let i = 0; i < seg.length; i++) {
      if (k <= seg[i] || i === seg.length - 1) { const f = seg[i] ? clamp(k / seg[i], 0, 1) : 0; return [path[i][0] + (path[i + 1][0] - path[i][0]) * f, path[i][1] + (path[i + 1][1] - path[i][1]) * f]; }
      k -= seg[i];
    }
    return path[path.length - 1];
  }

  const PYR_PATH = [[100, -4], [100, 26], [100, 40], [112, 90], [256, 90]];
  const FAT_PATH = [[48, 186], [60, 150], [72, 136], [88, 122], [100, 90], [256, 90]];

  function flowLayer(ctx, t, A) {
    // Krebs wheel
    const k = A.krebs;
    ctx.strokeStyle = "#ffd34d"; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.arc(k.x, k.y, 10, 0, TAU); ctx.stroke();
    for (let i = 0; i < 6; i++) { const a = t * 1.6 + (i / 6) * TAU; dot(ctx, k.x + Math.cos(a) * 10, k.y + Math.sin(a) * 10, 1.4, i % 2 ? "#ffd34d" : "#fff0a8"); }
    // β-oxidation spiral
    const b = A.betaox;
    ctx.strokeStyle = "#ffd36e"; ctx.lineWidth = 1; ctx.beginPath();
    for (let i = 0; i <= 28; i++) { const a = i * 0.45 - t * 2, r = 1 + i * 0.2; const x = b.x + Math.cos(a) * r, y = b.y + Math.sin(a) * r; i ? ctx.lineTo(x, y) : ctx.moveTo(x, y); }
    ctx.stroke();
    // pyruvate & fatty acids → acetyl-CoA along the lane
    for (let j = 0; j < 4; j++) {
      const u = fract(t * 0.12 + j / 4), [x, y] = along(PYR_PATH, u);
      dot(ctx, x, y, 1.6, y > 40 ? "#ff9a7a" : "#7ce0ff");
    }
    for (let j = 0; j < 3; j++) {
      const u = fract(t * 0.1 + j / 3 + 0.17), [x, y] = along(FAT_PATH, u);
      dot(ctx, x, y, 1.6, u > 0.45 ? "#ff9a7a" : "#ffd36e");
    }
    // NADH / FADH2 from the wheel to the chain on crista 222, CO2 out
    const ch = A.chain;
    for (let j = 0; j < 3; j++) {
      const u = fract(t * 0.35 + j / 3);
      const x = k.x - 8 + (ch.x + 6 - (k.x - 8)) * u, y = k.y - 6 + (ch.y + 12 - (k.y - 6)) * u - Math.sin(u * Math.PI) * 6;
      dot(ctx, x, y, 1.3, j === 2 ? "#c88cff" : "#f2a83a");
    }
    { const u = fract(t * 0.25); dot(ctx, k.x + 10 + u * 24, k.y + 4 - u * 4, 1.2, "#b8b0b8", 1 - u); }
    // complexes on the walls of crista 222, pumping H+ into its lumen (= IMS)
    const s = cristaSpan(CRISTAE[6]), cols = ["#ff8a5c", "#c88cff", "#7ce0ff"];
    for (let i = 0; i < 3; i++) {
      const y = s.y0 + 8 + i * 14;
      ctx.fillStyle = cols[i]; ctx.fillRect(CRISTAE[6].x + 3, y, 3, 6); ctx.fillRect(CRISTAE[6].x - 6, y + 3, 3, 6);
      const p = fract(t * 0.9 + i * 0.3);
      proton(ctx, CRISTAE[6].x + 7 - p * 7, y + 3, Math.sin(p * Math.PI));
    }
    // electrons step down the wall to O2 → water
    { const u = fract(t * 0.5); dot(ctx, CRISTAE[6].x + 4.5, s.y0 + 6 + u * 40, 1, "#fff6b0"); if (u > 0.85) dot(ctx, CRISTAE[6].x + 8, s.y0 + 46, 1.2, "#7ce0ff", (1 - u) * 6); }
    // ATP synthase heads on crista 246 turning, ATP gems leaving
    const s2 = cristaSpan(CRISTAE[7]);
    for (let i = 0; i < 3; i++) {
      const y = s2.y0 + 8 + i * 14, x = CRISTAE[7].x + 5.5, a = t * 6 + i;
      dot(ctx, x, y, 2.2, "#f2c14e"); dot(ctx, x + Math.cos(a) * 1.4, y + Math.sin(a) * 1.4, 0.9, "#fff0a8");
      const p = fract(t * 0.6 + i * 0.33);
      proton(ctx, CRISTAE[7].x - p * 1, y, 0.6 * Math.sin(p * Math.PI));
      ctx.globalAlpha = 1 - p; ctx.fillStyle = "#ffd34d"; ctx.fillRect(Math.round(x + 3 + p * 10), Math.round(y - p * 6), 2, 2); ctx.globalAlpha = 1;
    }
    // MAO on the outer membrane; acyl-CoA synthesis
    dot(ctx, A.mao.x, A.mao.y, 2.2, "#a8ff9a");
    dot(ctx, A.acyl.x, A.acyl.y, 2.2, "#ffd36e");
    // cytochrome c in a crista lumen
    dot(ctx, A.cytc.x + Math.sin(t * 2) * 0.8, A.cytc.y + Math.sin(t * 1.3) * 6, 1.6, "#ff6e9a");
  }

  function transportLayer(ctx, t, A) {
    // charge separation across the inner membrane
    for (let x = 96; x <= 224; x += 16) {
      ctx.fillStyle = "#ff9aa8"; ctx.fillRect(x - 1, IMM.y - 3, 3, 1); ctx.fillRect(x, IMM.y - 4, 1, 3);
      ctx.fillStyle = "#8ab8ff"; ctx.fillRect(x - 1, IMM.y + 3, 3, 1);
      ctx.fillStyle = "#ff9aa8"; ctx.fillRect(x - 1, IMM.y + IMM.h + 2, 3, 1); ctx.fillRect(x, IMM.y + IMM.h + 1, 1, 3);
      ctx.fillStyle = "#8ab8ff"; ctx.fillRect(x - 1, IMM.y + IMM.h - 4, 3, 1);
    }
    // porins: barrels in the outer membrane with small molecules crossing
    for (const [px, top] of [[110, true], [150, false], [240, true]]) {
      const py = top ? OMM.y : OMM.y + OMM.h;
      ctx.fillStyle = "#7a3040"; ctx.fillRect(px - 4, py - 2, 3, 4); ctx.fillRect(px + 2, py - 2, 3, 4);
      const u = fract(t * 0.7 + px * 0.01), dir = top ? 1 : -1;
      dot(ctx, px + 0.5, py - dir * 8 + dir * u * 14, 1.2, ["#7ce0ff", "#f2c14e", "#ff7a8c"][Math.floor(px / 50) % 3], Math.sin(u * Math.PI));
    }
    // pyruvate–H+ symport (top left) and phosphate–H+ symport (bottom left)
    for (const [sx, top, mol] of [[60, true, "#7ce0ff"], [60, false, "#f2c14e"]]) {
      const sy = edgeY(IMM, sx, top);
      ctx.fillStyle = "#9fe06a"; ctx.fillRect(sx - 3, sy - 2, 6, 4);
      const u = fract(t * 0.6 + (top ? 0 : 0.5)), dir = top ? 1 : -1;
      dot(ctx, sx - 2, sy - dir * 5 + dir * u * 12, 1.3, mol, Math.sin(u * Math.PI));
      proton(ctx, sx + 2, sy - dir * 5 + dir * u * 12, Math.sin(u * Math.PI));
    }
    // ADP3− in / ATP4− out
    { const a = A.ant; ctx.fillStyle = "#9fe06a"; ctx.fillRect(a.x - 3, a.y - 2, 6, 4);
      const u = fract(t * 0.5);
      dot(ctx, a.x - 2, a.y - 6 + u * 12, 1.3, "#a07ae0", Math.sin(u * Math.PI));
      dot(ctx, a.x + 2, a.y + 6 - u * 12, 1.3, "#ffd34d", Math.sin(u * Math.PI)); }
    // cytochrome c (too big for porins) and adenylate kinase in the IMS
    dot(ctx, A.cytc.x, A.cytc.y + Math.sin(t * 1.3) * 6, 1.8, "#ff6e9a");
    { const d = A.adk, u = fract(t * 0.4);
      dot(ctx, d.x - 1, d.y - 8 + u * 6, 1.1, "#ffd34d", 1 - u); dot(ctx, d.x - 1, d.y + 8 - u * 6, 1.1, "#c8a0ff", 1 - u);
      dot(ctx, d.x - 1, d.y - 2 + u * 2, 1.1, "#a07ae0", u); dot(ctx, d.x - 1, d.y + 2 - u * 2, 1.1, "#a07ae0", u); }
    // cardiolipin: four tails
    { const c = A.cardiolipin; ctx.fillStyle = "#ffe07a"; ctx.fillRect(c.x - 2, c.y - 3, 4, 2);
      ctx.fillStyle = "#c8a070"; for (let i = 0; i < 4; i++) ctx.fillRect(c.x - 2 + i, c.y - 1, 1, 3); }
  }

  function mito(ctx, o) {
    const t = o.t || 0, ov = o.overlay || "em", p = PAL[ov] || PAL.em;
    ctx.save();
    ctx.fillStyle = p.bg; ctx.fillRect(0, 0, W, H);
    if (ov === "mitotracker") {
      G().drawGlow(ctx, 160, 90, 150, "rgba(255,50,40,0.55)", 0.5 + Math.sin(t * 1.2) * 0.05);
    }
    if (ov === "mao") G().drawGlow(ctx, 160, 90, 150, "rgba(90,255,90,0.25)", 0.35);
    drawBody(ctx, p, t, ov === "flow" || ov === "transport");
    if (ov === "em") {
      // matrix granularity, mtDNA nucleoid, ribosomes
      ctx.globalAlpha = 0.9; ctx.drawImage(emGrain(), 0, 0); ctx.globalAlpha = 1;
      const m = mitoAnchors.mtdna;
      ctx.strokeStyle = "#4a4640"; ctx.lineWidth = 1; ctx.beginPath(); ctx.arc(m.x, m.y, 4.5, 0, TAU); ctx.stroke();
      ctx.beginPath(); ctx.arc(m.x + 2, m.y + 1, 2.5, 0, TAU); ctx.stroke();
      const R = rng(9);
      for (let i = 0; i < 9; i++) dot(ctx, mitoAnchors.ribosome.x + (R() - 0.5) * 14, mitoAnchors.ribosome.y + (R() - 0.5) * 8, 0.9, "#3a3632");
    }
    if (ov === "sdh") {
      // formazan granules along the inner membrane and cristae
      const R = rng(4);
      for (let i = 0; i < 260; i++) {
        const c = CRISTAE[Math.floor(R() * CRISTAE.length)], s = cristaSpan(c);
        if (R() < 0.35) { const x = IMM.x + 10 + R() * (IMM.w - 20), top = R() < 0.5; dot(ctx, x, edgeY(IMM, x, top) + (top ? 1 : -1), 0.9, "#1c1240"); }
        else dot(ctx, c.x + (R() < 0.5 ? -3 : 3), s.y0 + R() * (s.y1 - s.y0), 0.9, "#1c1240");
      }
    }
    if (ov === "mitotracker") {
      ctx.globalAlpha = 0.35 + Math.sin(t * 2) * 0.05; capsulePath(ctx, OMM); ctx.fillStyle = "#ff3a2a"; ctx.fill(); ctx.globalAlpha = 1;
    }
    if (ov === "flow") flowLayer(ctx, t, mitoAnchors);
    if (ov === "transport") transportLayer(ctx, t, mitoAnchors);
    if (o.focus && mitoAnchors[o.focus]) {
      const a = mitoAnchors[o.focus], r = 7 + Math.sin(t * 5) * 1.2;
      ctx.strokeStyle = "#ffe07a"; ctx.lineWidth = 1; ctx.setLineDash([2, 2]);
      ctx.beginPath(); ctx.arc(a.x, a.y, r, 0, TAU); ctx.stroke(); ctx.setLineDash([]);
    }
    ctx.restore();
  }

  /* ---------- skeletal muscle cross-section (SDH) -------------------- */
  let muscleCache = null;
  function voronoi(cols, rows, seed, jitter) {
    const R = rng(seed), seeds = [];
    const cw = W / cols, rh = H / rows;
    for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++)
      seeds.push({ x: (c + 0.5 + (R() - 0.5) * jitter) * cw + (r % 2 ? cw * 0.25 : 0), y: (r + 0.5 + (R() - 0.5) * jitter) * rh });
    const owner = new Int16Array(W * H), edge = new Uint8Array(W * H);
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      let best = 1e9, bi = 0, second = 1e9;
      for (let i = 0; i < seeds.length; i++) {
        const dx = seeds[i].x - x, dy = (seeds[i].y - y) * 1.1, d = dx * dx + dy * dy;
        if (d < best) { second = best; best = d; bi = i; } else if (d < second) second = d;
      }
      owner[y * W + x] = bi;
      edge[y * W + x] = Math.sqrt(second) - Math.sqrt(best) < 2.2 ? 1 : 0;
    }
    return { seeds, owner, edge };
  }
  function muscleLayout() {
    if (muscleCache) return muscleCache.layout;
    const v = voronoi(10, 6, 1312, 0.55), R = rng(55);
    const fibers = v.seeds.map((s) => { const r = R(); return { type: r < 0.4 ? "I" : r < 0.68 ? "IIa" : "IIb", cx: s.x, cy: s.y }; });
    const paint = (colors, speck) => {
      const c = offscreen(W, H), g = c.getContext("2d"), img = g.createImageData(W, H), N = rng(3);
      for (let i = 0; i < W * H; i++) {
        let col = v.edge[i] ? colors.gap : colors[fibers[v.owner[i]].type];
        const n = (N() - 0.5) * speck;
        img.data[i * 4] = clamp(col[0] + n, 0, 255); img.data[i * 4 + 1] = clamp(col[1] + n, 0, 255); img.data[i * 4 + 2] = clamp(col[2] + n, 0, 255); img.data[i * 4 + 3] = 255;
      }
      g.putImageData(img, 0, 0); return c;
    };
    muscleCache = {
      sdh: paint({ I: [42, 31, 99], IIa: [104, 88, 168], IIb: [204, 196, 228], gap: [243, 239, 232] }, 46),
      he: paint({ I: [226, 148, 172], IIa: [230, 156, 178], IIb: [222, 150, 170], gap: [248, 236, 238] }, 30),
      layout: { fibers, fiberAt: (x, y) => { const xi = Math.floor(x), yi = Math.floor(y); if (xi < 0 || yi < 0 || xi >= W || yi >= H) return -1; return v.edge[yi * W + xi] ? -1 : v.owner[yi * W + xi]; } },
    };
    return muscleCache.layout;
  }
  const TYPE_COLOR = { I: "#ffd34d", IIa: "#7ce0ff", IIb: "#ff9aa8" };
  function muscle(ctx, o) {
    const L = muscleLayout(), t = o.t || 0;
    ctx.save();
    ctx.drawImage(o.stain === "he" ? muscleCache.he : muscleCache.sdh, 0, 0);
    const picks = o.picks || {};
    for (const k in picks) {
      const f = L.fibers[k]; if (!f) continue;
      const ok = picks[k] === f.type;
      ctx.fillStyle = "rgba(10,6,14,0.75)"; ctx.fillRect(Math.round(f.cx) - 4, Math.round(f.cy) - 4, 9, 9);
      ctx.fillStyle = o.reveal ? (ok ? "#9fe06a" : "#ff5a4a") : TYPE_COLOR[picks[k]];
      ctx.fillRect(Math.round(f.cx) - 2, Math.round(f.cy) - 2, 5, 5);
    }
    if (o.selected != null && L.fibers[o.selected]) {
      const f = L.fibers[o.selected], r = 9 + Math.sin(t * 5) * 1.2;
      ctx.strokeStyle = "#ffe07a"; ctx.lineWidth = 1.2; ctx.setLineDash([2, 2]);
      ctx.beginPath(); ctx.arc(f.cx, f.cy, r, 0, TAU); ctx.stroke(); ctx.setLineDash([]);
    }
    ctx.restore();
  }

  /* ---------- liver: glycogen and lipid inclusions ------------------- */
  let liverCache = null;
  const LIVER_STYLE = {
    routine: { cyto: [233, 167, 191], gap: [201, 138, 164], nuc: [91, 58, 138], gly: null, lip: [248, 242, 244] },
    best: { cyto: [216, 212, 228], gap: [180, 176, 200], nuc: [58, 74, 154], gly: [224, 16, 42], lip: [250, 248, 252] },
    sudan3: { cyto: [240, 230, 216], gap: [214, 200, 186], nuc: [122, 138, 192], gly: null, lip: [232, 90, 32] },
    sudanB: { cyto: [240, 230, 216], gap: [214, 200, 186], nuc: [122, 138, 192], gly: null, lip: [21, 21, 21] },
    em: { cyto: [168, 163, 156], gap: [96, 92, 88], nuc: [119, 114, 108], gly: [26, 24, 22], lip: [90, 86, 80] },
  };
  function liverLayout() {
    if (liverCache) return liverCache;
    const v = voronoi(7, 4, 909, 0.5), R = rng(21);
    const cells = v.seeds.map((s) => {
      const lips = [], glys = [];
      if (R() < 0.6) { const n = 1 + Math.floor(R() * 3); for (let i = 0; i < n; i++) lips.push({ x: s.x + (R() - 0.5) * 22, y: s.y + (R() - 0.5) * 18, r: 2.5 + R() * 4.5 }); }
      const g = 4 + Math.floor(R() * 7); for (let i = 0; i < g; i++) glys.push({ x: s.x + (R() - 0.5) * 30, y: s.y + (R() - 0.5) * 26 });
      return { ...s, nx: s.x + (R() - 0.5) * 6, ny: s.y + (R() - 0.5) * 6, lips, glys };
    });
    liverCache = { v, cells, imgs: {} };
    return liverCache;
  }
  function liverImage(stain) {
    const L = liverLayout();
    if (L.imgs[stain]) return L.imgs[stain];
    const st = LIVER_STYLE[stain] || LIVER_STYLE.routine, c = offscreen(W, H), g = c.getContext("2d");
    const img = g.createImageData(W, H), N = rng(8), em = stain === "em";
    for (let i = 0; i < W * H; i++) {
      const col = L.v.edge[i] ? st.gap : st.cyto, n = (N() - 0.5) * (em ? 40 : 18);
      img.data[i * 4] = clamp(col[0] + n, 0, 255); img.data[i * 4 + 1] = clamp(col[1] + n, 0, 255); img.data[i * 4 + 2] = clamp(col[2] + n, 0, 255); img.data[i * 4 + 3] = 255;
    }
    g.putImageData(img, 0, 0);
    const rgb = (a, al = 1) => `rgba(${a[0]},${a[1]},${a[2]},${al})`;
    const R = rng(31);
    for (const cell of L.cells) {
      // nucleus
      g.fillStyle = rgb(st.nuc); g.beginPath(); g.arc(cell.nx, cell.ny, 5, 0, TAU); g.fill();
      if (em) { g.fillStyle = "rgba(40,38,36,0.8)"; for (let i = 0; i < 6; i++) g.fillRect(Math.round(cell.nx + (R() - 0.5) * 7), Math.round(cell.ny + (R() - 0.5) * 7), 1, 1); }
      // glycogen: granule clusters (EM: rosettes, larger and darker than ribosomes)
      if (st.gly) for (const p of cell.glys) {
        for (let k = 0; k < 5; k++) { const a = (k / 5) * TAU; g.fillStyle = rgb(st.gly); g.fillRect(Math.round(p.x + Math.cos(a) * 1.6), Math.round(p.y + Math.sin(a) * 1.6), em ? 1 : 2, em ? 1 : 2); }
        g.fillStyle = rgb(st.gly); g.fillRect(Math.round(p.x), Math.round(p.y), 1, 1);
      }
      if (em) {
        // ribosomes: smaller, paler dots; a few mitochondria with cristae
        g.fillStyle = "rgba(70,66,62,0.9)";
        for (let i = 0; i < 26; i++) g.fillRect(Math.round(cell.x + (R() - 0.5) * 34), Math.round(cell.y + (R() - 0.5) * 30), 1, 1);
        for (let i = 0; i < 2; i++) {
          const mx = cell.x + (R() - 0.5) * 24, my = cell.y + (R() - 0.5) * 20;
          g.strokeStyle = "rgba(40,38,36,0.9)"; g.lineWidth = 1; g.beginPath(); g.ellipse(mx, my, 5, 2.6, R() * 3, 0, TAU); g.stroke();
          g.fillStyle = "rgba(40,38,36,0.9)"; for (let k = -3; k <= 3; k += 2) g.fillRect(Math.round(mx + k), Math.round(my - 1), 1, 2);
        }
      }
      // lipid droplets
      for (const d of cell.lips) {
        g.fillStyle = rgb(st.lip); g.beginPath(); g.arc(d.x, d.y, d.r, 0, TAU); g.fill();
        if (stain === "routine" || stain === "best") { g.strokeStyle = rgb(st.gap, 0.7); g.lineWidth = 0.6; g.stroke(); }
      }
    }
    L.imgs[stain] = c;
    return c;
  }
  function liver(ctx, o) {
    ctx.drawImage(liverImage(o.stain || "routine"), 0, 0);
    // a slow scanning reticle so the bench reads as "live"
    const t = o.t || 0, x = 160 + Math.sin(t * 0.4) * 120, y = 90 + Math.sin(t * 0.55) * 60;
    ctx.save(); ctx.globalAlpha = 0.5; ctx.strokeStyle = o.stain === "em" || o.stain === "sudanB" ? "#ffe07a" : "#2a1a40"; ctx.lineWidth = 1;
    ctx.beginPath(); ctx.arc(x, y, 10, 0, TAU); ctx.moveTo(x - 14, y); ctx.lineTo(x - 6, y); ctx.moveTo(x + 6, y); ctx.lineTo(x + 14, y); ctx.stroke(); ctx.restore();
  }

  /* ---------- fusion / fission network ------------------------------- */
  // units: [{ x, y, ang, copies: [bool mutant], id }]. The Lab owns the
  // state; this only draws it.
  function unitLen(u) { return 14 + u.copies.length * 2.2; }
  function network(ctx, o) {
    const t = o.t || 0, thr = o.threshold || 0.6;
    ctx.save();
    ctx.fillStyle = "#160a14"; ctx.fillRect(0, 0, W, H);
    // microtubule tracks with moving dashes = transport along the cytoskeleton
    ctx.strokeStyle = "rgba(159,212,232,0.28)"; ctx.lineWidth = 1; ctx.setLineDash([4, 4]); ctx.lineDashOffset = -t * 8;
    for (const ty of [40, 90, 140]) { ctx.beginPath(); for (let x = 0; x <= W; x += 8) { const y = ty + Math.sin(x * 0.03 + ty) * 6; x ? ctx.lineTo(x, y) : ctx.moveTo(x, y); } ctx.stroke(); }
    ctx.setLineDash([]);
    for (const u of o.units) {
      const len = unitLen(u), mut = u.copies.filter(Boolean).length / Math.max(1, u.copies.length), sick = mut > thr;
      ctx.save(); ctx.translate(u.x, u.y); ctx.rotate(u.ang);
      const b = { x: -len / 2, y: -5, w: len, h: 10 };
      capsulePath(ctx, b); ctx.fillStyle = sick ? "#4a1a22" : "#5a1e30"; ctx.fill();
      ctx.lineWidth = 1.4; ctx.strokeStyle = sick ? (Math.sin(t * 8) > 0 ? "#ff6a50" : "#a03a3a") : "#e88a98"; ctx.stroke();
      if (o.selected && o.selected.includes(u.id)) { ctx.strokeStyle = "#ffe07a"; ctx.setLineDash([2, 2]); capsulePath(ctx, { x: b.x - 3, y: b.y - 3, w: b.w + 6, h: b.h + 6 }); ctx.stroke(); ctx.setLineDash([]); }
      // a little cristae texture
      ctx.fillStyle = "rgba(232,138,152,0.45)";
      for (let x = b.x + 5; x < b.x + b.w - 5; x += 4) ctx.fillRect(Math.round(x), (Math.round(x) % 8 === 0) ? -4 : 1, 1, 3);
      // mtDNA copies
      u.copies.forEach((m, i) => {
        const x = b.x + 6 + (i / Math.max(1, u.copies.length - 1)) * (b.w - 12), y = (i % 2 ? 1.6 : -1.6) + Math.sin(t * 3 + i) * 0.4;
        ctx.fillStyle = m ? "#ff5a4a" : "#9fe06a"; ctx.fillRect(Math.round(x) - 1, Math.round(y) - 1, 2, 2);
      });
      ctx.restore();
    }
    ctx.restore();
  }

  /* ---------- protein import ----------------------------------------- */
  // Step count follows the course sequence: 1 signal sequence, 2 import
  // receptor, 3 outer translocator, 4 inner translocator, 5 cleavage +
  // chaperone refolding. The precursor advances as far as the machinery
  // that exists, then loops.
  function importScene(ctx, o) {
    const { x, y, w, h, t } = o, step = o.step || 0, cy = y + h * 0.55;
    const ommX = x + w * 0.42, immX = x + w * 0.6;
    ctx.save();
    // membranes (vertical): outer, intermembrane gap, inner
    for (const [mx, col] of [[ommX, "#c45a6a"], [immX, "#e88a98"]]) {
      ctx.fillStyle = col; ctx.fillRect(Math.round(mx) - 2, y, 1, h); ctx.fillRect(Math.round(mx) + 1, y, 1, h);
      ctx.fillStyle = "rgba(255,210,220,0.25)"; for (let yy = y + 1; yy < y + h; yy += 3) ctx.fillRect(Math.round(mx) - 1, yy, 2, 1);
    }
    // ribosome on its mRNA
    const rx = x + w * 0.08;
    ctx.fillStyle = "#9aa8c0"; ctx.beginPath(); ctx.arc(rx, cy - 3, 3.5, 0, TAU); ctx.fill();
    ctx.fillStyle = "#c8d4e8"; ctx.beginPath(); ctx.arc(rx, cy + 1.5, 2.5, 0, TAU); ctx.fill();
    ctx.fillStyle = "#6a7890"; ctx.fillRect(Math.round(rx - 8), Math.round(cy + 4), 16, 1);
    // receptors, translocators
    if (step >= 2) for (const dy of [-6, 6]) { ctx.fillStyle = "#ffd34d"; ctx.fillRect(Math.round(ommX) - 5, Math.round(cy + dy), 3, 1); ctx.fillRect(Math.round(ommX) - 6, Math.round(cy + dy) - 2, 1, 2); ctx.fillRect(Math.round(ommX) - 3, Math.round(cy + dy) - 2, 1, 2); }
    if (step >= 3) { ctx.fillStyle = "#e0a040"; ctx.fillRect(Math.round(ommX) - 2, Math.round(cy) - 4, 4, 2); ctx.fillRect(Math.round(ommX) - 2, Math.round(cy) + 3, 4, 2); }
    if (step >= 4) { ctx.fillStyle = "#e0a040"; ctx.fillRect(Math.round(immX) - 2, Math.round(cy) - 4, 4, 2); ctx.fillRect(Math.round(immX) - 2, Math.round(cy) + 3, 4, 2); }
    // where the precursor can get to
    const stops = [rx + 8, rx + 12, ommX - 6, ommX + (immX - ommX) * 0.6, x + w * 0.8, x + w * 0.8];
    const target = stops[Math.min(step, 5)];
    const period = 4.2, ph = fract(t / period), travel = clamp(ph / 0.7, 0, 1);
    const head = rx + 8 + (target - (rx + 8)) * (step >= 2 ? travel : 0.2 + Math.sin(t * 2) * 0.05);
    const N = 14, gap = 2.2;
    const inMatrix = head > immX + 6;
    const refold = step >= 5 && inMatrix ? clamp((ph - 0.7) / 0.2, 0, 1) : 0;
    const threaded = step >= 3 && head > ommX - 8;
    const fade = ph > 0.94 ? 1 - (ph - 0.94) / 0.06 : 1;
    ctx.globalAlpha = fade;
    for (let i = 0; i < N; i++) {
      // folded = a compact squiggle around the head; threaded = a straight
      // line trailing back through the pores (unfolded)
      const fx = head - 3 + Math.cos(i * 1.3 + t) * 3.2, fy = cy + Math.sin(i * 1.7) * 3.6;
      const lx = head - i * gap, ly = cy + Math.sin(i * 0.9 + t * 4) * 0.4;
      let k = threaded ? 1 : 0;
      if (refold > 0) k = 1 - refold;
      let px = fx * (1 - k) + lx * k, py = fy * (1 - k) + ly * k;
      const isSignal = i < 3 && step >= 1, cleaved = isSignal && refold > 0;
      if (cleaved) { px = head + 6 + i * 2; py = cy + 6 + refold * 10; ctx.globalAlpha = fade * (1 - refold); }
      ctx.fillStyle = isSignal ? "#ff5a4a" : "#7ac84e";
      ctx.fillRect(Math.round(px) - 1, Math.round(py) - 1, 2, 2);
      ctx.globalAlpha = fade;
    }
    // chaperone cupping the refolded protein
    if (step >= 5) { ctx.globalAlpha = 0.85; ctx.strokeStyle = "#9fd4e8"; ctx.lineWidth = 1; ctx.beginPath(); ctx.arc(x + w * 0.8 - 2, cy, 7, 0.3, Math.PI - 0.3); ctx.stroke(); }
    // empty sockets for parts not yet in place
    if (o.sockets) {
      const pos = [[rx + 12, cy - 9], [ommX - 5, cy - 9], [ommX, cy], [immX, cy], [x + w * 0.8, cy - 9]];
      ctx.setLineDash([2, 2]); ctx.lineWidth = 1;
      for (let i = step; i < 5; i++) {
        ctx.globalAlpha = i === step ? 0.55 + 0.35 * Math.sin(t * 5) : 0.22; ctx.strokeStyle = i === step ? "#ffe07a" : "#d8c8d8";
        ctx.strokeRect(Math.round(pos[i][0]) - 3.5, Math.round(pos[i][1]) - 3.5, 7, 7);
      }
      ctx.setLineDash([]);
    }
    ctx.restore();
  }

  /* ---------- in-level machines -------------------------------------- */
  // machines.route — slots between presenter and receiver. Each marker def
  // may set `lane` (cytosol | omm | ims | imm | matrix | er | mam) and
  // `glyph` (enzyme | pore | carrier | cycle | spiral | contact | shuttle).
  // Membrane lanes draw a vertical bilayer through the slot. A molecule
  // travels through the built part; its colour after each slot is
  // `def.tint` (falls back to the previous colour).
  function glyph(ctx, kind, cx, y, t, color, i) {
    ctx.fillStyle = color; ctx.strokeStyle = color; ctx.lineWidth = 1;
    if (kind === "pore") { ctx.fillRect(Math.round(cx) - 4, y - 12, 3, 10); ctx.fillRect(Math.round(cx) + 2, y - 12, 3, 10); }
    else if (kind === "carrier") { ctx.fillRect(Math.round(cx) - 3, y - 13, 7, 11); ctx.fillStyle = "#1a0a14"; ctx.fillRect(Math.round(cx), y - 11 + Math.floor(fract(t * 1.2 + i) * 7), 1, 2); }
    else if (kind === "cycle") { ctx.beginPath(); ctx.arc(cx, y - 8, 5, 0, TAU); ctx.stroke(); for (let k = 0; k < 4; k++) { const a = t * 2 + k * 1.57; ctx.fillRect(Math.round(cx + Math.cos(a) * 5), Math.round(y - 8 + Math.sin(a) * 5), 1, 1); } }
    else if (kind === "spiral") { ctx.beginPath(); for (let k = 0; k <= 18; k++) { const a = k * 0.55 - t * 2.4, r = 0.6 + k * 0.28; const px = cx + Math.cos(a) * r, py = y - 8 + Math.sin(a) * r; k ? ctx.lineTo(px, py) : ctx.moveTo(px, py); } ctx.stroke(); }
    else if (kind === "contact") { ctx.fillRect(Math.round(cx) - 4, y - 14, 2, 13); ctx.fillRect(Math.round(cx) + 3, y - 14, 2, 13); ctx.globalAlpha = 0.6; ctx.fillRect(Math.round(cx) - 1, y - 9 + Math.round(Math.sin(t * 3 + i) * 3), 3, 1); ctx.globalAlpha = 1; }
    else if (kind === "shuttle") { const k = Math.sin(t * 2.2 + i) * 4; ctx.fillRect(Math.round(cx + k) - 2, y - 10, 5, 4); ctx.fillStyle = "#ffd36e"; ctx.fillRect(Math.round(cx + k), y - 11, 1, 1); }
    else { ctx.fillRect(Math.round(cx) - 4, y - 12, 9, 9); ctx.fillStyle = "rgba(255,255,255,0.35)"; ctx.fillRect(Math.round(cx) - 3, y - 11, 1, 5); }
  }
  function route(ctx, o) {
    const { x0, x1, y, t, ch, defs } = o;
    const n = ch.order.length, step = (x1 - x0) / n, done = ch.progress, complete = done >= n;
    ctx.save();
    // membranes first, so glyphs sit on top
    for (let i = 0; i < n; i++) {
      const def = defs[ch.order[i]], cx = x0 + step * (i + 0.5);
      if (def.lane === "omm" || def.lane === "imm" || def.lane === "er") {
        ctx.globalAlpha = i < done ? 0.9 : 0.3; ctx.fillStyle = def.lane === "omm" ? "#c45a6a" : def.lane === "er" ? "#7ab0d8" : "#e88a98";
        ctx.fillRect(Math.round(cx) - 3, y - 26, 1, 26); ctx.fillRect(Math.round(cx) + 3, y - 26, 1, 26);
      }
    }
    for (let i = 0; i < n; i++) {
      const def = defs[ch.order[i]], cx = x0 + step * (i + 0.5);
      if (i >= done) {
        const next = i === done;
        ctx.globalAlpha = next ? 0.55 + 0.35 * Math.sin(t * 5) : 0.22;
        ctx.strokeStyle = next ? "#ffe07a" : "#d8c8d8"; ctx.lineWidth = 1; ctx.setLineDash([2, 2]);
        ctx.strokeRect(Math.round(cx - 5) + 0.5, y - 14.5, 10, 13); ctx.setLineDash([]);
        continue;
      }
      ctx.globalAlpha = 1;
      glyph(ctx, def.glyph, cx, y, t, def.color, i);
    }
    // the travelling molecule
    if (done >= 1) {
      const pts = [x0 - 6]; for (let i = 0; i < done; i++) pts.push(x0 + step * (i + 0.5)); if (complete) pts.push(x1 + 6);
      const segs = pts.length - 1;
      for (let k = 0; k < 2; k++) {
        const u = fract(t * (complete ? 0.32 : 0.22) + k * 0.5) * segs, s = Math.min(segs - 1, Math.floor(u)), f = u - s;
        const px = pts[s] + (pts[s + 1] - pts[s]) * f, py = y - 8 - Math.sin(f * Math.PI) * 3;
        let col = defs[ch.order[0]].tint || defs[ch.order[0]].color;
        for (let i = 0; i < Math.min(s, done); i++) col = defs[ch.order[i]].tint || col;
        ctx.globalAlpha = 1; ctx.fillStyle = col; ctx.fillRect(Math.round(px) - 1, Math.round(py) - 1, 3, 3);
        // symporters carry a proton along
        const d = defs[ch.order[Math.min(s, done - 1)]];
        if (d && d.withProton && f < 0.9) proton(ctx, px + 3, py + 2, 0.9);
      }
      if (complete) { const p = fract(t * 0.6); G().drawGlow(ctx, x1 + 8, y - 10, 6, "rgba(255,224,122,0.8)", 0.6 * (1 - p)); }
    }
    ctx.restore();
  }
  function importer(ctx, o) {
    importScene(ctx, { x: o.x0, y: o.y - 28, w: o.x1 - o.x0, h: 26, t: o.t, step: o.ch.progress, sockets: true });
  }

  /* ---------- in-level station: fusion rescue ------------------------ */
  function fusion(ctx, o) {
    const { cx, cy, t, reach } = o;
    const off = (1 - reach) * 26 + 6, len = 18;
    ctx.save();
    // the healthy partner slides in and merges
    const b = { x: cx - off - len, y: cy - 5, w: len, h: 10 };
    ctx.globalAlpha = 0.55 + reach * 0.35;
    capsulePath(ctx, b); ctx.fillStyle = "#5a1e30"; ctx.fill(); ctx.strokeStyle = "#9fe06a"; ctx.lineWidth = 1; ctx.stroke();
    // nucleoid halo: mutant copies turn healthy as copies arrive
    ctx.globalAlpha = 1;
    const total = 8, bad = Math.round(total * 0.75 * (1 - reach));
    for (let i = 0; i < total; i++) {
      const a = (i / total) * TAU + t * 0.6, r = 15 + Math.sin(t * 2 + i) * 1;
      ctx.fillStyle = i < bad ? "#ff5a4a" : "#9fe06a";
      ctx.fillRect(Math.round(cx + Math.cos(a) * r) - 1, Math.round(cy + Math.sin(a) * r * 0.7) - 1, 2, 2);
    }
    ctx.restore();
  }

  const FX = window.CELLBIO_FX || (window.CELLBIO_FX = {});
  const reg = (group, entries) => { FX[group] = Object.assign(FX[group] || {}, entries); };
  reg("diagrams", { mito, mitoAnchors, muscle, muscleLayout, liver, network, unitLen, importScene, W, H });
  reg("machines", { route, importer });
  reg("stations", { fusion });
})();
