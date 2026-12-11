/* =====================================================================
   Mitochondrion Lab & Study — a menu-level screen of the cell-biology
   game. Loaded by ../index.html as <script type="text/babel">, before
   the engine; it only registers window.CELLBIO_LAB = { MitoLab }.

   Tabs
     INSPECTOR     animated organelle, six views (TEM, MitoTracker,
                   anti-MAO, SDH, pathways, transport) + clickable parts
     STAIN BENCH   SDH muscle fibre typing, liver inclusions under five stains
     SEQUENCES     put import / lipid / metabolism / chain / chemiosmosis
                   steps in order, with animated feedback
     NETWORK       fusion / fission / oxidative hits / cell division sim
     STUDY & QUIZ  the full question bank, mastery per topic, review mode

   Content comes from chapters/ch1-course.js, drawings from
   fx/mito-diagrams.js (+ the game's chain machine), progress from
   lab/progress.js. Each canvas runs one rAF loop that is cancelled on
   unmount, so switching tabs or leaving the Lab leaves nothing running.
   ===================================================================== */
(function () {
  const { useState, useEffect, useRef, useMemo } = React;
  const PX = "'Press Start 2P', monospace", VT = "'VT323', monospace";
  const C = { ink: "#f4ead0", soft: "#e8c0cf", dim: "rgba(244,234,208,0.55)", gold: "#ffd34d", cyan: "#aef0ff", green: "#9fe06a", red: "#ff7a7a", line: "rgba(244,234,208,0.18)", kick: "#7ec84a" };
  const FX = () => window.CELLBIO_FX || {};
  const DW = 320, DH = 180;

  const shuffle = (arr) => { const a = arr.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };

  /* ---------- shared pieces ------------------------------------------ */
  const panel = { background: "rgba(14,8,18,0.78)", border: "1px solid " + C.line, borderRadius: 6, padding: 14, boxSizing: "border-box", textAlign: "left" };
  const Label = ({ children, color = C.kick, style }) => <div style={{ fontFamily: PX, fontSize: 9, letterSpacing: 2, lineHeight: 1.7, color, ...style }}>{children}</div>;
  const Body = ({ children, style }) => <div style={{ fontFamily: VT, fontSize: 19, lineHeight: 1.4, color: C.soft, ...style }}>{children}</div>;
  function Chip({ active, onClick, children, disabled, tone }) {
    const col = tone || C.gold;
    return (
      <button onClick={onClick} disabled={disabled} style={{
        fontFamily: PX, fontSize: 9, padding: "7px 9px", borderRadius: 5, cursor: disabled ? "default" : "pointer",
        color: disabled ? "rgba(244,234,208,0.3)" : active ? col : C.ink, background: active ? "rgba(255,211,77,0.08)" : "rgba(20,12,24,0.5)",
        border: "1px solid " + (active ? col : "rgba(244,234,208,0.3)"),
      }}>{children}</button>
    );
  }
  const Row = ({ children, gap = 6, style }) => <div style={{ display: "flex", flexWrap: "wrap", gap, ...style }}>{children}</div>;
  function Bar({ value, color = C.green }) {
    return (
      <div style={{ height: 6, background: "rgba(244,234,208,0.1)", borderRadius: 3, overflow: "hidden" }}>
        <div style={{ width: Math.round(Math.max(0, Math.min(1, value)) * 100) + "%", height: "100%", background: color }} />
      </div>
    );
  }

  // One animated canvas. `draw(ctx, t, dt)` is read through a ref so the
  // loop never restarts on re-render; the loop is cancelled on unmount.
  function Stage({ draw, onPick, children, aspect = DW / DH }) {
    const ref = useRef(null), drawRef = useRef(draw);
    drawRef.current = draw;
    useEffect(() => {
      const cv = ref.current, ctx = cv.getContext("2d");
      ctx.imageSmoothingEnabled = false;
      let raf = 0, last = performance.now();
      const t0 = last;
      const loop = (now) => {
        const dt = Math.min(0.05, (now - last) / 1000); last = now;
        ctx.setTransform(1, 0, 0, 1, 0, 0);
        try { drawRef.current && drawRef.current(ctx, (now - t0) / 1000, dt); } catch (e) { /* a bad frame never kills the loop */ }
        raf = requestAnimationFrame(loop);
      };
      raf = requestAnimationFrame(loop);
      return () => cancelAnimationFrame(raf);
    }, []);
    const click = (e) => {
      if (!onPick) return;
      const r = ref.current.getBoundingClientRect();
      onPick(((e.clientX - r.left) / r.width) * DW, ((e.clientY - r.top) / r.height) * DH);
    };
    return (
      <div style={{ position: "relative", width: "100%", aspectRatio: String(aspect), borderRadius: 4, overflow: "hidden", border: "1px solid " + C.line }}>
        <canvas ref={ref} width={DW} height={DH} onClick={click} style={{ width: "100%", height: "100%", display: "block", imageRendering: "pixelated", cursor: onPick ? "pointer" : "default" }} />
        {children}
      </div>
    );
  }
  // A marker pinned to diagram coordinates (320×180 space).
  function Pin({ x, y, label, active, onClick, title }) {
    return (
      <button title={title} onClick={onClick} style={{
        position: "absolute", left: (x / DW) * 100 + "%", top: (y / DH) * 100 + "%", transform: "translate(-50%,-50%)",
        minWidth: 20, height: 20, padding: "0 4px", borderRadius: 10, fontFamily: PX, fontSize: 8, lineHeight: "18px",
        color: active ? "#1a1206" : C.ink, background: active ? C.gold : "rgba(14,8,18,0.82)", border: "1px solid " + (active ? C.gold : "rgba(244,234,208,0.6)"),
        cursor: onClick ? "pointer" : "default", pointerEvents: onClick ? "auto" : "none",
      }}>{label}</button>
    );
  }
  const Split = ({ left, right }) => (
    <div style={{ display: "flex", flexWrap: "wrap", gap: 14, alignItems: "flex-start", width: "100%" }}>
      <div style={{ flex: "1.4 1 420px", minWidth: 0 }}>{left}</div>
      <div style={{ flex: "1 1 300px", minWidth: 0, display: "flex", flexDirection: "column", gap: 10 }}>{right}</div>
    </div>
  );

  /* ---------- INSPECTOR ------------------------------------------------ */
  function Inspector({ course, progress }) {
    const [overlay, setOverlay] = useState("em");
    const [focus, setFocus] = useState("crista");
    const [seen, setSeen] = useState(() => new Set(["em"]));
    const D = FX().diagrams;
    const ov = course.overlays.find((o) => o.id === overlay);
    const visible = Object.keys(course.parts).filter((id) => course.parts[id].layers.includes(overlay) && D.mitoAnchors[id]);
    const part = course.parts[focus];
    const pick = (id) => { setOverlay(id); setSeen((s) => { const n = new Set(s); n.add(id); if (n.size === course.overlays.length) progress.markLab("inspector"); return n; }); };
    const onPick = (x, y) => {
      let best = null, bd = 14 * 14;
      for (const id of visible) { const a = D.mitoAnchors[id], d = (a.x - x) ** 2 + (a.y - y) ** 2; if (d < bd) { bd = d; best = id; } }
      if (best) setFocus(best);
    };
    return (
      <Split
        left={<>
          <Stage draw={(ctx, t) => D.mito(ctx, { t, overlay, focus: visible.includes(focus) ? focus : null })} onPick={onPick}>
            {visible.map((id, i) => <Pin key={id} x={D.mitoAnchors[id].x} y={D.mitoAnchors[id].y} label={String(i + 1)} active={id === focus} title={course.parts[id].name} onClick={() => setFocus(id)} />)}
          </Stage>
          <Row style={{ marginTop: 10 }}>{course.overlays.map((o) => <Chip key={o.id} active={o.id === overlay} onClick={() => pick(o.id)}>{o.short}{seen.has(o.id) ? "" : " •"}</Chip>)}</Row>
        </>}
        right={<>
          <div style={panel}>
            <Label>{ov.name}</Label>
            <Body style={{ marginTop: 8 }}>{ov.text}</Body>
          </div>
          <div style={panel}>
            <Label color={C.gold}>{part.name.toUpperCase()}</Label>
            <Body style={{ marginTop: 4, fontSize: 17, color: C.dim, fontStyle: "italic" }}>{part.ro}</Body>
            <Body style={{ marginTop: 8 }}>{part.text}</Body>
          </div>
          <div style={panel}>
            <Label>IN THIS VIEW</Label>
            <Row style={{ marginTop: 8 }}>{visible.map((id, i) => <Chip key={id} active={id === focus} onClick={() => setFocus(id)}>{i + 1}. {course.parts[id].name}</Chip>)}</Row>
          </div>
        </>}
      />
    );
  }

  /* ---------- STAIN BENCH -------------------------------------------- */
  function MuscleBench({ course, progress, sound }) {
    const D = FX().diagrams, L = useMemo(() => D.muscleLayout(), [D]);
    const [stain, setStain] = useState("sdh");
    const [sel, setSel] = useState(null);
    const [picks, setPicks] = useState({});
    const [reveal, setReveal] = useState(false);
    const nPicked = Object.keys(picks).length;
    const nRight = Object.keys(picks).filter((k) => picks[k] === L.fibers[k].type).length;
    const assign = (type) => {
      if (sel == null) return;
      setPicks((p) => ({ ...p, [sel]: type })); setReveal(false); sound("blip");
    };
    const doReveal = () => {
      setReveal(true);
      sound(nRight >= Math.ceil(nPicked * 0.8) ? "pickup" : "hurt");
      if (nPicked >= 12 && nRight / nPicked >= 0.8) progress.markLab("muscle");
    };
    return (
      <Split
        left={<>
          <Stage draw={(ctx, t) => D.muscle(ctx, { t, stain, picks, reveal, selected: sel })} onPick={(x, y) => { const i = L.fiberAt(x, y); if (i >= 0) setSel(i); }} />
          <Row style={{ marginTop: 10 }}>
            <Chip active={stain === "sdh"} onClick={() => setStain("sdh")}>SDH REACTION</Chip>
            <Chip active={stain === "he"} onClick={() => setStain("he")}>ROUTINE STAIN</Chip>
          </Row>
        </>}
        right={<>
          <div style={panel}>
            <Label>FIBRE TYPING</Label>
            <Body style={{ marginTop: 8 }}>Click a fibre, then assign its type from the intensity of the SDH reaction. Classify at least 12 and check your work.
              {stain === "he" && <span style={{ color: C.gold }}> In a routine stain the fibres look alike — that is why enzyme histochemistry is used.</span>}</Body>
            <Row style={{ marginTop: 10 }}>
              {Object.keys(course.fibers).map((k) => <Chip key={k} disabled={sel == null} onClick={() => assign(k)}>{course.fibers[k].name.toUpperCase()}</Chip>)}
            </Row>
            <Row style={{ marginTop: 10, alignItems: "center" }} gap={10}>
              <Chip disabled={!nPicked} onClick={doReveal}>CHECK</Chip>
              <Chip disabled={!nPicked} onClick={() => { setPicks({}); setReveal(false); setSel(null); }}>CLEAR</Chip>
              <Body style={{ fontSize: 18 }}>{nPicked} classified{reveal ? ` · ${nRight} correct` : ""}</Body>
            </Row>
          </div>
          {Object.entries(course.fibers).map(([k, f]) => (
            <div key={k} style={{ ...panel, padding: "10px 14px" }}>
              <Label color={C.gold}>{f.name.toUpperCase()} — SDH {f.sdh.toUpperCase()}</Label>
              <Body style={{ marginTop: 4, fontSize: 18 }}>{f.text}</Body>
            </div>
          ))}
        </>}
      />
    );
  }
  function LiverBench({ course, progress }) {
    const D = FX().diagrams;
    const [stain, setStain] = useState("routine");
    const [seen, setSeen] = useState(() => new Set(["routine"]));
    const cur = course.liverStains.find((s) => s.id === stain);
    const pick = (id) => { setStain(id); setSeen((s) => { const n = new Set(s); n.add(id); if (n.size === course.liverStains.length) progress.markLab("liver"); return n; }); };
    return (
      <Split
        left={<>
          <Stage draw={(ctx, t) => D.liver(ctx, { t, stain })} />
          <Row style={{ marginTop: 10 }}>{course.liverStains.map((s) => <Chip key={s.id} active={s.id === stain} onClick={() => pick(s.id)}>{s.name}{seen.has(s.id) ? "" : " •"}</Chip>)}</Row>
        </>}
        right={<>
          <div style={panel}><Label>{cur.name}</Label><Body style={{ marginTop: 8 }}>{cur.text}</Body></div>
          <div style={panel}>
            <Label>HEPATOCYTE STORES</Label>
            <Body style={{ marginTop: 8 }}>Muscle cells, hepatocytes and adipocytes keep Krebs-cycle fuel in reserve: glucose as glycogen inclusions, fatty acids as lipid droplets. Compare one field under every stain.</Body>
          </div>
        </>}
      />
    );
  }
  function Bench(props) {
    const [view, setView] = useState("muscle");
    return (
      <div style={{ width: "100%" }}>
        <Row style={{ marginBottom: 12 }}>
          <Chip active={view === "muscle"} onClick={() => setView("muscle")}>SKELETAL MUSCLE · SDH</Chip>
          <Chip active={view === "liver"} onClick={() => setView("liver")}>LIVER · INCLUSIONS</Chip>
        </Row>
        {view === "muscle" ? <MuscleBench {...props} /> : <LiverBench {...props} />}
      </div>
    );
  }

  /* ---------- SEQUENCES ---------------------------------------------- */
  function Sequencer({ seq, progress, sound }) {
    const [placed, setPlaced] = useState([]);
    const [pool, setPool] = useState(() => shuffle([...seq.steps, ...seq.decoys]));
    const [note, setNote] = useState(null);
    const done = placed.length >= seq.steps.length;
    const D = FX().diagrams, M = FX().machines;
    const defs = useMemo(() => Object.fromEntries(seq.steps.map((s) => [s.id, s])), [seq]);
    const tryCard = (card) => {
      if (done) return;
      const want = seq.steps[placed.length];
      if (card.id === want.id) {
        const next = [...placed, card.id];
        setPlaced(next); setPool((p) => p.filter((c) => c !== card));
        setNote({ ok: true, title: card.label, text: card.text }); sound("pickup");
        if (next.length === seq.steps.length) progress.markLab("seq-" + seq.id);
      } else {
        const decoy = seq.decoys.find((d) => d.id === card.id);
        setNote({ ok: false, title: card.label, text: decoy ? decoy.text : "Right step, wrong moment — something else has to happen first." + (placed.length ? " Last in place: " + defs[placed[placed.length - 1]].label + "." : "") });
        sound("hurt");
      }
    };
    const restart = () => { setPlaced([]); setPool(shuffle([...seq.steps, ...seq.decoys])); setNote(null); };
    const draw = (ctx, t) => {
      ctx.fillStyle = "#1a0a14"; ctx.fillRect(0, 0, DW, DH);
      if (seq.fx === "import") { ctx.save(); ctx.scale(2, 2); D.importScene(ctx, { x: 7, y: 15, w: 146, h: 60, t, step: placed.length, sockets: true }); ctx.restore(); }
      else if (seq.fx === "chain") {
        ctx.save(); ctx.scale(2, 2);
        ctx.fillStyle = "#9a3a4a"; ctx.fillRect(0, 50, 160, 5); ctx.fillStyle = "#e88a98"; for (let x = 1; x < 160; x += 3) { ctx.fillRect(x, 50, 1, 1); ctx.fillRect(x, 54, 1, 1); }
        M.chain(ctx, { x0: 26, x1: 134, y: 50, t, dt: 1 / 60, ch: { order: seq.steps.map((s) => s.id), progress: placed.length }, defs, bio: { potential: 1, atpRate: 0, stress: 0 } });
        ctx.restore();
      }
    };
    const pipeline = (
      <div style={{ ...panel, display: "flex", flexDirection: "column", gap: 6 }}>
        {seq.steps.map((s, i) => (
          <div key={s.id} style={{ display: "flex", gap: 10, alignItems: "center", fontFamily: VT, fontSize: 19, color: i < placed.length ? C.ink : C.dim }}>
            <div style={{ width: 22, height: 22, borderRadius: 4, flex: "none", fontFamily: PX, fontSize: 9, lineHeight: "22px", textAlign: "center", border: "1px " + (i < placed.length ? "solid " + C.green : i === placed.length ? "dashed " + C.gold : "dashed " + C.line), color: i < placed.length ? C.green : C.dim }}>{i + 1}</div>
            {i < placed.length ? s.label : i === placed.length ? "?" : ""}
          </div>
        ))}
      </div>
    );
    return (
      <Split
        left={<>
          {seq.fx ? (
            <Stage draw={draw}>
              {seq.fx === "import" && [["CYTOSOL", 60], ["OMM", 137], ["IMS", 160], ["IMM", 190], ["MATRIX", 260]].map(([l, x]) => (
                <div key={l} style={{ position: "absolute", top: "8%", left: (x / DW) * 100 + "%", transform: "translateX(-50%)", fontFamily: PX, fontSize: 8, color: C.dim }}>{l}</div>
              ))}
              {seq.fx === "chain" && [["NADH", 22, 126], ["O2 → H2O", 290, 126], ["MATRIX", 40, 40], ["INTERMEMBRANE SPACE", 120, 150]].map(([l, x, y]) => (
                <div key={l} style={{ position: "absolute", top: (y / DH) * 100 + "%", left: (x / DW) * 100 + "%", transform: "translateX(-50%)", fontFamily: VT, fontSize: 17, color: C.dim, whiteSpace: "nowrap" }}>{l}</div>
              ))}
            </Stage>
          ) : null}
          <div style={{ marginTop: seq.fx ? 10 : 0 }}>{pipeline}</div>
        </>}
        right={<>
          <div style={panel}><Label>{seq.name.toUpperCase()}</Label><Body style={{ marginTop: 8 }}>{seq.intro}</Body></div>
          <div style={{ ...panel, display: "flex", flexDirection: "column", gap: 6 }}>
            <Label>{done ? "COMPLETE" : "NEXT STEP — PICK ONE"}</Label>
            {!done && pool.map((c) => (
              <button key={c.id} onClick={() => tryCard(c)} style={{ fontFamily: VT, fontSize: 19, textAlign: "left", color: C.ink, background: "rgba(244,234,208,0.05)", border: "1px solid " + C.line, borderRadius: 5, padding: "6px 10px", cursor: "pointer" }}>{c.label}</button>
            ))}
            {done && <Chip onClick={restart}>RESTART</Chip>}
          </div>
          {note && (
            <div style={{ ...panel, borderColor: note.ok ? "rgba(159,224,106,0.6)" : "rgba(255,122,122,0.6)" }}>
              <Label color={note.ok ? C.green : C.red}>{note.ok ? "IN PLACE" : "NOT HERE"} — {note.title.toUpperCase()}</Label>
              <Body style={{ marginTop: 6 }}>{note.text}</Body>
            </div>
          )}
        </>}
      />
    );
  }
  function Sequences({ course, progress, sound }) {
    const [id, setId] = useState(course.sequences[0].id);
    const labs = progress.labs();
    const seq = course.sequences.find((s) => s.id === id);
    return (
      <div style={{ width: "100%" }}>
        <Row style={{ marginBottom: 12 }}>{course.sequences.map((s) => <Chip key={s.id} active={s.id === id} onClick={() => setId(s.id)}>{s.name.toUpperCase()}{labs["seq-" + s.id] ? " ✓" : ""}</Chip>)}</Row>
        <Sequencer key={id} seq={seq} progress={progress} sound={sound} />
      </div>
    );
  }

  /* ---------- NETWORK (fusion / fission) ----------------------------- */
  const THRESHOLD = 0.6;
  const TRACKS = [40, 90, 140];
  let uid = 0;
  const mkUnit = (x, track, copies) => ({ id: ++uid, x, track, y: track, ang: 0, v: 6 + Math.random() * 6, copies });
  const freshUnits = () => [
    mkUnit(40, 40, [1, 1, 1, 1, 1, 1, 0, 0].map(Boolean)),
    mkUnit(170, 40, [0, 0, 0, 0, 0, 0, 0, 1].map(Boolean)),
    mkUnit(90, 90, [1, 1, 1, 1, 1, 0, 0, 0].map(Boolean)),
    mkUnit(240, 90, [0, 0, 0, 0, 0, 0, 0, 0].map(Boolean)),
    mkUnit(130, 140, [0, 0, 0, 0, 1, 1, 0, 0].map(Boolean)),
  ];
  const mutFrac = (u) => u.copies.filter(Boolean).length / Math.max(1, u.copies.length);
  function Network({ progress, sound }) {
    const D = FX().diagrams;
    const units = useRef(freshUnits());
    const [sel, setSel] = useState([]);
    const [, bump] = useState(0);
    const [log, setLog] = useState("Mitochondria travel along the cytoskeleton. Two of them carry mostly mutant mtDNA (red). Select one or two and act.");
    const [fused, setFused] = useState(false);
    const [split, setSplit] = useState(false);
    const refresh = () => bump((n) => n + 1);
    const list = units.current;
    const sick = list.filter((u) => mutFrac(u) > THRESHOLD).length;
    const copies = list.reduce((n, u) => n + u.copies.length, 0);
    const mutant = list.reduce((n, u) => n + u.copies.filter(Boolean).length, 0);
    const atp = list.reduce((n, u) => n + (mutFrac(u) > THRESHOLD ? 0.15 : 1 - mutFrac(u) * 0.5) * u.copies.length, 0) / Math.max(1, copies);
    useEffect(() => { if (fused && sick === 0) progress.markLab("network"); }, [fused, sick, progress]);

    const draw = (ctx, t, dt) => {
      for (const u of units.current) {
        u.x += u.v * dt; if (u.x > DW + 20) u.x = -20;
        const ty = u.track, f = (x) => ty + Math.sin(x * 0.03 + ty) * 6;
        u.y = f(u.x); u.ang = Math.atan2(f(u.x + 1) - u.y, 1);
      }
      D.network(ctx, { t, units: units.current, selected: sel, threshold: THRESHOLD });
      if (split) { ctx.fillStyle = "rgba(255,224,122,0.8)"; for (let y = 0; y < DH; y += 6) ctx.fillRect(DW / 2, y, 1, 3); }
    };
    const onPick = (x, y) => {
      let best = null, bd = 1e9;
      for (const u of units.current) { const d = Math.hypot(u.x - x, u.y - y); if (d < D.unitLen(u) / 2 + 5 && d < bd) { bd = d; best = u; } }
      if (!best) return;
      setSel((s) => (s.includes(best.id) ? s.filter((i) => i !== best.id) : [...s, best.id].slice(-2))); sound("blip");
    };
    const pct = (u) => Math.round(mutFrac(u) * 100) + "%";
    const fuse = () => {
      const [a, b] = sel.map((id) => list.find((u) => u.id === id));
      if (!a || !b) return;
      let merged = shuffle([...a.copies, ...b.copies]);
      if (merged.length > 16) merged = merged.slice(0, 16);
      const before = `${pct(a)} + ${pct(b)}`;
      a.copies = merged; units.current = list.filter((u) => u !== b);
      setSel([a.id]); setFused(true); sound("pickup");
      setLog(`Fusion: contents mix. Mutant copies ${before} → ${pct(a)}. A partly mutant mitochondrion received an 'infusion' of healthy mtDNA.`);
      refresh();
    };
    const fission = () => {
      const a = list.find((u) => u.id === sel[0]);
      if (!a || a.copies.length < 4) { setLog("Too small to divide — it needs at least 4 mtDNA copies."); return; }
      const cs = shuffle(a.copies), half = Math.floor(cs.length / 2);
      a.copies = cs.slice(0, half);
      const tr = TRACKS[(TRACKS.indexOf(a.track) + 1) % TRACKS.length];
      units.current = [...list, mkUnit(a.x + 10, tr, cs.slice(half))];
      setSel([]); sound("djump");
      setLog(`Fission: the copies are split at random (${pct(a)} and ${pct(units.current[units.current.length - 1])}). Polyploid mtDNA is distributed randomly.`);
      refresh();
    };
    const hit = () => {
      const pool = list.filter((u) => u.copies.some((m) => !m));
      if (!pool.length) return;
      const u = pool[Math.floor(Math.random() * pool.length)], idx = u.copies.map((m, i) => (m ? -1 : i)).filter((i) => i >= 0);
      u.copies[idx[Math.floor(Math.random() * idx.length)]] = true; sound("hurt");
      setLog("Oxidative hit: mtDNA replicates often, sits beside the respiratory chain under permanent oxidative stress, and has almost no non-coding DNA — so this mutation lands in a gene.");
      refresh();
    };
    const divide = () => {
      if (list.length < 8) { setLog(`Only ${list.length} mitochondria. Before cytokinesis they divide massively — use fission first so each daughter cell gets about the same number.`); return; }
      const sorted = [...list].sort((a, b) => a.x - b.x), l = sorted.filter((u) => u.x < DW / 2).length;
      setSplit(true);
      progress.markLab("network-divide"); sound("win");
      setLog(`Cytokinesis: daughter A receives ${l}, daughter B ${list.length - l}. Dividing first kept the numbers close.`);
    };
    const reset = () => { units.current = freshUnits(); setSel([]); setFused(false); setSplit(false); setLog("Reset. Two mitochondria carry mostly mutant mtDNA."); refresh(); };
    return (
      <Split
        left={<>
          <Stage draw={draw} onPick={onPick} />
          <Row style={{ marginTop: 10 }}>
            <Chip disabled={sel.length !== 2} onClick={fuse}>FUSE (2)</Chip>
            <Chip disabled={sel.length !== 1} onClick={fission}>FISSION (1)</Chip>
            <Chip onClick={hit}>OXIDATIVE HIT</Chip>
            <Chip onClick={divide}>CELL DIVISION</Chip>
            <Chip onClick={reset}>RESET</Chip>
          </Row>
        </>}
        right={<>
          <div style={panel}>
            <Label>NETWORK STATUS</Label>
            <div style={{ display: "grid", gridTemplateColumns: "auto auto", columnGap: 16, rowGap: 2, marginTop: 8, fontFamily: VT, fontSize: 19 }}>
              <span style={{ color: C.cyan }}>Mitochondria</span><span style={{ color: C.gold, textAlign: "right" }}>{list.length}</span>
              <span style={{ color: C.cyan }}>mtDNA copies</span><span style={{ color: C.gold, textAlign: "right" }}>{copies}</span>
              <span style={{ color: C.cyan }}>Mutant copies</span><span style={{ color: C.gold, textAlign: "right" }}>{Math.round((mutant / Math.max(1, copies)) * 100)}%</span>
              <span style={{ color: C.cyan }}>Over {Math.round(THRESHOLD * 100)}% threshold</span><span style={{ color: sick ? C.red : C.green, textAlign: "right" }}>{sick}</span>
            </div>
            <div style={{ marginTop: 8 }}><Label color={C.dim}>OXIDATIVE PHOSPHORYLATION</Label><div style={{ marginTop: 5 }}><Bar value={atp} color={C.gold} /></div></div>
            <Body style={{ marginTop: 10, fontSize: 18 }}>Goal: fuse so that no mitochondrion stays above the threshold.</Body>
          </div>
          <div style={panel}><Label>WHAT HAPPENED</Label><Body style={{ marginTop: 6 }}>{log}</Body></div>
          <div style={panel}>
            <Label>INHERITANCE</Label>
            <Body style={{ marginTop: 6 }}>Mitochondria come from the mother; paternal mitochondria are destroyed right after fertilisation. Mitochondrial diseases tend to start early, are severe and often muscular.
              Mitochondrial replacement therapy moves the in vitro-fertilised nucleus into a normal, enucleated fertilised oocyte that has healthy mitochondria.</Body>
          </div>
        </>}
      />
    );
  }

  /* ---------- STUDY & QUIZ ------------------------------------------- */
  const MITO_IDS = ["omm", "ims", "imm", "crista", "matrix"];
  function buildItem(q, D) {
    if (q.diagram && q.diagram.view === "mito") {
      const letters = shuffle(["A", "B", "C", "D", "E"]), map = {};
      MITO_IDS.forEach((id, i) => { map[id] = letters[i]; });
      const pins = MITO_IDS.map((id) => ({ ...D.mitoAnchors[id], label: map[id] }));
      return { q, fig: { view: "mito", overlay: q.diagram.overlay, pins }, options: ["A", "B", "C", "D", "E"].map((l) => ({ label: l, correct: l === map[q.diagram.target] })) };
    }
    if (q.diagram && q.diagram.view === "muscle") {
      const L = D.muscleLayout(), chosen = [];
      for (const type of ["I", "IIa", "IIb"]) {
        const cand = L.fibers.map((f, i) => ({ f, i })).filter(({ f }) => f.type === type && f.cx > 30 && f.cx < 290 && f.cy > 25 && f.cy < 155);
        chosen.push({ ...cand[Math.floor(Math.random() * cand.length)], type });
      }
      const letters = shuffle(["A", "B", "C"]);
      const pins = chosen.map((c, k) => ({ x: c.f.cx, y: c.f.cy, label: letters[k] }));
      const right = letters[chosen.findIndex((c) => c.type === q.diagram.target)];
      return { q, fig: { view: "muscle", pins }, options: ["A", "B", "C"].map((l) => ({ label: l, correct: l === right })) };
    }
    return { q, options: shuffle(q.a.map((label, i) => ({ label, correct: i === 0 }))) };
  }
  function Quiz({ course, progress, sound }) {
    const D = FX().diagrams;
    const [phase, setPhase] = useState("setup");
    const [topic, setTopic] = useState("all");
    const [count, setCount] = useState(10);
    const [items, setItems] = useState([]);
    const [i, setI] = useState(0);
    const [chosen, setChosen] = useState(null);
    const [score, setScore] = useState([]);
    const [confirmReset, setConfirmReset] = useState(false);
    const [, bump] = useState(0);
    useEffect(() => progress.subscribe(() => bump((n) => n + 1)), [progress]);
    const summary = progress.summary(course), bonus = progress.bonus(course), labs = progress.labs();
    const missed = course.questions.filter((q) => progress.lastResult(q.id) === false);
    const catName = (id) => (course.categories.find((c) => c.id === id) || {}).short || id;

    const start = (pool) => {
      const pick = shuffle(pool).slice(0, count === "all" ? pool.length : count);
      setItems(pick.map((q) => buildItem(q, D))); setI(0); setChosen(null); setScore([]); setPhase("run");
    };
    const startTopic = () => start(course.questions.filter((q) => topic === "all" || q.cat === topic));
    const item = items[i];
    const answer = (k) => {
      if (chosen != null || !item) return;
      const ok = item.options[k].correct;
      setChosen(k); setScore((s) => [...s, { cat: item.q.cat, ok }]);
      progress.record(item.q.id, ok); sound(ok ? "pickup" : "hurt");
    };
    const next = () => { if (i + 1 >= items.length) setPhase("done"); else { setI(i + 1); setChosen(null); } };
    useEffect(() => {
      if (phase !== "run") return;
      const onKey = (e) => {
        const k = e.key.toLowerCase();
        const n = "12345".indexOf(k) >= 0 ? "12345".indexOf(k) : "abcde".indexOf(k);
        if (n >= 0 && item && n < item.options.length && chosen == null) { answer(n); e.preventDefault(); }
        else if ((k === "enter" || k === "arrowright") && chosen != null) { next(); e.preventDefault(); }
      };
      window.addEventListener("keydown", onKey);
      return () => window.removeEventListener("keydown", onKey);
    });

    if (phase === "run" && item) {
      const right = score.filter((s) => s.ok).length;
      return (
        <div style={{ width: "min(760px, 100%)", margin: "0 auto", display: "flex", flexDirection: "column", gap: 10 }}>
          <Row style={{ justifyContent: "space-between", alignItems: "center" }}>
            <Label>QUESTION {i + 1} / {items.length} · {catName(item.q.cat)} · {item.q.kind.toUpperCase()}</Label>
            <Label color={C.gold}>{right} RIGHT</Label>
          </Row>
          <div style={{ height: 4, background: "rgba(244,234,208,0.1)", borderRadius: 2 }}><div style={{ width: ((i + (chosen != null ? 1 : 0)) / items.length) * 100 + "%", height: "100%", background: C.gold, borderRadius: 2 }} /></div>
          <div style={panel}>
            <Body style={{ fontSize: 23, color: C.ink }}>{item.q.q}</Body>
            {item.fig && (
              <div style={{ marginTop: 10, maxWidth: 520 }}>
                <Stage draw={(ctx, t) => (item.fig.view === "mito" ? D.mito(ctx, { t, overlay: item.fig.overlay }) : D.muscle(ctx, { t, stain: "sdh" }))}>
                  {item.fig.pins.map((p) => <Pin key={p.label} x={p.x} y={p.y} label={p.label} />)}
                </Stage>
              </div>
            )}
            <div style={{ display: "flex", flexDirection: item.fig ? "row" : "column", flexWrap: "wrap", gap: 8, marginTop: 14 }}>
              {item.options.map((o, k) => {
                const show = chosen != null, isPick = chosen === k;
                const border = show && o.correct ? C.green : show && isPick ? C.red : C.line;
                return (
                  <button key={k} onClick={() => answer(k)} style={{
                    fontFamily: VT, fontSize: 20, textAlign: "left", color: C.ink, cursor: chosen == null ? "pointer" : "default",
                    background: show && o.correct ? "rgba(159,224,106,0.1)" : show && isPick ? "rgba(255,122,122,0.1)" : "rgba(244,234,208,0.05)",
                    border: "1px solid " + border, borderRadius: 6, padding: "8px 12px", minWidth: item.fig ? 64 : undefined,
                  }}>{item.fig ? o.label : String.fromCharCode(65 + k) + ". " + o.label}</button>
                );
              })}
            </div>
          </div>
          {chosen != null && (
            <div style={{ ...panel, borderColor: item.options[chosen].correct ? "rgba(159,224,106,0.6)" : "rgba(255,122,122,0.6)" }}>
              <Label color={item.options[chosen].correct ? C.green : C.red}>{item.options[chosen].correct ? "CORRECT" : "NOT QUITE"}</Label>
              <Body style={{ marginTop: 6 }}>{item.q.explain}</Body>
              <div style={{ textAlign: "right", marginTop: 8 }}><Chip onClick={next}>{i + 1 >= items.length ? "FINISH ▶" : "NEXT ▶"}</Chip></div>
            </div>
          )}
          <Body style={{ fontSize: 16, color: C.dim }}>Keys: 1–5 or A–E to answer · Enter for next</Body>
        </div>
      );
    }

    if (phase === "done") {
      const right = score.filter((s) => s.ok).length;
      const byCat = {};
      for (const s of score) { byCat[s.cat] = byCat[s.cat] || [0, 0]; byCat[s.cat][1]++; if (s.ok) byCat[s.cat][0]++; }
      return (
        <div style={{ width: "min(560px, 100%)", margin: "0 auto", ...panel }}>
          <Label>SESSION COMPLETE</Label>
          <div style={{ fontFamily: PX, fontSize: 18, color: C.gold, marginTop: 10 }}>{right} / {score.length}</div>
          <div style={{ display: "grid", gridTemplateColumns: "1fr auto", rowGap: 2, columnGap: 16, marginTop: 10, fontFamily: VT, fontSize: 19 }}>
            {Object.entries(byCat).map(([c, [r, n]]) => <React.Fragment key={c}><span style={{ color: C.cyan }}>{catName(c)}</span><span style={{ color: r === n ? C.green : C.gold, textAlign: "right" }}>{r} / {n}</span></React.Fragment>)}
          </div>
          <Row style={{ marginTop: 14 }}>
            <Chip onClick={() => setPhase("setup")}>BACK TO TOPICS</Chip>
            <Chip disabled={!missed.length} onClick={() => start(missed)}>REVIEW MISSED ({missed.length})</Chip>
          </Row>
        </div>
      );
    }

    return (
      <Split
        left={
          <div style={panel}>
            <Label>MASTERY BY TOPIC</Label>
            <Body style={{ fontSize: 17, color: C.dim, marginTop: 4 }}>A topic is mastered when your latest answer is right for {Math.round(course.masteryThreshold * 100)}% of its questions.</Body>
            <div style={{ display: "grid", gridTemplateColumns: "1fr 120px auto", columnGap: 12, rowGap: 9, alignItems: "center", marginTop: 12 }}>
              {course.categories.map((c) => {
                const s = summary[c.id];
                return (
                  <React.Fragment key={c.id}>
                    <button onClick={() => setTopic(c.id)} style={{ background: "none", border: "none", padding: 0, textAlign: "left", cursor: "pointer", fontFamily: VT, fontSize: 19, color: topic === c.id ? C.gold : C.soft }}>{c.name}</button>
                    <Bar value={s.pct} color={s.mastered ? C.green : C.gold} />
                    <span style={{ fontFamily: PX, fontSize: 8, color: s.mastered ? C.green : C.dim, whiteSpace: "nowrap" }}>{s.mastered ? "MASTERED" : `${s.right}/${s.total}`}</span>
                  </React.Fragment>
                );
              })}
            </div>
          </div>
        }
        right={<>
          <div style={panel}>
            <Label>NEW SESSION</Label>
            <Row style={{ marginTop: 10 }}>
              <Chip active={topic === "all"} onClick={() => setTopic("all")}>ALL TOPICS</Chip>
              {course.categories.map((c) => <Chip key={c.id} active={topic === c.id} onClick={() => setTopic(c.id)}>{c.short}</Chip>)}
            </Row>
            <Row style={{ marginTop: 10 }}>
              {[10, 20, "all"].map((n) => <Chip key={n} active={count === n} onClick={() => setCount(n)}>{n === "all" ? "ALL" : n} Q</Chip>)}
            </Row>
            <Row style={{ marginTop: 12 }}>
              <Chip onClick={startTopic}>START ▶</Chip>
              <Chip disabled={!missed.length} onClick={() => start(missed)}>REVIEW MISSED ({missed.length})</Chip>
            </Row>
            <Body style={{ fontSize: 17, color: C.dim, marginTop: 8 }}>{course.questions.length} questions · {course.source}</Body>
          </div>
          <div style={panel}>
            <Label>LAB BONUS</Label>
            <Body style={{ marginTop: 6 }}>Each mastered topic adds +{course.bonusPerTopic} ATP to the start of every run. Current bonus: <span style={{ color: C.gold }}>+{bonus} ATP</span>.</Body>
            <Body style={{ marginTop: 6, fontSize: 17, color: C.dim }}>Lab exercises done: {Object.keys(labs).length}</Body>
            <Row style={{ marginTop: 10 }}>
              {!confirmReset ? <Chip onClick={() => setConfirmReset(true)}>RESET PROGRESS</Chip> : <>
                <Chip tone={C.red} active onClick={() => { progress.reset(); setConfirmReset(false); }}>YES, ERASE ALL</Chip>
                <Chip onClick={() => setConfirmReset(false)}>KEEP</Chip>
              </>}
            </Row>
          </div>
        </>}
      />
    );
  }

  /* ---------- shell ---------------------------------------------------- */
  const TABS = [["inspector", "INSPECTOR"], ["bench", "STAIN BENCH"], ["sequences", "SEQUENCES"], ["network", "NETWORK"], ["quiz", "STUDY & QUIZ"]];
  function MitoLab({ course, progress, ui, sound, onExit }) {
    const [tab, setTab] = useState("inspector");
    if (!course || !progress || !FX().diagrams) {
      return <div style={{ fontFamily: VT, fontSize: 20, color: C.soft }}>Lab content didn't load — check that chapters/ch1-course.js, lab/progress.js and fx/mito-diagrams.js are present.</div>;
    }
    const props = { course, progress, sound };
    return (
      <div style={{ width: "min(1100px, 100%)", display: "flex", flexDirection: "column", alignItems: "center", gap: 14, paddingBottom: 30 }}>
        <div style={{ textAlign: "center" }}>
          <ui.Kicker>· laboratory ·</ui.Kicker>
          <ui.Heading>MITOCHONDRION LAB</ui.Heading>
        </div>
        <Row style={{ justifyContent: "center" }}>
          {TABS.map(([id, label]) => <Chip key={id} active={tab === id} onClick={() => { setTab(id); sound("blip"); }}>{label}</Chip>)}
          <Chip onClick={onExit}>← BACK</Chip>
        </Row>
        {tab === "inspector" && <Inspector {...props} />}
        {tab === "bench" && <Bench {...props} />}
        {tab === "sequences" && <Sequences {...props} />}
        {tab === "network" && <Network {...props} />}
        {tab === "quiz" && <Quiz {...props} />}
      </div>
    );
  }

  window.CELLBIO_LAB = { MitoLab };
})();
