/* =====================================================================
   Chapter I visuals — animated mitochondrial biology
   Plain JS, no build step. Registers renderers on window.CELLBIO_FX that the
   engine (../index.html) looks up by the names chapter data uses:

     backdrops.cristae    inner membrane folding into cristae; fold depth
                          follows membrane potential, walls tremble and
                          redden under oxidative stress, H+ fill the folds
     machines.chain       the respiratory chain as it is assembled: complexes
                          in the membrane, electrons hopping NADH → O2,
                          protons pumped across, electron leak while the
                          chain is incomplete
     machines.synthase    ATP synthase: H+ reservoir, spinning Fo c-ring,
                          rotating stalk, F1 β subunits cycling
                          open → loose → tight, ATP released
     stations.protrusions Asgard archaeon arms reaching for the player as
                          the syntrophic partnership deepens
     ladders.channel      TOM/TIM-style import channel with a threading
                          polypeptide
     envelopes.gramNegative  the player's outer membrane, wobbling, red
                          under stress
     cinematics.engulf    host membrane closing around the player

   Every renderer is stateless apart from what the engine hands it (time,
   the bio state, a chamber's `fx` scratch object), so nothing here needs
   cleanup on reset, level change or unmount.
   ===================================================================== */
(function () {
  const TAU = Math.PI * 2;
  const STRESS_RED = "#ff4a3a";
  const fract = (v) => v - Math.floor(v);
  const hash = (i) => fract(Math.sin(i * 127.1 + 311.7) * 43758.5453);
  // shared primitives come from the engine (cached glow sprites, colour mixing)
  const G = () => window.CELLBIO_GFX;

  function proton(ctx, x, y, a) {
    if (a <= 0) return;
    ctx.globalAlpha = Math.min(1, a);
    ctx.fillStyle = "#ff7a8c";
    const px = Math.round(x), py = Math.round(y);
    ctx.fillRect(px - 1, py, 3, 1);
    ctx.fillRect(px, py - 1, 1, 3);
  }
  function electron(ctx, x, y) {
    G().drawGlow(ctx, x, y, 5, "rgba(255,236,120,0.9)", 0.55);
    ctx.globalAlpha = 1;
    ctx.fillStyle = "#fff6b0";
    ctx.fillRect(Math.round(x) - 1, Math.round(y) - 1, 2, 2);
  }
  function atpGem(ctx, x, y, a) {
    G().drawGlow(ctx, x, y, 5, "rgba(255,210,90,0.8)", 0.5 * a);
    ctx.globalAlpha = a;
    ctx.fillStyle = "#ffd34d";
    ctx.beginPath(); ctx.moveTo(x, y - 2.5); ctx.lineTo(x + 2, y); ctx.lineTo(x, y + 2.5); ctx.lineTo(x - 2, y); ctx.closePath(); ctx.fill();
  }
  function dot(ctx, x, y, r, color) {
    ctx.globalAlpha = 1;
    ctx.fillStyle = "#1a0a14";
    ctx.beginPath(); ctx.arc(x, y, r + 1, 0, TAU); ctx.fill();
    ctx.fillStyle = color;
    ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); ctx.fill();
    ctx.fillStyle = "rgba(255,255,255,0.55)";
    ctx.fillRect(Math.round(x - r * 0.5), Math.round(y - r * 0.6), 1, 1);
  }

  /* ---------- backdrop: inner membrane + cristae --------------------- */
  const CRISTAE_LAYERS = [
    { par: 0.18, alpha: 0.2, depth: 42, w: 9, gap: 30, protons: false },
    { par: 0.4, alpha: 0.4, depth: 72, w: 14, gap: 50, protons: true },
  ];
  function cristae(ctx, o) {
    const { cam, biome, t, bio, VW } = o;
    const pot = bio.potential, stress = bio.stress;
    const wall = G().mix(biome.accent, STRESS_RED, stress * 0.7);
    const head = G().mix(biome.mesh, "#ffd0c8", stress * 0.5);
    const lumen = biome.sky[0];
    const y0 = 7;
    ctx.save();
    // the inner membrane itself, running along the top of the view
    ctx.globalAlpha = 0.45; ctx.fillStyle = wall; ctx.fillRect(0, 0, VW, y0);
    ctx.globalAlpha = 0.5; ctx.strokeStyle = head; ctx.lineWidth = 1; ctx.setLineDash([1, 2]);
    ctx.beginPath(); ctx.moveTo(0, y0 - 1.5); ctx.lineTo(VW, y0 - 1.5); ctx.stroke();
    ctx.setLineDash([]);
    for (const L of CRISTAE_LAYERS) {
      const scroll = cam * L.par;
      const first = Math.floor(scroll / L.gap) - 1;
      const count = Math.ceil(VW / L.gap) + 3;
      const hw = L.w / 2;
      const wob = 0.8 + stress * 2.4;
      for (let k = 0; k < count; k++) {
        const idx = first + k;
        const xc = idx * L.gap - scroll + L.gap / 2;
        // depth: more potential → deeper, fuller folds; ATP output → a working "pulse"
        const d = L.depth * (0.55 + 0.45 * pot) * (0.7 + 0.5 * hash(idx))
          * (1 + 0.05 * Math.sin(t * 1.1 + idx) + bio.atpRate * 0.05 * Math.sin(t * 5 + idx * 1.7));
        const wx = (y) => Math.sin(y * 0.11 + t * 1.4 + idx * 1.3) * wob
          + (stress > 0.25 ? Math.sin(t * 17 + idx * 5 + y) * stress * 0.9 : 0);
        ctx.beginPath();
        for (let y = 0; y <= d - hw; y += 4) { const x = xc - hw + wx(y); y === 0 ? ctx.moveTo(x, y0 + y) : ctx.lineTo(x, y0 + y); }
        const tipY = y0 + d - hw;
        for (let a = Math.PI; a >= 0; a -= Math.PI / 6) ctx.lineTo(xc + Math.cos(a) * hw + wx(d - hw), tipY + Math.sin(a) * hw);
        for (let y = d - hw; y >= 0; y -= 4) ctx.lineTo(xc + hw + wx(y), y0 + y);
        ctx.globalAlpha = L.alpha * 0.7; ctx.fillStyle = lumen; ctx.fill();
        ctx.globalAlpha = L.alpha; ctx.strokeStyle = wall; ctx.lineWidth = 3; ctx.stroke();
        ctx.globalAlpha = L.alpha * 1.2; ctx.strokeStyle = head; ctx.lineWidth = 1; ctx.setLineDash([1, 2]); ctx.stroke(); ctx.setLineDash([]);
        if (L.protons) {
          // pumped protons crowd the intracristal space as the gradient builds
          const m = Math.round(pot * 4);
          for (let j = 0; j < m; j++) {
            const p = fract(t * 0.12 * (1 + bio.atpRate) + hash(idx * 7 + j));
            proton(ctx, xc + Math.sin(t * 1.7 + j * 2.1 + idx) * hw * 0.35, y0 + 3 + p * (d - hw - 2), Math.sin(p * Math.PI) * 0.8);
          }
        }
      }
    }
    ctx.restore();
  }

  /* ---------- machine: respiratory chain ----------------------------- */
  // Above the membrane surface is the matrix; the tile body below it stands in
  // for the intermembrane space. Complexes span the membrane, ubiquinone rides
  // inside it, cytochrome c shuttles on the intermembrane side.
  // Silhouettes follow the real complexes at pixel scale:
  //  "L"     Complex I — a long membrane arm plus a peripheral arm up into the matrix
  //  "dimer" Complex III — two symmetric halves
  //  block   Complex IV (and anything else)
  function block(ctx, x, y, w, h, color) {
    ctx.fillStyle = "#1a0a14"; ctx.fillRect(x - 1, y - 1, w + 2, h + 2);
    ctx.fillStyle = color; ctx.fillRect(x, y, w, h);
    ctx.fillStyle = "rgba(255,255,255,0.35)"; ctx.fillRect(x + 1, y + 1, 1, Math.max(1, h - 4));
  }
  function complexShape(ctx, cx, y, w, def, t, i) {
    const sway = Math.round(Math.sin(t * 1.6 + i) * 0.4);
    const x = Math.round(cx - w / 2) + sway;
    ctx.globalAlpha = 1;
    if (def.shape === "L") {
      block(ctx, x - 1, y, w + 2, 6, def.color);                       // membrane arm
      block(ctx, x + w - 5, y - 11, 5, 11, def.color);                 // matrix arm
      ctx.fillStyle = "rgba(255,240,200,0.8)"; ctx.fillRect(x + w - 4, y - 10, 2, 2); // NADH-binding tip
    } else if (def.shape === "dimer") {
      const h = Math.floor(w / 2);
      block(ctx, x, y - 8, h, 14, def.color);
      block(ctx, x + w - h, y - 8, h, 14, def.color);
    } else {
      block(ctx, x, y - 6, w, 12, def.color);
    }
    ctx.fillStyle = "rgba(0,0,0,0.28)"; ctx.fillRect(x - 1, y, w + 2, 4); // where it crosses the bilayer
  }
  function chainSlotPos(o, i) {
    const n = o.ch.order.length, step = (o.x1 - o.x0) / n;
    const def = o.defs[o.ch.order[i]], cx = o.x0 + step * (i + 0.5);
    if (def.site === "membrane") return { x: cx + Math.sin(o.t * 2.4 + i) * step * 0.3, y: o.y + 2 };
    if (def.site === "ims") return { x: cx + Math.sin(o.t * 2 + i * 1.7) * step * 0.3, y: o.y + 9 + Math.sin(o.t * 3 + i) };
    return { x: cx, y: o.y - 4 };
  }
  function chain(ctx, o) {
    const { x0, x1, y, t, ch, defs } = o;
    const n = ch.order.length, step = (x1 - x0) / n, done = ch.progress, complete = done >= n;
    ctx.save();
    for (let i = 0; i < n; i++) {
      const def = defs[ch.order[i]], cx = x0 + step * (i + 0.5);
      if (i >= done) {
        // empty socket — the next one to fill pulses
        const next = i === done;
        ctx.globalAlpha = next ? 0.55 + 0.35 * Math.sin(t * 5) : 0.22;
        ctx.strokeStyle = next ? "#ffe07a" : "#d8c8d8"; ctx.lineWidth = 1; ctx.setLineDash([2, 2]);
        ctx.strokeRect(Math.round(cx - 4) + 0.5, y - 9.5, 8, 15);
        ctx.setLineDash([]);
        continue;
      }
      const pos = chainSlotPos(o, i);
      if (def.site) dot(ctx, pos.x, pos.y, def.site === "membrane" ? 2.6 : 2.2, def.color);
      else complexShape(ctx, cx, y, Math.min(11, Math.floor(step * 0.78)), def, t, i);
    }
    // proton pumping: matrix (above) → intermembrane space (below)
    const rate = complete ? 1 : 0.45;
    for (let i = 0; i < done; i++) {
      const def = defs[ch.order[i]];
      if (!def.pumps) continue;
      const cx = x0 + step * (i + 0.5);
      for (let k = 0; k < 2; k++) {
        const p = fract(t * 0.55 * rate + k * 0.5 + i * 0.21);
        proton(ctx, cx + Math.sin(p * 8 + i) * 1.2, y - 14 + p * 28, Math.sin(p * Math.PI) * 0.95);
      }
    }
    // electrons hop along whatever part of the chain exists
    if (done >= 1) {
      const path = [{ x: x0 - 6, y: y - 8 }];
      for (let i = 0; i < done; i++) path.push(chainSlotPos(o, i));
      if (complete) path.push({ x: x1 + 6, y: y - 8 });
      const segs = path.length - 1;
      for (let k = 0; k < 3; k++) {
        const u = fract(t * (complete ? 0.45 : 0.3) + k / 3) * segs;
        const s = Math.min(segs - 1, Math.floor(u)), f = u - s, a = path[s], b = path[s + 1];
        electron(ctx, a.x + (b.x - a.x) * f, a.y + (b.y - a.y) * f - Math.sin(f * Math.PI) * 4);
      }
      if (!complete) {
        // dead end: stranded electrons leak onto O2 → superoxide
        const p = fract(t * 0.7), last = path[path.length - 1];
        if (p < 0.4) {
          ctx.globalAlpha = 1 - p / 0.4;
          G().drawGlow(ctx, last.x + 3, last.y - 6 - p * 18, 5, "rgba(255,90,70,0.9)", 0.6 * (1 - p / 0.4));
          ctx.fillStyle = "#ff6a50"; ctx.fillRect(Math.round(last.x + 2), Math.round(last.y - 7 - p * 18), 2, 2);
        }
      } else {
        // 4 e− + O2 + 4 H+ → 2 H2O at Complex IV
        const p = fract(t * 0.45);
        ctx.globalAlpha = 1 - p; ctx.fillStyle = "#7ce0ff";
        ctx.fillRect(Math.round(x1 + 8), Math.round(y - 14 - p * 10), 2, 2);
      }
    }
    ctx.restore();
  }

  /* ---------- machine: ATP synthase ---------------------------------- */
  function synthase(ctx, o) {
    const { x0, x1, y, t, ch, bio, dt } = o;
    const cx = Math.round((x0 + x1) / 2), done = ch.progress, complete = done >= ch.order.length;
    const fx = ch.fx || (ch.fx = { rot: 0 });
    const speed = complete ? 7 : done >= 2 ? 0.6 : 0;
    fx.rot += speed * dt * (0.5 + bio.potential * 0.5);
    const rot = fx.rot;
    ctx.save();
    if (done >= 1) {
      // the proton reservoir on the intermembrane side
      const m = 6 + Math.round(bio.potential * 8);
      for (let j = 0; j < m; j++)
        proton(ctx, cx + (hash(j) - 0.5) * 46 + Math.sin(t * 1.3 + j) * 2, y + 7 + hash(j + 9) * 7 + Math.sin(t * 1.7 + j * 2) * 1.5, 0.75);
    }
    ctx.lineWidth = 1; ctx.setLineDash([2, 2]);
    if (done < 2) { ctx.globalAlpha = done === 1 ? 0.55 + 0.35 * Math.sin(t * 5) : 0.25; ctx.strokeStyle = done === 1 ? "#ffe07a" : "#d8c8d8"; ctx.beginPath(); ctx.ellipse(cx, y + 2, 10, 4, 0, 0, TAU); ctx.stroke(); }
    if (done < 3) { ctx.globalAlpha = done === 2 ? 0.55 + 0.35 * Math.sin(t * 5) : 0.25; ctx.strokeStyle = done === 2 ? "#ffe07a" : "#d8c8d8"; ctx.beginPath(); ctx.arc(cx, y - 18, 8, 0, TAU); ctx.stroke(); }
    ctx.setLineDash([]);
    if (done >= 2) {
      // Fo c-ring: back half, then front half, so it reads as a turning drum
      for (const front of [false, true]) {
        for (let k = 0; k < 10; k++) {
          const a = (k / 10) * TAU + rot;
          if ((Math.sin(a) > 0) !== front) continue;
          ctx.globalAlpha = 1; ctx.fillStyle = front ? "#9fe06a" : "#4f8a34";
          ctx.fillRect(Math.round(cx + Math.cos(a) * 9) - 1, Math.round(y + 2 + Math.sin(a) * 2.6) - 1, front ? 3 : 2, front ? 3 : 2);
        }
      }
      // protons ride the ring from the reservoir up into the matrix
      for (let k = 0; k < 3; k++) {
        const p = fract(t * (complete ? 1.1 : 0.3) + k / 3);
        proton(ctx, cx + Math.cos(rot + k * 2.1) * 8, y + 10 - p * 16, Math.sin(p * Math.PI));
      }
    }
    if (done >= 3) {
      ctx.globalAlpha = 1; ctx.strokeStyle = "#c8b070"; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(cx, y - 1); ctx.lineTo(cx + Math.sin(rot) * 1.5, y - 12); ctx.stroke();
      // F1 hexamer: α (static) alternate with β; each β cycles open → loose → tight
      const phase = Math.floor(rot / (TAU / 3));
      for (let k = 0; k < 6; k++) {
        const a = (k / 6) * TAU - Math.PI / 2;
        const lx = cx + Math.cos(a) * 5, ly = y - 18 + Math.sin(a) * 4.2;
        let col = "#b88a5a";
        if (k % 2 === 0) {
          const st = ((((k / 2 + phase) % 3) + 3) % 3);
          col = st === 0 ? "#8a7a40" : st === 1 ? "#d0a040" : "#ffe07a";
          if (st === 2) G().drawGlow(ctx, lx, ly, 6, "rgba(255,224,122,0.8)", 0.5);
        }
        dot(ctx, lx, ly, 2.6, col);
      }
      if (complete) for (let k = 0; k < 2; k++) {
        const p = fract(t * 0.6 + k * 0.5);
        atpGem(ctx, cx + (k ? 1 : -1) * p * 16, y - 24 - p * 12 + p * p * 4, 1 - p);
      }
    }
    ctx.restore();
  }

  /* ---------- station: Asgard protrusions ---------------------------- */
  function protrusions(ctx, o) {
    const { cx, cy, t, reach, angle, color } = o;
    ctx.save();
    ctx.strokeStyle = color; ctx.fillStyle = color; ctx.lineCap = "round"; ctx.lineWidth = 2; ctx.globalAlpha = 0.85;
    for (let i = 0; i < 5; i++) {
      const base = angle + (i - 2) * (0.75 - reach * 0.3); // the fan narrows as it closes in
      const len = 5 + reach * 26 + Math.sin(t * 1.6 + i) * 2;
      let ex = cx, ey = cy;
      ctx.beginPath();
      for (let s = 0; s <= 8; s++) {
        const u = s / 8, r = 8 + u * len;
        const a = base + Math.sin(t * 2.2 + i * 1.3 + u * 3) * 0.25 * u;
        ex = cx + Math.cos(a) * r; ey = cy + Math.sin(a) * r * 0.9;
        s === 0 ? ctx.moveTo(ex, ey) : ctx.lineTo(ex, ey);
      }
      ctx.stroke();
      ctx.beginPath(); ctx.arc(ex, ey, 1.6, 0, TAU); ctx.fill();
    }
    ctx.restore();
  }

  /* ---------- ladder: protein import channel ------------------------- */
  function channel(ctx, x, y, t, color) {
    ctx.save();
    ctx.globalAlpha = 0.75; ctx.fillStyle = color;
    for (let k = 0; k < 4; k++) { ctx.fillRect(x + 2, y + k * 4, 3, 3); ctx.fillRect(x + 11, y + k * 4 + 2, 3, 3); }
    ctx.globalAlpha = 0.9; ctx.fillStyle = "#fff4d0";
    for (let k = 0; k < 3; k++) {
      const yy = y + 16 - fract(t * 0.9 + k / 3) * 16;
      ctx.fillRect(x + 7 + Math.round(Math.sin(t * 4 + yy * 0.4)), Math.round(yy), 2, 2);
    }
    ctx.restore();
  }

  /* ---------- player envelope (outer membrane) ----------------------- */
  function gramNegative(ctx, o) {
    const { cx, cy, t, stress, color } = o;
    ctx.save();
    ctx.strokeStyle = G().mix(color, STRESS_RED, stress);
    ctx.globalAlpha = 0.5 + stress * 0.35; ctx.lineWidth = 1; ctx.setLineDash([2, 1]);
    ctx.beginPath();
    for (let i = 0; i <= 28; i++) {
      const a = (i / 28) * TAU;
      const w = Math.sin(a * 4 + t * 3) * 0.5 + (stress > 0.2 ? Math.sin(a * 9 + t * 20) * stress * 0.9 : 0);
      const x = cx + Math.cos(a) * (11 + w), yy = cy + Math.sin(a) * (8 + w);
      i === 0 ? ctx.moveTo(x, yy) : ctx.lineTo(x, yy);
    }
    ctx.closePath(); ctx.stroke();
    ctx.restore();
  }

  /* ---------- cinematic: engulfment ---------------------------------- */
  function engulf(ctx, o) {
    const { cx, cy, k, membrane, head, fill, VW, VH } = o;
    const e = Math.min(1, k / 0.75), ease = e * e * (3 - 2 * e);
    const r = 46 - 24 * ease, span = Math.PI * 1.02 * ease;
    ctx.save();
    // the host's surface pushes up from below and wraps both sides
    for (const dir of [1, -1]) {
      ctx.beginPath(); ctx.arc(cx, cy, r, Math.PI / 2, Math.PI / 2 + dir * span, dir < 0);
      ctx.globalAlpha = 0.95; ctx.strokeStyle = membrane; ctx.lineWidth = 5; ctx.stroke();
      ctx.strokeStyle = head; ctx.lineWidth = 1; ctx.setLineDash([1, 2]); ctx.stroke(); ctx.setLineDash([]);
    }
    if (k > 0.75) { ctx.globalAlpha = (k - 0.75) / 0.25; ctx.fillStyle = fill; ctx.fillRect(0, 0, VW, VH); }
    ctx.restore();
  }

  const FX = window.CELLBIO_FX || (window.CELLBIO_FX = {});
  const reg = (group, entries) => { FX[group] = Object.assign(FX[group] || {}, entries); };
  reg("backdrops", { cristae });
  reg("machines", { chain, synthase });
  reg("stations", { protrusions });
  reg("ladders", { channel });
  reg("envelopes", { gramNegative });
  reg("cinematics", { engulf });
})();
