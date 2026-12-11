/* =====================================================================
   Chapter I — The Dawn of the Mitochondrion
   Plain JS (no build step). Registers one chapter with the engine in
   ../index.html. Everything here is data: terrain is laid down through the
   `api` handed to each level's build(), entities are placed in TILE
   coordinates (an entity with no `r` stands on the ground of its column),
   and every fact, quiz and intro is text the engine just displays.

   Arc: a free-living alphaproteobacterium (you) → metabolic partnership
   with an Asgard archaeon → engulfment → earning your keep with a
   respiratory chain → gene transfer to the host nucleus → organelle →
   the working organelle (fuel roads, membrane functions, carriers) →
   the living network (lipids, protein import, fusion, inheritance,
   histochemistry). Levels 1-4 and 1-5 follow the course notes
   (chapters/ch1-course.js); their quizzes draw from that question bank.
   Mechanisms are simplified for play; where the science is still argued
   (order of events in eukaryogenesis, which syntrophy came first), the
   text says so.

   Animated visuals live in ../fx/mito-fx.js and are referenced by name:
   biome.backdrop "cristae", chamber.machine "chain" / "synthase",
   station.fx "protrusions" / "fusion", level.ladderStyle "channel",
   chamber.machine "route" / "importer" (../fx/mito-diagrams.js),
   exit.cinematic "engulf", player.envelope "gramNegative".
   level.bio sets the membrane-potential baseline the HUD meter and the
   cristae respond to; chambers with `drives` raise it or turn it into ATP.
   ===================================================================== */
(function () {
  // ---- sprites: kind ∈ blob | rod | stellate | phage | vent ------------
  // Palettes need O (outline), b (body), d (shade), h (highlight), e/p (eyes)
  // plus any extra characters used in `spots`.
  const sprites = {
    cyano: { kind: "blob", w: 18, h: 14, eyes: true,
      pal: { O: "#123a2a", b: "#3fae7a", d: "#2a7e56", h: "#7ed8a8", e: "#eafff2", p: "#0a2418", g: "#1e6a48" },
      spots: [[4, 9, "g"], [5, 9, "g"], [6, 10, "g"], [11, 10, "g"], [12, 9, "g"], [13, 9, "g"]] },
    asgard: { kind: "stellate", w: 26, h: 22, eyes: true,
      pal: { O: "#3a2e52", b: "#a898d0", d: "#7a6aa8", h: "#d8ccf2", e: "#f4f0ff", p: "#1e1630" } },
    bdello: { kind: "rod", w: 16, h: 10, eyes: true, eyeRow: 4,
      pal: { O: "#2e3410", b: "#a8b048", d: "#7a8230", h: "#d6dc84", e: "#fbffe0", p: "#141806", g: "#5a6020" },
      spots: [[2, 4, "g"], [13, 5, "g"]] },
    phage: { kind: "phage", w: 11, h: 16,
      pal: { O: "#1a2a44", b: "#6a8ec8", d: "#4a6aa0", h: "#a8c8f0", e: "#f0f8ff", p: "#0a1428" },
      spots: [[4, 3, "e"], [6, 3, "e"]] },
    vent: { kind: "vent", w: 14, h: 14,
      pal: { O: "#2a1408", b: "#8a4a2a", d: "#5a2e18", h: "#b8704a", e: "#ffffff", p: "#000000", g: "#ff8a3a" } },
    nadh: { kind: "blob", w: 14, h: 12, eyes: true,
      pal: { O: "#4a2e08", b: "#f2a83a", d: "#c47e1e", h: "#ffd88a", e: "#fffaf0", p: "#2a1804" } },
    o2: { kind: "blob", w: 12, h: 12, eyes: true,
      pal: { O: "#0e3a48", b: "#5ac8e0", d: "#3a9ab4", h: "#a8ecf8", e: "#f4feff", p: "#06202a" } },
    proton: { kind: "blob", w: 12, h: 12, eyes: true,
      pal: { O: "#4a0e1a", b: "#ff6a7e", d: "#c84458", h: "#ffb0bc", e: "#fff4f6", p: "#2a0610" },
      spots: [[5, 8, "O"], [6, 8, "O"], [7, 8, "O"], [6, 7, "O"], [6, 9, "O"]] },
    adp: { kind: "blob", w: 14, h: 12, eyes: true,
      pal: { O: "#2e1a4a", b: "#a07ae0", d: "#7a54b8", h: "#d4bcff", e: "#faf6ff", p: "#160a28" } },
    dna: { kind: "blob", w: 16, h: 14, eyes: true,
      pal: { O: "#1e3a14", b: "#7ac84e", d: "#4f9633", h: "#b4ec8a", e: "#f4ffe8", p: "#0e2008", g: "#ffd36e" },
      spots: [[3, 9, "g"], [4, 10, "g"], [6, 11, "g"], [9, 11, "g"], [11, 10, "g"], [12, 9, "g"]] },
    pore: { kind: "blob", w: 18, h: 12,
      pal: { O: "#2a1a48", b: "#8a6ac8", d: "#5e44a0", h: "#c0a8f0", e: "#ffffff", p: "#000000", k: "#120a24" },
      spots: [[7, 5, "k"], [8, 5, "k"], [9, 5, "k"], [10, 5, "k"], [7, 6, "k"], [8, 6, "k"], [9, 6, "k"], [10, 6, "k"]] },
    // ---- levels 1-4 / 1-5
    glucose: { kind: "blob", w: 12, h: 10, eyes: true,
      pal: { O: "#0e3a48", b: "#7ce0ff", d: "#4aa8c8", h: "#c8f4ff", e: "#f4feff", p: "#06202a" } },
    krebs: { kind: "blob", w: 18, h: 16, eyes: true,
      pal: { O: "#4a3a08", b: "#ffd34d", d: "#c8a030", h: "#fff0a8", e: "#fffaf0", p: "#2a2004", g: "#ff9a3a" },
      spots: [[4, 11, "g"], [8, 13, "g"], [12, 12, "g"], [14, 9, "g"]] },
    fatty: { kind: "rod", w: 16, h: 8, eyes: true, eyeRow: 3,
      pal: { O: "#4a3a08", b: "#ffd36e", d: "#c8a040", h: "#fff0b8", e: "#fffaf0", p: "#2a2004" } },
    acoa: { kind: "blob", w: 14, h: 12, eyes: true,
      pal: { O: "#4a1e10", b: "#ff9a7a", d: "#c86a4a", h: "#ffcab4", e: "#fff6f0", p: "#2a0e06" } },
    complex: { kind: "blob", w: 18, h: 16, eyes: true,
      pal: { O: "#14381e", b: "#5ac87a", d: "#3a9a58", h: "#a8ecbc", e: "#f4fff6", p: "#08200e", g: "#ff8a5c" },
      spots: [[3, 10, "g"], [4, 11, "g"], [13, 11, "g"], [14, 10, "g"]] },
    mao: { kind: "blob", w: 14, h: 12, eyes: true,
      pal: { O: "#1e3a10", b: "#a8ff9a", d: "#6ac85a", h: "#dcffd4", e: "#fbfff8", p: "#0e2008" } },
    cytcp: { kind: "blob", w: 10, h: 10, eyes: true,
      pal: { O: "#4a0e24", b: "#ff6e9a", d: "#c8446e", h: "#ffb4cc", e: "#fff4f8", p: "#2a0614" } },
    adk: { kind: "blob", w: 14, h: 12, eyes: true,
      pal: { O: "#0e3a3a", b: "#5ad8c8", d: "#3aa89a", h: "#b4f4ec", e: "#f4fffe", p: "#062020" } },
    ant: { kind: "blob", w: 14, h: 14, eyes: true,
      pal: { O: "#2e1a4a", b: "#c88cff", d: "#9a64d0", h: "#e8ccff", e: "#fcf8ff", p: "#160a28", g: "#ffd34d" },
      spots: [[4, 10, "g"], [10, 10, "g"]] },
    er: { kind: "rod", w: 26, h: 12, eyes: true, eyeRow: 4,
      pal: { O: "#16304a", b: "#7ab0d8", d: "#4e84b0", h: "#c4e0f4", e: "#f4faff", p: "#081828", g: "#3a6890" },
      spots: [[5, 8, "g"], [9, 8, "g"], [16, 8, "g"], [20, 8, "g"]] },
    mito: { kind: "rod", w: 26, h: 12, eyes: true, eyeRow: 4,
      pal: { O: "#3a1420", b: "#e88a98", d: "#b45a6a", h: "#ffc8d2", e: "#fff6f8", p: "#2a0a12", g: "#8a2a3a" },
      spots: [[6, 7, "g"], [6, 8, "g"], [11, 6, "g"], [11, 7, "g"], [15, 7, "g"], [15, 8, "g"], [20, 6, "g"], [20, 7, "g"]] },
    ribosome: { kind: "blob", w: 14, h: 12, eyes: true,
      pal: { O: "#222a3a", b: "#9aa8c0", d: "#6e7c96", h: "#d0dcec", e: "#f8faff", p: "#101420" } },
    oocyte: { kind: "blob", w: 22, h: 20, eyes: true,
      pal: { O: "#4a2a30", b: "#ffd8d0", d: "#e0aca2", h: "#fff2ee", e: "#fffaf8", p: "#2a1418", g: "#c8607a" },
      spots: [[9, 13, "g"], [10, 13, "g"], [11, 14, "g"], [12, 13, "g"]] },
    histo: { kind: "blob", w: 16, h: 14, eyes: true,
      pal: { O: "#24164a", b: "#8a74d8", d: "#6250b0", h: "#c4b8f4", e: "#faf8ff", p: "#120a28", g: "#ff4060" },
      spots: [[4, 10, "g"], [11, 10, "g"]] },
  };

  const HIDDEN_COLOR = "rgba(255,159,192,0.9)";

  // =====================================================================
  // LEVEL 1-1 — THE PROTEROZOIC SHALLOWS (free-living; hazards; syntrophy)
  // =====================================================================
  const level1 = {
    id: "shallows", name: "The Proterozoic Shallows", color: "#3a7a8a", hiddenCount: 1,
    desc: "Free-living and aerobic in an oxygenating sea. Dodge radicals and phages; feed hydrogen to an archaeon.",
    cols: 120, rows: 11,
    bio: { base: 0.35 }, // a free-living aerobe already keeps a gradient across its plasma membrane
    biomes: [
      { name: "ANOXIC SEDIMENT", end: 38, backdrop: "particles",
        sky: ["#1c1408", "#3e2c12"], tile: ["#5c4420", "#7e6030", "#3a2a12", "#a8844a"], hair: "#c8a060", accent: "#6e5428", mesh: "#e8cc90",
        fact: { name: "THE PROTEROZOIC OCEAN", text: "About two billion years ago, every living cell was a prokaryote — bacteria and archaea, no nucleus, no organelles. You're an alphaproteobacterium: small, free-living, and very good at respiration." } },
      { name: "THE OXYCLINE", end: 78, backdrop: "arrows", flow: 1,
        sky: ["#0c2430", "#1a4a5c"], tile: ["#2e6a78", "#4a8ea0", "#1a4450", "#7cc4d4"], hair: "#9ce0ec", accent: "#3a7a8a", mesh: "#cff4fa",
        fact: { name: "THE OXYCLINE", text: "Cyanobacteria have been releasing O2 since the Great Oxidation Event, about 2.4 billion years ago. Oxygen is the best terminal electron acceptor around — and the source of toxic reactive oxygen species." } },
      { name: "MICROBIAL MAT", end: 9999, backdrop: "waves",
        sky: ["#14260e", "#2e4a1a"], tile: ["#4a7a2a", "#6a9e3e", "#2e4e18", "#a2d070"], hair: "#c4ec8c", accent: "#5a8a34", mesh: "#e4f8c4",
        fact: { name: "MICROBIAL MAT", text: "Mats stack microbes by chemistry, and one cell's waste becomes another's food — syntrophy. Somewhere in here is an archaeon that will change your lineage forever." } },
    ],
    codex: {
      bdello: [
        { name: "BDELLOVIBRIO", text: "A predatory bacterium. It bores into other gram-negative bacteria, settles in their periplasm, and eats them from the inside out." },
        { name: "BDELLOVIBRIO", text: "Microbes have always eaten microbes. The line between predator, parasite and partner can be very thin." },
      ],
      phage: [
        { name: "BACTERIOPHAGE", text: "A virus that infects bacteria: it injects its genome through your envelope and hijacks your ribosomes to copy itself." },
        { name: "BACTERIOPHAGE", text: "Phages are the most abundant biological entities on Earth — estimates run to around 10^31 particles." },
      ],
      fenton: [
        { name: "FENTON CHEMISTRY", text: "Fe2+ + H2O2 → Fe3+ + OH− + •OH. Iron-rich water turns hydrogen peroxide into the hydroxyl radical, the most reactive oxygen species of all." },
        { name: "HYDROXYL RADICAL", text: "•OH reacts with almost anything it touches — membrane lipids, proteins, DNA — within nanoseconds of forming." },
      ],
      superoxide: [
        { name: "SUPEROXIDE (O2•−)", text: "Made when a single stray electron lands on O2. Cells fight back with superoxide dismutase (SOD), which turns it into H2O2, and catalase, which breaks that down." },
      ],
    },
    build(api) {
      api.ground({ seed: 20240611, start: 8, min: 7, max: 9, pits: [[22, 24], [46, 48], [70, 72], [94, 96]] });
      api.platforms([[10, 4, 5], [22, 3, 6], [30, 4, 4], [39, 4, 6], [46, 3, 5], [55, 3, 4], [62, 4, 6], [70, 3, 5], [79, 4, 6], [87, 3, 4], [94, 3, 6], [103, 4, 5]]);
      const bdello = { type: "patrol", sprite: "bdello", label: "Bdellovibrio", codex: "bdello", speed: 0.3 };
      const phage = { type: "chaser", sprite: "phage", label: "Bacteriophage", codex: "phage", speed: 0.5 };
      const vent = { type: "shooter", sprite: "vent", label: "Fenton Vent", codex: "fenton", shot: "rgba(255,90,60,0.95)", glow: "rgba(255,140,60,0.7)" };
      const ros = { type: "drifter", label: "Superoxide", codex: "superoxide", color: "rgba(255,120,90,0.9)" };
      return {
        seed: 11, spawn: { c: 2 }, orbs: { density: 0.3, seed: 5 },
        npcs: [{
          c: 6, name: "Cyanobacterium", sprite: "cyano",
          lines: [
            "Morning, little rod. I'm a cyanobacterium — I split water for electrons and vent O2 as waste. Sorry about the whole atmosphere thing.",
            "That O2 is your superpower. With oxygen as the final electron acceptor, respiration squeezes roughly 30 ATP from a glucose. Fermentation gets about 2.",
            "It's also poison. Electrons leaking from a respiratory chain turn O2 into superoxide and peroxide — reactive oxygen species that shred lipids and DNA.",
            "Move with arrows or A/D, jump with Space/W, press jump again mid-air to double-jump. Q drops whatever you're carrying.",
            "Head for the mat. There's an archaeon over there that runs on hydrogen — and you happen to make hydrogen.",
          ],
        }],
        enemies: [
          { ...bdello, c: 18, range: 3 },
          { ...phage, c: 28, range: 3 },
          { ...ros, c: 36, row: 3.75, amp: 20, phase: 0 },
          { ...vent, c: 42 },
          { ...bdello, c: 52, range: 3 },
          { ...phage, c: 66, range: 3 },
          { ...ros, c: 68, row: 4.5, amp: 24, phase: 2 },
          { ...vent, c: 76 },
          { ...phage, c: 84, range: 3 },
          { ...ros, c: 92, row: 3.9, amp: 18, phase: 4 },
          { ...vent, c: 98 },
          { ...bdello, c: 104, range: 2 },
        ],
        cargo: {
          name: "Hydrogen (H2)", progressLabel: "H2 delivered", color: "#9ce0ec", glow: "rgba(156,224,236,0.8)",
          items: [{ c: 34 }, { c: 63, r: 6 }, { c: 90 }],
          station: {
            c: 110, label: "Asgard Archaeon", sprite: "asgard", fx: "protrusions",
            lines: [
              "I'm an Asgard archaeon. My lineage carries genes for actin-like filaments and membrane-bending proteins that look startlingly eukaryotic.",
              "Under the hydrogen hypothesis, a host like me consumed H2 made by a bacterial partner. You ferment and give off H2 — bring me some and we can be neighbours.",
              "When an Asgard archaeon was finally cultured in 2020, it grew long, branching protrusions and lived only alongside partner microbes. Protrusions like mine can wrap around a neighbour...",
              "Three loads of H2. Then stay close.",
            ],
          },
          facts: [
            { name: "SYNTROPHY", text: "DELIVERED! In the hydrogen hypothesis (Martin & Müller, 1998), an H2-consuming archaeal host and an H2-producing bacterium came to depend on each other — partnership first, engulfment later." },
            { name: "ENTANGLE", text: "DELIVERED! The more the host relies on your H2, the closer it keeps you. Its protrusions start to wrap around you — the 'entangle' step of the entangle–engulf–endogenize model." },
            { name: "ALMOST", text: "DELIVERED! One more load and the partnership stops being optional." },
          ],
          doneFact: { name: "ENGULFED", text: "The host's protrusions close around you. You're not outside it anymore — the way into its interior just opened. Inside, you'll have to stay useful or be digested." },
        },
        hidden: [{ c: 56, r: 4, color: HIDDEN_COLOR, name: "PLASMID 1/5 — FOUND", text: "A small loop of extra DNA. Bacteria swap plasmids freely — horizontal gene transfer was already rewriting genomes long before any nucleus existed." }],
        triggers: [
          { c: 33, fact: { name: "TWO MEMBRANES", text: "You're gram-negative: an outer membrane, a periplasm, and an inner membrane that carries your respiratory chain. Remember that layout — every mitochondrion still has it." } },
          { c: 58, fact: { name: "WHY OXYGEN WINS", text: "Fermentation nets about 2 ATP per glucose; aerobic respiration nets roughly 30. Any host that could keep an O2-respirer inside would gain an enormous energy budget." } },
        ],
        currents: [{ c0: 39, c1: 78, force: 0.025, dir: 1 }],
        exit: { c: 116, label: "Engulfment →", lockedLabel: "LOCKED — feed H2 to the archaeon", requires: ["cargo"], cinematic: "engulf" },
      };
    },
  };

  // =====================================================================
  // LEVEL 1-2 — INSIDE THE HOST (respiratory chain + ATP synthase, peaceful)
  // =====================================================================
  const level2 = {
    id: "inside", name: "Inside the Host", color: "#c45a6a", hiddenCount: 1,
    desc: "Engulfed but not digested. Assemble the electron transport chain and ATP synthase in the right order.",
    cols: 62, rows: 11,
    bio: { base: 0.15, gain: 0.8 }, // no chain yet → almost no potential; building it charges the membrane
    intro: {
      kicker: "· engulfed ·", title: "INSIDE THE HOST", color: "#e88a98", shadow: "#6a2232",
      paragraphs: [
        "The archaeon's protrusions closed around you. You're inside it now — wrapped in its membrane, but still yourself.",
        "To earn your keep, build your respiratory chain in the order electrons actually flow, then put ATP synthase together to cash in the gradient.",
        "Nothing here attacks you. Take your time with the parts — a wrong part just bounces back with an explanation.",
      ],
      button: "ENTER THE HOST",
    },
    biomes: [
      { name: "INNER MEMBRANE — ELECTRON TRANSPORT", end: 30, backdrop: "cristae", surface: "bilayer", far: false,
        sky: ["#2a0e18", "#5a1e30"], tile: ["#9a3a4a", "#c45a6a", "#6a2232", "#e88a98"], hair: "#f2a8b8", accent: "#a8465a", mesh: "#ffd0da",
        fact: { name: "INSIDE THE HOST", text: "Engulfed but not digested. A host membrane now wraps you, but your own two membranes are intact — and your inner membrane is where respiration happens." } },
      { name: "INNER MEMBRANE — ATP SYNTHASE", end: 51, backdrop: "cristae", surface: "bilayer", far: false,
        sky: ["#2a1a08", "#5a3a10"], tile: ["#a8762a", "#d09a44", "#6e4a18", "#f0c878"], hair: "#f2dca0", accent: "#a8853f", mesh: "#fff0c8",
        fact: { name: "THE PROTON GRADIENT", text: "Every proton your chain pumped out wants back in. That pressure — the proton-motive force — is what pays for almost all of your ATP." } },
      { name: "HOST CYTOPLASM", end: 9999, backdrop: "mesh",
        sky: ["#16203a", "#2c3e6a"], tile: ["#3f5e86", "#5f84ad", "#27405e", "#9fd4e8"], hair: "#bfeeff", accent: "#4f7aa8", mesh: "#e6fbff",
        fact: { name: "HOST CYTOPLASM", text: "The host has no respiratory chain of its own. The ATP you make is your side of the deal: energy in exchange for shelter and carbon." } },
    ],
    markerDefs: {
      c1: { name: "Complex I", color: "#ff8a5c", pumps: true, shape: "L", glow: "rgba(255,138,92,0.8)",
        right: { name: "COMPLEX I — NADH DEHYDROGENASE", text: "MATCH! Complex I takes two electrons from NADH, hands them to ubiquinone, and pumps 4 H+ out. It's also one of the main sites where electrons leak — a key ROS source." },
        wrong: { name: "NOT YET", text: "Complex I is the entry point — NADH's electrons arrive here first. It can only go at the very start of the chain." } },
      q: { name: "Ubiquinone (Q)", color: "#ffd36e", site: "membrane", glow: "rgba(255,211,110,0.8)",
        right: { name: "UBIQUINONE", text: "MATCH! Ubiquinone is a lipid-soluble carrier that drifts inside the membrane, ferrying electrons from Complex I to Complex III as ubiquinol (QH2)." },
        wrong: { name: "WRONG ORDER", text: "Ubiquinone shuttles electrons from Complex I (or II) to Complex III — Complex I has to be in place first." } },
      c3: { name: "Complex III", color: "#c88cff", pumps: true, shape: "dimer", glow: "rgba(200,140,255,0.8)",
        right: { name: "COMPLEX III — CYTOCHROME bc1", text: "MATCH! Complex III passes electrons from QH2 to cytochrome c through the Q cycle, pumping more protons as it goes." },
        wrong: { name: "WRONG ORDER", text: "Complex III takes its electrons from QH2 — ubiquinone has to be loaded before it." } },
      cytc: { name: "Cytochrome c", color: "#ff6e9a", site: "ims", glow: "rgba(255,110,154,0.8)",
        right: { name: "CYTOCHROME c", text: "MATCH! A small soluble protein in the intermembrane space that carries one electron at a time from Complex III to Complex IV. (Leaked into the cytosol, it later became a trigger for apoptosis.)" },
        wrong: { name: "WRONG ORDER", text: "Cytochrome c carries electrons from Complex III to Complex IV — Complex III must come first." } },
      c4: { name: "Complex IV", color: "#7ce0ff", pumps: true, glow: "rgba(124,224,255,0.8)",
        right: { name: "COMPLEX IV — CYTOCHROME c OXIDASE", text: "MATCH! Complex IV hands four electrons to O2 and reduces it to two molecules of water — the reason you need oxygen at all." },
        wrong: { name: "WRONG ORDER", text: "Complex IV is the end of the line: it only works once cytochrome c is delivering electrons to it." } },
      c2: { name: "Complex II", color: "#9a9aa8", glow: "rgba(154,154,168,0.7)",
        right: { name: "COMPLEX II", text: "Complex II feeds Q from succinate." },
        wrong: { name: "SIDE ENTRANCE", text: "Not this chain. Complex II (succinate dehydrogenase) feeds electrons from succinate into Q — a side entrance that never touches NADH and pumps no protons." } },
      pmf: { name: "Proton-motive force", color: "#ffb84d", glow: "rgba(255,184,77,0.8)",
        right: { name: "PROTON-MOTIVE FORCE", text: "MATCH! High H+ outside the inner membrane, low inside: stored energy, part concentration gradient and part voltage." },
        wrong: { name: "NO GRADIENT, NO TURBINE", text: "Nothing spins without a gradient. The proton-motive force has to exist before the synthase can use it." } },
      fo: { name: "Fo rotor (c-ring)", color: "#9fe06a", glow: "rgba(159,224,106,0.8)",
        right: { name: "Fo — THE ROTOR", text: "MATCH! Fo sits in the membrane. Protons bind its c-ring one subunit at a time and drive it around — a genuine rotary motor." },
        wrong: { name: "WRONG ORDER", text: "The Fo rotor only turns when protons flow down the gradient — set up the proton-motive force first." } },
      f1: { name: "F1 head (β subunits)", color: "#f2c14e", glow: "rgba(242,193,78,0.8)",
        right: { name: "F1 — THE CATALYTIC HEAD", text: "MATCH! F1 sticks into the matrix. The turning stalk forces its three β subunits through open, loose and tight states, snapping ADP and Pi into ATP — Boyer's binding-change mechanism." },
        wrong: { name: "WRONG ORDER", text: "F1 makes ATP only when the Fo rotor turns the central stalk — Fo comes first." } },
      naka: { name: "Na+/K+-ATPase", color: "#8a8a8a", glow: "rgba(150,150,150,0.7)",
        right: { name: "Na+/K+-ATPase", text: "A P-type pump." },
        wrong: { name: "WRONG PUMP", text: "The Na+/K+-ATPase spends ATP to move ions. ATP synthase runs the other way: it spends an ion gradient to make ATP." } },
    },
    build(api) {
      api.rect(0, 9, 61, 10);
      api.platforms([[3, 3, 6], [13, 3, 6], [22, 3, 6], [34, 3, 6], [43, 3, 6], [55, 3, 6]]);
      return {
        seed: 21, spawn: { c: 1 }, orbs: { density: 0.3, seed: 9 },
        chambers: [
          {
            name: "Respiratory chain", order: ["c1", "q", "c3", "cytc", "c4"], machine: "chain", drives: "potential",
            presenter: { c: 7, sprite: "nadh", label: "NADH" }, receiver: { c: 12, sprite: "o2", label: "O2" },
            dock: { c: 9 }, gate: { c: 30 },
            markers: [{ key: "c1", c: 4 }, { key: "c2", c: 4, r: 6 }, { key: "q", c: 14, r: 6 }, { key: "c3", c: 18 }, { key: "cytc", c: 23, r: 6 }, { key: "c4", c: 27 }],
            completeFact: { name: "CHAIN ASSEMBLED", text: "NADH → Complex I → Q → Complex III → cytochrome c → Complex IV → O2 → H2O. Complexes I, III and IV pump protons out as electrons pass, charging your inner membrane like a battery." },
          },
          {
            name: "ATP synthase", order: ["pmf", "fo", "f1"], machine: "synthase", drives: "atp",
            presenter: { c: 37, sprite: "proton", label: "H+ gradient" }, receiver: { c: 42, sprite: "adp", label: "ADP + Pi" },
            dock: { c: 39 }, gate: { c: 51 },
            markers: [{ key: "pmf", c: 32 }, { key: "fo", c: 35, r: 6 }, { key: "naka", c: 44, r: 6 }, { key: "f1", c: 47 }],
            completeFact: { name: "CHEMIOSMOSIS", text: "Protons flow back through Fo and spin it like a turbine; the stalk twists F1, and ATP comes out. Peter Mitchell proposed this coupling in 1961 — chemiosmosis — and won the 1978 Nobel Prize for it." },
          },
        ],
        npcs: [{
          c: 54, name: "Asgard Host", sprite: "asgard",
          lines: [
            "You're inside me now. I didn't digest you — yet.",
            "Out here I run glycolysis and not much else. Your chain makes far more ATP from the same food than I ever could.",
            "Later, my lineage will invent the ADP/ATP carrier: a protein in your inner membrane that swaps my ADP for your ATP. That's how the energy finally reaches me.",
            "Go on through. There's one more step to stop being a guest and start being part of me.",
          ],
        }],
        triggers: [{ c: 3, fact: { name: "WHICH SIDE IS WHICH", text: "You're standing on your inner membrane. Above it is your matrix; below it, the intermembrane space. Watch the protons: the chain pumps them down, and ATP synthase lets them back up." } }],
        hidden: [{ c: 56, r: 6, color: HIDDEN_COLOR, name: "PLASMID 2/5 — FOUND", text: "Another stray loop of DNA. Inside a host, an endosymbiont's genome tends to shrink — genes it no longer needs decay or are lost." }],
        exit: { c: 59, label: "Toward the nucleus →", lockedLabel: "LOCKED — finish both assemblies", requires: ["chambers"] },
      };
    },
  };

  // =====================================================================
  // LEVEL 1-3 — INTEGRATION (vertical; gene transfer; final quiz → win)
  // =====================================================================
  const level3 = {
    id: "integration", name: "Integration", color: "#4f7aa8", hiddenCount: 1,
    desc: "Climb from your matrix to the host's nuclear pore, hand over your genes, and earn your place as an organelle.",
    cols: 44, rows: 18, zoneAxis: "row",
    bio: { base: 0.85 }, // an established organelle: chain and synthase both running
    ladderStyle: "channel",
    intro: {
      kicker: "· becoming one ·", title: "INTEGRATION", color: "#bfeeff", shadow: "#2c4a6e",
      paragraphs: [
        "Your ATP keeps the host alive. Now the relationship becomes permanent.",
        "Carry your genes up from the matrix, through both of your membranes, to the host's nuclear pore. Hold ↑/↓ on a channel column to climb.",
        "Then face the host one last time.",
      ],
      button: "BEGIN INTEGRATION",
    },
    biomes: [
      { name: "HOST NUCLEUS", end: 4, backdrop: "chromatin", surface: "bilayer",
        sky: ["#1d1a3c", "#3a3373"], tile: ["#564a92", "#7568bd", "#3a3170", "#a298e0"], hair: "#c6bdf2", accent: "#6a5cb0", mesh: "#e3dbff",
        fact: { name: "THE NUCLEUS", text: "The host's genome, wrapped in an envelope full of pores. Over hundreds of millions of years, most of your ancestors' genes ended up in here — endosymbiotic gene transfer." } },
      { name: "HOST CYTOSOL", end: 9, backdrop: "mesh", surface: "bilayer",
        sky: ["#16203a", "#2c3e6a"], tile: ["#3f5e86", "#5f84ad", "#27405e", "#9fd4e8"], hair: "#bfeeff", accent: "#4f7aa8", mesh: "#e6fbff",
        fact: { name: "HOST CYTOSOL", text: "You're past your outer membrane. Today, traffic runs the other way: proteins made on host ribosomes carry an N-terminal presequence and are threaded inward through TOM (outer membrane) and TIM (inner membrane)." } },
      { name: "INTERMEMBRANE SPACE", end: 13, backdrop: "waves", surface: "bilayer",
        sky: ["#2a1a08", "#5a3a10"], tile: ["#a8762a", "#d09a44", "#6e4a18", "#f0c878"], hair: "#f2dca0", accent: "#a8853f", mesh: "#fff0c8",
        fact: { name: "INTERMEMBRANE SPACE", text: "Between your two membranes. This is where pumped protons pile up, waiting to flow back through ATP synthase. The channel you just climbed is the kind of passage TIM23 will become." } },
      { name: "THE MATRIX", end: 9999, backdrop: "cristae", surface: "bilayer", far: false,
        sky: ["#2a0e18", "#5a1e30"], tile: ["#9a3a4a", "#c45a6a", "#6a2232", "#e88a98"], hair: "#f2a8b8", accent: "#a8465a", mesh: "#ffd0da",
        fact: { name: "THE MATRIX", text: "Your innermost compartment: your ribosomes, your circular DNA, the Krebs cycle. You're starting to look less like a guest and more like an organ — an organelle." } },
    ],
    build(api) {
      api.rect(0, 17, 43, 17); // matrix floor
      api.rect(0, 13, 43, 13); // inner membrane
      api.rect(0, 9, 43, 9);   // outer membrane
      api.rect(0, 4, 43, 4);   // nuclear envelope
      api.ladder(6, 10, 16);   // through the inner membrane (TIM-like channel)
      api.ladder(40, 5, 12);   // through the outer membrane (TOM-like channel)
      api.ladder(24, 0, 8);    // up through a nuclear pore, optional
      return {
        seed: 31, spawn: { c: 2, r: 17 }, orbs: { density: 0.3, seed: 13 },
        npcs: [{
          c: 11, r: 17, name: "mtDNA", sprite: "dna",
          lines: [
            "I'm your genome — a small circular chromosome, the same shape your free-living ancestors carried.",
            "Some of my genes are drifting around loose. Carry them up to the host's nuclear pore, one at a time. Hold ↑/↓ on a channel column to climb.",
            "Every gene you hand over makes you more dependent on the host — and the host more dependent on you.",
          ],
        }],
        cargo: {
          name: "Symbiont gene", progressLabel: "Genes transferred", color: "#9fe06a", glow: "rgba(159,224,106,0.8)",
          items: [{ c: 20, r: 17 }, { c: 30, r: 13 }, { c: 8, r: 9 }],
          station: { c: 18, r: 9, label: "Nuclear Pore", sprite: "pore" },
          facts: [
            { name: "GENE TRANSFER", text: "TRANSFERRED! A gene from your genome now sits in the host nucleus. Its protein will be made in the host cytosol and shipped back to you — which is why it needs an import tag." },
            { name: "PROTEIN IMPORT", text: "TRANSFERRED! Nuclear-encoded mitochondrial proteins carry an N-terminal presequence. TOM lets them through the outer membrane, TIM23 through the inner, and a matrix protease snips the tag off." },
            { name: "WHAT STAYS BEHIND", text: "TRANSFERRED! Human mtDNA keeps only 37 genes: 13 respiratory-chain proteins, 22 tRNAs and 2 rRNAs. One idea (CoRR) is that some genes stay put so each organelle can regulate its own core redox machinery locally." },
          ],
          doneFact: { name: "GENOMES ENTANGLED", text: "Your genome and the host's are now inseparable — neither can live without the other. Go and talk to the host: it's time to make this permanent." },
        },
        quiz: {
          c: 30, r: 9, sprite: "asgard", label: "The Host", lockedLabel: "The Host — transfer your genes first",
          lockedFact: { name: "NOT YET", text: "The host wants your genes before it talks terms. Deliver all three to the nuclear pore first." },
          requires: ["cargo"], reward: 5,
          kicker: "· a new kind of cell ·", header: "THE HOST", finishLabel: "BECOME THE MITOCHONDRION ▶",
          doneFact: { name: "ORGANELLE", text: "You're a mitochondrion now. The way on leads into a working organelle — time to see what you actually do all day." },
          glow: "rgba(191,238,255,0.5)",
          theme: { bg0: "#16203a", bg1: "#2c3e6a", fiber: "#9fd4e8", fleck: "#e6fbff", title: "#bfeeff", border: "#9fd4e8", shadow: "#16263c" },
          steps: [
            { text: "So. You fed me hydrogen, then ATP, then handed over most of your own genes. I couldn't let you go now if I wanted to." },
            { text: "Biologists still argue about the order — did I already have a nucleus and internal membranes, or did gaining you make them affordable? Many argue it was your energy that let cells like me grow big and complex." },
            { text: "Either way, every eukaryote alive today — amoebae, fungi, plants, you, me — descends from a cell that took in an alphaproteobacterium. Some lineages later lost the organelle, but they still carry traces of it." },
            { text: "Before I seal the deal, let's see if you know your own origin story. Right answers earn ATP." },
            {
              question: "Which feature of mitochondria points to a bacterial ancestor?",
              options: [
                { label: "Their own circular DNA and bacteria-like ribosomes", correct: true, feedback: "Right. Mitochondria keep a small circular genome and ribosomes that resemble bacterial ones far more than the cytosol's 80S ribosomes." },
                { label: "Linear chromosomes wrapped in histones", correct: false, feedback: "That's the nucleus's style. Mitochondrial DNA is circular and isn't packaged on histones." },
                { label: "A single membrane studded with nuclear-type pores", correct: false, feedback: "Mitochondria have two membranes and no pores like that — those belong to the nuclear envelope." },
                { label: "They're assembled from scratch by the ER", correct: false, feedback: "Mitochondria can't be built de novo. New ones only come from growth and division of existing ones." },
              ],
            },
            {
              question: "Which phospholipid, typical of bacterial membranes, is concentrated in the inner mitochondrial membrane?",
              options: [
                { label: "Cholesterol", correct: false, feedback: "The inner mitochondrial membrane is notably poor in cholesterol — that's a plasma-membrane feature." },
                { label: "Cardiolipin", correct: true, feedback: "Correct. Cardiolipin, a 'double' phospholipid also made by bacteria, is packed into the inner membrane and helps hold the respiratory complexes together." },
                { label: "Sphingomyelin", correct: false, feedback: "Sphingomyelin is enriched in the outer leaflet of the plasma membrane, not the inner mitochondrial membrane." },
                { label: "Phosphatidylinositol", correct: false, feedback: "PI is a common signaling lipid, but it isn't the bacterial-style hallmark of the inner membrane." },
              ],
            },
            {
              question: "Which living bacteria are mitochondria most closely related to?",
              options: [
                { label: "Cyanobacteria", correct: false, feedback: "Cyanobacteria gave rise to chloroplasts — a later, separate endosymbiosis." },
                { label: "Alphaproteobacteria", correct: true, feedback: "Correct. Mitochondrial genes and proteins place their origin within, or right beside, the Alphaproteobacteria." },
                { label: "Asgard archaea", correct: false, feedback: "Asgard archaea are the closest known relatives of the host, not of the mitochondrion." },
                { label: "Spirochetes", correct: false, feedback: "Spirochetes aren't part of this story — the evidence points to Alphaproteobacteria." },
              ],
            },
            {
              question: "In the respiratory chain, what is the final electron acceptor?",
              options: [
                { label: "NAD+", correct: false, feedback: "NAD+ is reduced to NADH upstream — NADH is the donor that feeds the chain." },
                { label: "Ubiquinone", correct: false, feedback: "Ubiquinone is a mid-chain carrier between Complexes I/II and III." },
                { label: "O2", correct: true, feedback: "Correct. Complex IV reduces O2 to water, which is why aerobic respiration needs oxygen." },
                { label: "ATP", correct: false, feedback: "ATP is what ATP synthase makes — it isn't an electron acceptor." },
              ],
            },
            {
              question: "Why can antibiotics like chloramphenicol or linezolid cause mitochondrial side effects?",
              options: [
                { label: "They dissolve the outer membrane", correct: false, feedback: "They don't attack membranes — their target is protein synthesis." },
                { label: "Mitochondrial ribosomes resemble bacterial ones, so these drugs can block them too", correct: true, feedback: "Right. Drugs aimed at bacterial ribosomes can also hit mitochondrial ribosomes — a clinical echo of endosymbiosis." },
                { label: "They block glycolysis in the cytosol", correct: false, feedback: "Glycolysis isn't their target — they act on ribosomes." },
                { label: "They cut mitochondrial DNA", correct: false, feedback: "They don't cut DNA; the problem is at the ribosome." },
              ],
            },
            { text: "Good. Then stop being my guest. From here on you divide when I need you to, take orders from my nucleus, and keep me running. Welcome, mitochondrion." },
          ],
        },
        hidden: [{ c: 38, r: 4, color: HIDDEN_COLOR, name: "PLASMID 3/5 — FOUND", text: "A stray loop of DNA, safe in the nucleus. In modern cells, plasmid-like elements are rare in mitochondria — most of their once-free genome now lives here." }],
        exit: { c: 42, r: 9, label: "Into the organelle →", lockedLabel: "LOCKED — talk to the host first", requires: ["quiz"] },
        triggers: [{ c: 30, r: 4, fact: { name: "STILL HAPPENING", text: "Gene transfer never fully stopped: fragments of mitochondrial DNA (NUMTs) are still being inserted into the human nuclear genome today." } }],
      };
    },
  };

  // =====================================================================
  // LEVEL 1-4 — FUEL LINES (stage 1–3 of food breakdown, OMM / IMS / IMM
  // functions, coupled transport, the electron carriers; Krebs quiz)
  // =====================================================================
  const MATRIX_THEME = { bg0: "#2a0e18", bg1: "#5a1e30", fiber: "#e88a98", fleck: "#ffd0da", title: "#ffd34d", border: "#e88a98", shadow: "#3a1018" };
  const level4 = {
    id: "fuel", name: "Fuel Lines", color: "#d09a44", hiddenCount: 1,
    desc: "Bring sugar and fat into the matrix, meet the enzymes of every compartment, and feed NADH and FADH2 to the chain.",
    cols: 82, rows: 11,
    bio: { base: 0.6, gain: 0.35 }, // the organelle runs; finishing both fuel roads tops up the gradient
    intro: {
      kicker: "· the working organelle ·", title: "FUEL LINES", color: "#ffd34d", shadow: "#6e4f12",
      paragraphs: [
        "Food reaches you in three stages: big molecules are broken into subunits, those become pyruvate or fatty acids, and you burn what's left completely.",
        "Build the road that brings pyruvate from glycolysis into your matrix, then the one that brings fat. On the way, meet the enzymes of each compartment.",
        "Then carry NADH and FADH2 to the respiratory chain. Superoxide still leaks from it — keep moving.",
      ],
      button: "OPEN THE FUEL LINES",
    },
    biomes: [
      { name: "HOST CYTOSOL — GLYCOLYSIS", end: 19, backdrop: "mesh",
        sky: ["#16203a", "#2c3e6a"], tile: ["#3f5e86", "#5f84ad", "#27405e", "#9fd4e8"], hair: "#bfeeff", accent: "#4f7aa8", mesh: "#e6fbff",
        fact: { name: "THREE STAGES", text: "Stage 1: proteins → amino acids, polysaccharides → simple sugars, fats → fatty acids + glycerol. Stage 2: glycolysis turns glucose into pyruvate here in the cytosol, with only a little ATP and NADH. Stage 3 happens inside you." } },
      { name: "OUTER MEMBRANE", end: 38, backdrop: "waves", surface: "bilayer",
        sky: ["#2a1020", "#4a1e34"], tile: ["#9a3a4a", "#c45a6a", "#6a2232", "#e88a98"], hair: "#f2a8b8", accent: "#a8465a", mesh: "#ffd0da",
        fact: { name: "OUTER MEMBRANE", text: "Smooth and taut, with two jobs: transport (porins) and enzymes — monoamine oxidase, its marker enzyme, and acyl-CoA synthesis for β-oxidation." } },
      { name: "INTERMEMBRANE SPACE", end: 50, backdrop: "waves", surface: "bilayer",
        sky: ["#2a1a08", "#5a3a10"], tile: ["#a8762a", "#d09a44", "#6e4a18", "#f0c878"], hair: "#f2dca0", accent: "#a8853f", mesh: "#fff0c8",
        fact: { name: "LIKE THE CYTOSOL", text: "Porins let anything under 5000 Da through, so for small molecules this space is equivalent to the cytosol. Cytochrome c and adenylate kinase live here." } },
      { name: "INNER MEMBRANE", end: 64, backdrop: "cristae", surface: "bilayer", far: false,
        sky: ["#2a0e18", "#5a1e30"], tile: ["#9a3a4a", "#c45a6a", "#6a2232", "#e88a98"], hair: "#f2a8b8", accent: "#a8465a", mesh: "#ffd0da",
        fact: { name: "INNER MEMBRANE", text: "Packed with protein: channels, co-transporters, uniporters, pumps, ATP synthase and the respiratory complexes. It folds into cristae because its main job — making ATP — needs surface." } },
      { name: "THE MATRIX", end: 9999, backdrop: "cristae", surface: "bilayer", far: false,
        sky: ["#2a0e18", "#5a1e30"], tile: ["#9a3a4a", "#c45a6a", "#6a2232", "#e88a98"], hair: "#f2a8b8", accent: "#a8465a", mesh: "#ffd0da",
        fact: { name: "THE MATRIX", text: "Enzyme-rich: the Krebs cycle and β-oxidation of fatty acids run here, and so do transcription and translation of your own genome." } },
    ],
    codex: {
      superoxide: [
        { name: "SUPEROXIDE (O2•−)", text: "Electrons that slip off the chain before Complex IV land on O2 one at a time. That leak is one reason mtDNA lives under permanent oxidative stress." },
      ],
    },
    markerDefs: {
      // pyruvate's road
      glyc: { name: "Glycolysis", color: "#7ce0ff", glow: "rgba(124,224,255,0.8)", lane: "cytosol", glyph: "enzyme", tint: "#7ce0ff",
        right: { name: "GLYCOLYSIS", text: "MATCH! In the cytosol glucose is split into pyruvate — stage 2 of food breakdown, yielding only a little ATP and NADH." },
        wrong: { name: "NO PYRUVATE YET", text: "Pyruvate has to exist first: glycolysis in the cytosol turns glucose into pyruvate." } },
      porin: { name: "Porin", color: "#f2a0b0", glow: "rgba(242,160,176,0.8)", lane: "omm", glyph: "pore",
        right: { name: "PORIN", text: "MATCH! Porins are large hydrophilic pores in the outer membrane: molecules under 5000 Da — pyruvate, phosphate, H+ — pass freely, down their concentration gradient." },
        wrong: { name: "WRONG ORDER", text: "A porin only helps once there is pyruvate to let through — glycolysis comes first." } },
      pyrsym: { name: "Pyruvate–H+ symporter", color: "#9fe06a", glow: "rgba(159,224,106,0.8)", lane: "imm", glyph: "carrier", withProton: true,
        right: { name: "pH-DRIVEN SYMPORT", text: "MATCH! The inner membrane is no sieve. Pyruvate crosses together with a proton, driven by the pH gradient the respiratory chain built." },
        wrong: { name: "WRONG ORDER", text: "The symporter only sees pyruvate that has already crossed the outer membrane through a porin." } },
      acoa: { name: "Acetyl-CoA", color: "#ff9a7a", glow: "rgba(255,154,122,0.8)", lane: "matrix", glyph: "enzyme", tint: "#ff9a7a",
        right: { name: "ACETYL-CoA", text: "MATCH! In the matrix pyruvate becomes acetyl-CoA, releasing CO2 and NADH. Acetyl-CoA is the raw material of the Krebs cycle." },
        wrong: { name: "WRONG ORDER", text: "Acetyl-CoA is made in the matrix — pyruvate has to cross both membranes first." } },
      fa_d: { name: "Fatty acid", color: "#ffd36e", glow: "rgba(255,211,110,0.7)",
        right: { name: "FATTY ACID", text: "Fat takes another road." },
        wrong: { name: "OTHER ROAD", text: "Fatty acids skip glycolysis: β-oxidation in the matrix cuts them straight into acetyl-CoA. This road is for sugar." } },
      cytc_d: { name: "Cytochrome c", color: "#ff6e9a", glow: "rgba(255,110,154,0.7)",
        right: { name: "CYTOCHROME c", text: "Stays in the intermembrane space." },
        wrong: { name: "TOO BIG", text: "Cytochrome c lives in the intermembrane space and is too large to pass through porins. It carries electrons, not pyruvate." } },
      // fat's road
      acyl: { name: "Acyl-CoA synthesis", color: "#ffd36e", glow: "rgba(255,211,110,0.8)", lane: "omm", glyph: "enzyme", tint: "#ffb84d",
        right: { name: "ACYL-CoA", text: "MATCH! On the outer membrane fatty acids are turned into acyl-CoA — the precursor of β-oxidation." },
        wrong: { name: "NOT ACTIVATED", text: "First the fatty acid is activated on the outer membrane: acyl-CoA synthesis." } },
      acylT: { name: "Acyl-CoA transporter", color: "#9fd4e8", glow: "rgba(159,212,232,0.8)", lane: "imm", glyph: "carrier",
        right: { name: "TRANSMEMBRANE TRANSPORTER", text: "MATCH! Acyl-CoA precursors are moved on by a transmembrane transport protein — they don't slip through the membranes by themselves." },
        wrong: { name: "NOTHING TO CARRY", text: "The transporter needs cargo: make acyl-CoA on the outer membrane first." } },
      beta: { name: "β-oxidation", color: "#ffb84d", glow: "rgba(255,184,77,0.8)", lane: "matrix", glyph: "spiral", tint: "#ff9a7a",
        right: { name: "β-OXIDATION", text: "MATCH! Matrix enzymes cut the fatty acid into acetyl-CoA — fuel for the Krebs cycle." },
        wrong: { name: "WRONG ORDER", text: "β-oxidation runs in the matrix — the precursor has to be delivered there first." } },
      mao_d: { name: "Monoamine oxidase", color: "#a8ff9a", glow: "rgba(168,255,154,0.7)",
        right: { name: "MONOAMINE OXIDASE", text: "An outer-membrane enzyme." },
        wrong: { name: "WRONG ENZYME", text: "MAO also sits on the outer membrane, but it inactivates amines — dopamine, serotonin, noradrenaline. It doesn't touch fatty acids." } },
      glyc_d: { name: "Glycolysis", color: "#7ce0ff", glow: "rgba(124,224,255,0.7)",
        right: { name: "GLYCOLYSIS", text: "Sugar's road." },
        wrong: { name: "WRONG ROAD", text: "Glycolysis breaks sugar, not fat. Fatty acids reach acetyl-CoA through β-oxidation." } },
    },
    build(api) {
      api.rect(0, 9, 81, 10);
      api.platforms([[5, 4, 6], [10, 2, 5], [12, 3, 6], [26, 6, 6], [32, 3, 5], [43, 3, 6], [47, 3, 6], [58, 3, 6]]);
      const ros = { type: "drifter", label: "Superoxide", codex: "superoxide", color: "rgba(255,120,90,0.9)" };
      return {
        seed: 41, spawn: { c: 0 }, orbs: { density: 0.25, seed: 17 },
        chambers: [
          {
            name: "Pyruvate's road", order: ["glyc", "porin", "pyrsym", "acoa"], machine: "route", drives: "potential",
            presenter: { c: 3, sprite: "glucose", label: "Glucose" }, receiver: { c: 16, sprite: "krebs", label: "Krebs cycle" },
            dock: { c: 9 }, gate: { c: 19 },
            markers: [{ key: "glyc", c: 1 }, { key: "fa_d", c: 6, r: 6 }, { key: "porin", c: 8, r: 6 }, { key: "cytc_d", c: 11, r: 5 }, { key: "pyrsym", c: 13, r: 6 }, { key: "acoa", c: 18 }],
            completeFact: { name: "SUGAR, DELIVERED", text: "Glucose → pyruvate (cytosol) → porin (outer membrane) → H+ symport (inner membrane) → acetyl-CoA (matrix) → Krebs cycle. Two membranes, two very different gatekeepers." },
          },
          {
            name: "Fat's road", order: ["acyl", "acylT", "beta"], machine: "route", drives: "potential",
            presenter: { c: 24, sprite: "fatty", label: "Fatty acid" }, receiver: { c: 35, sprite: "acoa", label: "Acetyl-CoA" },
            dock: { c: 29 }, gate: { c: 38 },
            markers: [{ key: "acyl", c: 22 }, { key: "mao_d", c: 27, r: 6 }, { key: "acylT", c: 30, r: 6 }, { key: "glyc_d", c: 33, r: 5 }, { key: "beta", c: 37 }],
            completeFact: { name: "FAT, DELIVERED", text: "Fats → fatty acids + glycerol (stage 1) → acyl-CoA on the outer membrane → transmembrane transport → β-oxidation in the matrix → acetyl-CoA. Both roads end at the same fuel." },
          },
        ],
        npcs: [
          { c: 20, name: "Monoamine Oxidase", sprite: "mao", lines: [
            "Monoamine oxidase — the outer membrane's marker enzyme. Antibodies against me light up only this membrane in immunofluorescence.",
            "I inactivate amines, including neurotransmitters: dopamine, serotonin, noradrenaline.",
            "That's why MAO inhibitors are used in Parkinson's disease — block me and a deficient neurotransmitter like dopamine lasts longer.",
          ] },
          { c: 41, name: "Cytochrome c", sprite: "cytcp", lines: [
            "Cytochrome c. I carry electrons from Complex III to Complex IV, one at a time, here in the intermembrane space.",
            "I'm too big to leave through the porins. If the outer membrane is damaged and I spill into the cytosol, a cascade begins that ends in apoptosis — programmed cell death.",
          ] },
          { c: 47, name: "Adenylate Kinase", sprite: "adk", lines: [
            "Adenylate kinase. My reaction: ATP + AMP = 2 ADP.",
            "I spend one finished ATP to make two ADP — two substrates for ATP synthase. Spend one, set up two.",
          ] },
          { c: 55, name: "ADP/ATP Antiporter", sprite: "ant", lines: [
            "I swap ADP3− in for ATP4− out. The voltage across this membrane — positive outside, negative in the matrix — drives me.",
            "My neighbours use the other half of the gradient: pyruvate and phosphate ride in with H+, pushed by the pH difference.",
          ] },
        ],
        cargo: {
          name: "NADH / FADH2", progressLabel: "Carriers delivered", color: "#f2a83a", glow: "rgba(242,168,58,0.8)",
          items: [{ c: 44, r: 6 }, { c: 59, r: 6 }, { c: 67 }],
          station: {
            c: 71, label: "Complexes I & II", sprite: "complex",
            lines: [
              "Complexes I and II — the two front doors of the respiratory chain.",
              "Bring us reduced carriers from the Krebs cycle: NADH goes to Complex I, FADH2 to Complex II.",
            ],
          },
          facts: [
            { name: "NADH → COMPLEX I", text: "DELIVERED! Complex I (NADH dehydrogenase) oxidises NADH to NAD+, takes its high-energy electrons and uses part of their energy to pump protons into the intermembrane space." },
            { name: "FADH2 → COMPLEX II", text: "DELIVERED! Complex II feeds electrons from FADH2 into ubiquinone (coenzyme Q) — but pumps no protons. Only Complexes I, III and IV are pumps." },
            { name: "DOWNHILL TO OXYGEN", text: "DELIVERED! Each hand-off goes to a partner with higher electron affinity, releasing energy; unused energy is lost as heat. At the end O2 takes the depleted electrons and protons: water, plus a little heat." },
          ],
          doneFact: { name: "ELECTROCHEMICAL GRADIENT", text: "More H+ outside than in the matrix, positive outside and negative inside: a chemical plus an electrical gradient. Mitchell's chemiosmotic coupling (Nobel Prize in Chemistry, 1978): ATP synthase spends it to make ATP." },
        },
        quiz: {
          c: 76, sprite: "krebs", label: "Citric Acid Cycle", lockedLabel: "Citric Acid Cycle — finish the roads and the carriers",
          lockedFact: { name: "NOT YET", text: "The Krebs cycle needs fuel from both roads and electrons delivered to the chain before it talks." },
          requires: ["chambers", "cargo"], reward: 4,
          kicker: "· the matrix ·", header: "THE KREBS CYCLE", finishLabel: "BACK TO WORK ▶",
          glow: "rgba(255,211,77,0.5)", theme: MATRIX_THEME,
          steps: [
            { text: "I'm the citric acid cycle. Acetyl-CoA goes in; CO2, NADH and FADH2 come out — plus precursors for cholesterol, some amino acids, and purine and pyrimidine bases." },
            { text: "You fed me from both roads and kept the carriers moving. Let's see what stuck. Right answers earn ATP." },
          ],
          bank: { cats: ["metabolism", "membranes", "oxphos", "transport"], count: 5 },
          outro: [{ text: "Good. Keep the electrons flowing. Next: how a whole network of us is supplied, repaired and inherited." }],
          doneFact: { name: "STAGE 3", text: "Complete oxidation of the acetyl group to CO2 and H2O, with most of the ATP made on the inner membrane. Net result: food + O2 → ATP + NADH + CO2 + H2O." },
        },
        enemies: [
          { ...ros, c: 57, row: 4, amp: 18, phase: 0 },
          { ...ros, c: 62, row: 5, amp: 16, phase: 2 },
          { ...ros, c: 69, row: 4, amp: 20, phase: 4 },
        ],
        triggers: [
          { c: 49, fact: { name: "PROTONS IN THE CYTOSOL", text: "H+ also slips out through porins into the cytosol. The cell clears the excess with a Na+/H+ antiporter in the plasma membrane — secondary active transport powered by passive Na+ entry." } },
          { c: 52, fact: { name: "CARDIOLIPIN", text: "A phospholipid with four fatty-acid chains instead of two. It makes the inner membrane more hydrophobic — an efficient barrier, above all for ions, which can cross only through transporters." } },
          { c: 66, fact: { name: "THREE ENERGY STORES", text: "The cell keeps energy as ATP's phosphate bonds, as gradients across membranes (which power secondary active transport), and as high-energy electrons on NADH and FADH2." } },
        ],
        hidden: [{ c: 48, r: 4, color: HIDDEN_COLOR, name: "PLASMID 4/5 — FOUND", text: "Not every gene moved to the nucleus. mtDNA still encodes 13 oxidative-phosphorylation subunits, 2 rRNAs and 22 tRNAs." }],
        exit: { c: 80, label: "To the network →", lockedLabel: "LOCKED — talk to the Krebs cycle", requires: ["quiz"] },
      };
    },
  };

  // =====================================================================
  // LEVEL 1-5 — THE LIVING NETWORK (lipids via MAMs, protein import,
  // fusion rescue, inheritance, histochemistry; final quiz → win)
  // =====================================================================
  const level5 = {
    id: "network", name: "The Living Network", color: "#7ab0d8", hiddenCount: 1,
    desc: "Get lipids from the ER, import a nuclear-encoded protein, rescue a mutant mitochondrion by fusion, and face the histochemist.",
    cols: 92, rows: 11,
    bio: { base: 0.8 },
    intro: {
      kicker: "· the living network ·", title: "THE LIVING NETWORK", color: "#9fd4e8", shadow: "#16304a",
      paragraphs: [
        "A cell doesn't hold one mitochondrion — it holds a moving network that fuses, divides and rides the cytoskeleton.",
        "Most of your parts now come from outside: lipids from the ER, proteins from nuclear genes. Build both supply lines, then use fusion to rescue a mitochondrion whose mtDNA is failing.",
        "At the end of the road, a histochemist wants to know how anyone could see you at all.",
      ],
      button: "JOIN THE NETWORK",
    },
    biomes: [
      { name: "ER CONTACT — MAMs", end: 21, backdrop: "mesh",
        sky: ["#101c30", "#1e3450"], tile: ["#3a5a80", "#5a80a8", "#243a56", "#9cc8e8"], hair: "#c4e0f4", accent: "#4e84b0", mesh: "#e4f2ff",
        fact: { name: "NO VESICLES", text: "Mitochondria aren't part of the secretory pathway, so ER membrane never reaches them in vesicles. Lipids come over at contact sites instead." } },
      { name: "CYTOSOL — PROTEIN IMPORT", end: 45, backdrop: "mesh",
        sky: ["#16203a", "#2c3e6a"], tile: ["#3f5e86", "#5f84ad", "#27405e", "#9fd4e8"], hair: "#bfeeff", accent: "#4f7aa8", mesh: "#e6fbff",
        fact: { name: "MADE ELSEWHERE", text: "Only 13 of your proteins come from mtDNA. The rest — from over 20 000 nuclear genes — are translated on cytosolic ribosomes and imported." } },
      { name: "MITOCHONDRIAL NETWORK", end: 67, backdrop: "cristae", surface: "bilayer", far: false,
        sky: ["#2a0e18", "#5a1e30"], tile: ["#9a3a4a", "#c45a6a", "#6a2232", "#e88a98"], hair: "#f2a8b8", accent: "#a8465a", mesh: "#ffd0da",
        fact: { name: "A DYNAMIC NETWORK", text: "Tubular, filamentous, sometimes branched: mitochondria form a network through the cytosol, move along the cytoskeleton, fuse and divide." } },
      { name: "THE OOCYTE", end: 75, backdrop: "waves",
        sky: ["#2a1420", "#4a2434"], tile: ["#a8606e", "#d08896", "#6e3a46", "#f2c0c8"], hair: "#ffdce2", accent: "#a85a6a", mesh: "#fff0f2",
        fact: { name: "THE MATERNAL LINE", text: "Every mitochondrion you carry came from your mother's oocyte." } },
      { name: "HISTOCHEMISTRY BENCH", end: 9999, backdrop: "particles",
        sky: ["#1a1430", "#2e2650"], tile: ["#4e4488", "#6e64b0", "#322c5c", "#aaa0e0"], hair: "#d4ccf4", accent: "#5e54a0", mesh: "#ece8ff",
        fact: { name: "HOW TO SEE A MITOCHONDRION", text: "500–1500 nm across — above the 200 nm limit of the light microscope — yet invisible in routine stains: nothing contrasts it with the cytosol. Specific methods are needed." } },
    ],
    codex: {
      superoxide: [
        { name: "OXIDATIVE STRESS", text: "mtDNA sits right beside the respiratory chain. Constant exposure to leaked radicals is one reason its mutation rate is higher than the nuclear genome's." },
      ],
    },
    markerDefs: {
      // lipid supply
      mam: { name: "MAM contact site", color: "#7ab0d8", glow: "rgba(122,176,216,0.8)", lane: "er", glyph: "contact", tint: "#ffd36e",
        right: { name: "MAM", text: "MATCH! Mitochondria-associated membranes: where ER and mitochondrial membranes come very close, phospholipid transfer is facilitated." },
        wrong: { name: "NO MEETING POINT", text: "Lipids need a meeting point first — a MAM, where the ER and the mitochondrion nearly touch." } },
      ltp: { name: "Lipid transfer protein", color: "#ffd36e", glow: "rgba(255,211,110,0.8)", lane: "ims", glyph: "shuttle",
        right: { name: "LIPID TRANSFER PROTEIN", text: "MATCH! Transporters carry phospholipids across without any vesicle." },
        wrong: { name: "WRONG ORDER", text: "The transfer protein works at the contact site — set up the MAM first." } },
      disprop: { name: "Local disproportionation", color: "#e88a98", glow: "rgba(232,138,152,0.8)", lane: "omm", glyph: "enzyme",
        right: { name: "DISPROPORTIONATION", text: "MATCH! Once lipids arrive, the mitochondrion forms other phospholipids locally through disproportionation reactions." },
        wrong: { name: "NOTHING TO REMODEL", text: "The mitochondrion can only rework lipids it has received — deliver them first." } },
      ves_d: { name: "COPII vesicle", color: "#9a9aa8", glow: "rgba(154,154,168,0.7)",
        right: { name: "VESICLE", text: "Not used here." },
        wrong: { name: "NO VESICLES", text: "Mitochondria aren't in the secretory pathway, so ER membrane never reaches them by vesicular transport." } },
      // protein import
      sig: { name: "N-terminal signal sequence", color: "#ff5a4a", glow: "rgba(255,90,74,0.8)",
        right: { name: "SIGNAL SEQUENCE", text: "MATCH! The precursor's N-terminus carries a specific amino-acid sequence — its mitochondrial address label." },
        wrong: { name: "NO ADDRESS", text: "Nothing can recognise the precursor until it carries its N-terminal signal sequence." } },
      receptor: { name: "Import receptor", color: "#ffd34d", glow: "rgba(255,211,77,0.8)",
        right: { name: "IMPORT RECEPTOR", text: "MATCH! Receptors in the outer membrane recognise the signal sequence specifically and pass the protein on to a translocator." },
        wrong: { name: "WRONG ORDER", text: "The receptor has nothing to bind until the signal sequence is there." } },
      tom: { name: "Outer-membrane translocator", color: "#e0a040", glow: "rgba(224,160,64,0.8)",
        right: { name: "OUTER TRANSLOCATOR", text: "MATCH! The protein threads through the outer membrane unfolded — a folded protein would never fit." },
        wrong: { name: "WRONG ORDER", text: "The translocator takes proteins from the receptor — the receptor comes first." } },
      tim: { name: "Inner-membrane translocator", color: "#f0c060", glow: "rgba(240,192,96,0.8)",
        right: { name: "INNER TRANSLOCATOR", text: "MATCH! Lined up with the outer translocator, it moves the chain through both membranes at once into the matrix." },
        wrong: { name: "WRONG ORDER", text: "The inner translocator lines up with the outer one — build the outer one first." } },
      chap: { name: "Mitochondrial chaperone", color: "#9fd4e8", glow: "rgba(159,212,232,0.8)",
        right: { name: "CHAPERONES", text: "MATCH! In the matrix the signal peptide is cut off and mitochondrial chaperones refold the protein into its working shape." },
        wrong: { name: "WRONG ORDER", text: "Chaperones wait in the matrix — the protein has to get there first." } },
      fold_d: { name: "Pre-folded protein", color: "#7ac84e", glow: "rgba(122,200,78,0.7)",
        right: { name: "FOLDED", text: "Too bulky." },
        wrong: { name: "TOO FOLDED", text: "A fully folded protein can't pass the translocators. Import happens unfolded; folding comes after, in the matrix." } },
      ribo_d: { name: "Mitochondrial ribosome", color: "#c8b0e0", glow: "rgba(200,176,224,0.7)",
        right: { name: "MITORIBOSOME", text: "Translates mtDNA." },
        wrong: { name: "WRONG RIBOSOME", text: "Mitochondrial ribosomes translate only mtDNA's 13 proteins. This precursor comes from a nuclear gene, made on a cytosolic ribosome." } },
    },
    build(api) {
      api.rect(0, 9, 91, 10);
      api.platforms([[5, 7, 6], [27, 5, 6], [33, 2, 5], [35, 3, 6], [53, 3, 6], [59, 3, 5], [80, 4, 6]]);
      const ros = { type: "drifter", label: "Superoxide", codex: "superoxide", color: "rgba(255,120,90,0.9)" };
      return {
        seed: 51, spawn: { c: 0 }, orbs: { density: 0.25, seed: 23 },
        chambers: [
          {
            name: "Lipid supply", order: ["mam", "ltp", "disprop"], machine: "route",
            presenter: { c: 3, sprite: "er", label: "Smooth ER" }, receiver: { c: 15, sprite: "mito", label: "Mitochondrion" },
            dock: { c: 9 }, gate: { c: 21 },
            markers: [{ key: "mam", c: 1 }, { key: "ves_d", c: 6, r: 6 }, { key: "ltp", c: 10, r: 6 }, { key: "disprop", c: 19 }],
            completeFact: { name: "LIPIDS IN", text: "ER phospholipids → MAM contact → lipid transfer protein → local disproportionation. Membrane biogenesis without a single vesicle." },
          },
          {
            name: "Protein import", order: ["sig", "receptor", "tom", "tim", "chap"], machine: "importer",
            presenter: { c: 25, sprite: "ribosome", label: "Cytosolic ribosome" }, receiver: { c: 40, sprite: "mito", label: "Matrix" },
            dock: { c: 32 }, gate: { c: 45 },
            markers: [{ key: "sig", c: 23 }, { key: "fold_d", c: 28, r: 6 }, { key: "receptor", c: 30, r: 6 }, { key: "ribo_d", c: 33, r: 5 }, { key: "tom", c: 36, r: 6 }, { key: "tim", c: 42 }, { key: "chap", c: 44 }],
            completeFact: { name: "IMPORTED", text: "Signal sequence → outer-membrane receptor → outer translocator → inner translocator (both at once, unfolded) → signal cleaved, chaperones refold (Fig. 15-11)." },
          },
        ],
        cargo: {
          name: "Healthy mtDNA", progressLabel: "Healthy copies delivered", color: "#9fe06a", glow: "rgba(159,224,106,0.8)",
          items: [{ c: 48 }, { c: 54, r: 6 }, { c: 60, r: 5 }],
          station: {
            c: 64, label: "Mutant Mitochondrion", sprite: "mito", fx: "fusion",
            lines: [
              "Most of my mtDNA copies carry a mutation. My respiratory chain is failing.",
              "Fuse with me — bring healthy copies. An infusion of good mtDNA from a partner can rescue a mitochondrion like me.",
            ],
          },
          facts: [
            { name: "POLYPLOID mtDNA", text: "DELIVERED! Unlike diploid nuclear DNA, mtDNA is polyploid: many copies, randomly distributed between mitochondria, each able to mutate on its own." },
            { name: "37 GENES", text: "DELIVERED! 13 oxidative-phosphorylation subunits, 2 rRNAs, 22 tRNAs. Almost none of it is non-coding, so a mutation nearly always lands in a gene — and shows." },
            { name: "WHY IT MUTATES", text: "DELIVERED! mtDNA replicates more often than nuclear DNA and lives under permanent oxidative stress beside the respiratory chain." },
          ],
          doneFact: { name: "FUSION RESCUE", text: "Fused, the two pool their contents: enough healthy copies to run the chain again. Fusion mixes; fission divides — massively before cytokinesis, so each daughter cell gets about the same number." },
        },
        npcs: [
          { c: 71, name: "Oocyte", sprite: "oocyte", lines: [
            "Every mitochondrion an embryo will ever have comes from me. The sperm's mitochondria are destroyed right after fertilisation.",
            "So mitochondrial diseases pass down the maternal line. They tend to start early, are severe, can be fatal at a young age — and often hit muscle, because striated muscle needs so much energy.",
            "For mothers carrying a pathogenic mutation there is mitochondrial replacement therapy: the nucleus of the egg fertilised in vitro is moved into a normal, enucleated fertilised oocyte with healthy mitochondria.",
          ] },
        ],
        quiz: {
          c: 86, sprite: "histo", label: "The Histochemist", lockedLabel: "The Histochemist — finish both supply lines and the rescue",
          lockedFact: { name: "NOT YET", text: "The histochemist wants a healthy, well-supplied network to look at. Finish the lipid and protein lines and rescue the mutant mitochondrion first." },
          requires: ["chambers", "cargo"], onComplete: "win", reward: 4,
          kicker: "· the bench ·", header: "THE HISTOCHEMIST", finishLabel: "COMPLETE CHAPTER I ▶",
          glow: "rgba(170,160,224,0.5)",
          theme: { bg0: "#1a1430", bg1: "#2e2650", fiber: "#aaa0e0", fleck: "#ece8ff", title: "#c4b8f4", border: "#aaa0e0", shadow: "#120a28" },
          steps: [
            { text: "Welcome to the bench. To see you we use MitoTrackers, antibodies against your marker enzymes — monoamine oxidase and succinate dehydrogenase — and enzyme histochemistry." },
            { text: "In SDH-stained muscle, Type I fibres come out dark and oxidative, Type IIb pale and glycolytic, Type IIa in between. Best's carmine shows glycogen; Sudan dyes and OsO4 show lipids." },
            { text: "Your turn. Answer well and you leave with ATP." },
          ],
          bank: { cats: ["structure", "detection", "origin", "dynamics", "import", "stores"], count: 6 },
          outro: [{ text: "That's the whole organelle: built, supplied, repaired, inherited — and now visible. Go and study the rest in the Lab." }],
        },
        enemies: [
          { ...ros, c: 51, row: 4, amp: 18, phase: 1 },
          { ...ros, c: 62, row: 4, amp: 16, phase: 3 },
        ],
        triggers: [
          { c: 47, fact: { name: "ON THE CYTOSKELETON", text: "Mitochondria move along the cytoskeleton — the non-membranous organelle that gives the cell its transport infrastructure." } },
          { c: 78, fact: { name: "MITOTRACKERS", text: "A class of fluorescent compounds that accumulate specifically in mitochondria — the name says it: they track only mitochondria." } },
          { c: 83, fact: { name: "STORES ON SLIDES", text: "Glycogen: bright red granules with Best's ammoniacal carmine; electron-dense rosettes in EM. Lipid droplets: dissolved by organic solvents in routine sections, red to black with Sudan dyes, preserved for EM by OsO4 — also used for myelin." } },
        ],
        hidden: [{ c: 56, r: 3, color: HIDDEN_COLOR, name: "PLASMID 5/5 — FOUND", text: "The last loop. Cardiolipin, circular DNA, prokaryote-like ribosomes, simple division: the bacterium you were is still in there." }],
      };
    },
  };

  const chapter = {
    id: "ch1-mitochondrion", order: 1, numeral: "I",
    title: "The Dawn of the Mitochondrion",
    titleLines: ["THE DAWN OF THE", "MITOCHONDRION"],
    tagline: "a bacterium's road to becoming an organelle",
    startLabel: "BEGIN SYMBIOSIS",
    footer: "Cellular biology — mechanisms simplified for play.",
    hiddenLabel: "Hidden plasmids found",
    player: {
      pal: { O: "#3a1408", b: "#f08a5d", d: "#c45a3a", h: "#ffbe92", H: "#ffe2c8", c: "#ffd36e", e: "#fff6ec", p: "#3a140c", s: "#ffffff", m: "#7a2030" },
      glow: "rgba(255,150,90,0.5)", flagellum: "#ffd36e", dust: "#ffc89a",
      envelope: "gramNegative", envelopeColor: "#ffe2c8", // outer membrane ring around the inner-membrane body
    },
    sprites,
    levels: [level1, level2, level3, level4, level5],
    outro: {
      kicker: "· chapter complete ·",
      title: "THE MITOCHONDRION",
      text: "You began as a free-living alphaproteobacterium and ended as a working organelle: folded cristae, a polyploid genome that fuses and divides, imported proteins and lipids, and a proton-powered turbine keeping your host alive.",
      tagline: "Free-living → engulfed → integrated → supplied → inherited. Keep studying in the Lab.",
    },
    loss: {
      kicker: "· lysed ·",
      titleLines: ["METABOLIC", "COLLAPSE"],
      text: "Membrane breached by radicals, phages or predators.",
    },
    credits: [
      { kind: "title", text: "CELL BIOLOGY MADE BY GAMERS" },
      { kind: "sub", text: "— chapter i: the dawn of the mitochondrion —" },
      { kind: "spacer2" },
      { kind: "label", text: "CURATED & CODED BY" },
      { kind: "name", text: "Sara Sovix" },
      { kind: "spacer2" },
      { kind: "label", text: "COURSE MATERIAL" },
      { kind: "para", text: "Levels 1-4, 1-5 and the Lab follow the lecture notes \"Mitocondria — notițe de curs\", based on Alberts et al., Essential Cell Biology, 5th ed., chapters 13–15." },
      { kind: "spacer2" },
      { kind: "label", text: "ABOUT THE SCIENCE" },
      { kind: "para", text: "Mechanisms here are simplified for play. The order of events in the origin of eukaryotes — and which metabolic partnership came first — is still actively debated." },
      { kind: "para", text: "What isn't debated: every mitochondrion in your body descends from a free-living bacterium." },
      { kind: "spacer2" },
      { kind: "label", text: "NEXT" },
      { kind: "name", text: "Chapter II — The Green Guest" },
      { kind: "spacer2" },
      { kind: "label", text: "THANK YOU FOR PLAYING" },
      { kind: "spacer" },
      { kind: "tiny", text: "© 2026 @gravityeffect1 on GitHub — All rights reserved" },
    ],
  };

  window.CELLBIO_CHAPTERS = window.CELLBIO_CHAPTERS || [];
  window.CELLBIO_CHAPTERS.push(chapter);
})();
