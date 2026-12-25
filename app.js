(function () {
  'use strict';
  const $ = (id) => document.getElementById(id);
  const num = (v) => { const n = parseFloat(v); return Number.isFinite(n) ? n : null; };
  const fmt = (n, d = 0) => (n === null || n === undefined || !Number.isFinite(n)) ? '—' : n.toFixed(d).replace(/\.0+$/, '').replace(/(\.\d*?)0+$/, '$1');
  const rng = (a, d = 0, unit = '') => (a[0] === a[1]) ? fmt(a[0], d) + unit : fmt(a[0], d) + '–' + fmt(a[1], d) + unit;
  const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

  // ---------- Reference targets (cheat sheet) ----------
  const STAGE_ORDER = ['seedling', 'veg', 'stretch', 'bulk', 'ripen'];
  const STAGE_META = {
    seedling: { name: 'Seedling', steer: 'veg', drip: false, photoperiod: 18, goal: 'Roots, not size. Warm, humid, barely fed, never dripping wet. Hand-water; no trigger, no drybacks yet.' },
    veg: { name: 'Veg', steer: 'veg', drip: true, photoperiod: 18, goal: 'Build the frame. Plant size at the flip sets the yield ceiling. Frequent small shots, tight VWC band, decent runoff.' },
    stretch: { name: 'Stretch', steer: 'gen', drip: true, photoperiod: 12, goal: 'Hold the height without starving the plant. Only steer generative if it will outgrow the tent; a small plant gets veg water straight through.' },
    bulk: { name: 'Bulk', steer: 'veg', drip: true, photoperiod: 12, goal: 'Fill. Swing back vegetative: maximum photosynthesis, no water stress, runoff high enough that EC can’t stack.' },
    ripen: { name: 'Ripen', steer: 'gen', drip: true, photoperiod: 12, goal: 'Generative finish. Cooler, drier, less water. Taper EC over the final fortnight; hold higher if it’s still finishing green.' },
  };
  const DEFAULT_TARGETS = {
    seedling: { dayT: [24, 26], nightT: [21, 23], rh: [70, 80], vpdOn: [0.4, 0.8], vpdOff: [0.5, 0.8], subT: [20, 24], light: [25, 35], feedEC: [0.4, 0.9], ph: [5.8, 6.2] },
    veg: { dayT: [24, 28], nightT: [20, 24], rh: [60, 70], vpdOn: [0.8, 1.2], vpdOff: [0.8, 1.0], subT: [18, 24], light: [55, 75], feedEC: [1.2, 2.4], ph: [5.7, 6.3],
      dryback: [8, 15], floor: [45, 100], p1Start: [30, 90], p1Shot: [2, 3], p1Gap: [15, 30], p1Stop: [0, 0], p2Trig: [-5, -5], p2Shot: [2, 2], shots: [6, 16], lastShot: [1.5, 3], runoff: [10, 20], ecRatio: [1.0, 1.3], lDay: [2.5, 4] },
    stretch: { dayT: [24, 28], nightT: [20, 24], rh: [55, 65], vpdOn: [1.0, 1.4], vpdOff: [0.9, 1.2], subT: [18, 24], light: [80, 100], feedEC: [2.0, 2.8], ph: [5.7, 6.3],
      dryback: [18, 28], floor: [30, 40], p1Start: [120, 240], p1Shot: [4, 6], p1Gap: [30, 45], p1Stop: [-4, -2], p2Trig: [-12, -10], p2Shot: [4, 4], shots: [2, 6], lastShot: [3, 5], runoff: [0, 10], ecRatio: [1.3, 2.0], lDay: [1.8, 3] },
    bulk: { dayT: [23, 27], nightT: [19, 23], rh: [50, 60], vpdOn: [1.2, 1.5], vpdOff: [1.0, 1.3], subT: [18, 24], light: [100, 100], feedEC: [2.4, 3.2], ph: [5.7, 6.3],
      dryback: [10, 15], floor: [45, 100], p1Start: [30, 90], p1Shot: [2, 3], p1Gap: [15, 30], p1Stop: [0, 0], p2Trig: [-5, -5], p2Shot: [2, 3], shots: [6, 12], lastShot: [2, 3], runoff: [10, 20], ecRatio: [1.0, 1.3], lDay: [2.5, 3.5] },
    ripen: { dayT: [20, 25], nightT: [17, 21], rh: [45, 55], vpdOn: [1.2, 1.6], vpdOff: [1.0, 1.3], subT: [18, 24], light: [75, 90], feedEC: [1.6, 2.4], ph: [5.7, 6.3],
      dryback: [20, 28], floor: [30, 35], p1Start: [120, 240], p1Shot: [4, 6], p1Gap: [30, 45], p1Stop: [-5, -3], p2Trig: [-15, -12], p2Shot: [4, 4], shots: [2, 4], lastShot: [4, 5], runoff: [5, 10], ecRatio: [1.3, 2.0], lDay: [1.2, 2.4] },
  };
  const TARGET_KEYS = [
    ['dayT', 'Day temp', '°C', 1], ['nightT', 'Night temp', '°C', 1], ['rh', 'RH', '%', 0], ['vpdOn', 'VPD, lights on', 'kPa', 2], ['vpdOff', 'VPD, lights off', 'kPa', 2],
    ['subT', 'Substrate temp', '°C', 1], ['light', 'Light', '% GrowHub', 0], ['feedEC', 'Feed EC, nutrient only', 'mS/cm', 2], ['ph', 'pH', '', 2],
    ['dryback', 'P0 dryback', 'pts below FC', 0], ['floor', 'Overnight floor', '% VWC (100 = no ceiling)', 0], ['p1Start', 'P1 start after lights-on', 'min', 0],
    ['p1Shot', 'P1 shot', '% of pot', 1], ['p1Gap', 'P1 gap between shots', 'min', 0], ['p1Stop', 'P1 stops at FC +', 'pts', 0], ['p2Trig', 'P2 trigger at FC +', 'pts', 0],
    ['p2Shot', 'P2 shot', '% of pot', 1], ['shots', 'Shots per day', '', 0], ['lastShot', 'Last shot before lights-off', 'h', 1], ['runoff', 'Runoff', '%', 0],
    ['ecRatio', 'Runoff EC ÷ feed EC', '×', 2], ['lDay', 'Water per pot per day', 'L', 1],
  ];
  const DEFAULT_CONFIG = { stage: 'veg', potL: 15, fc: [null, null, null, null], refPot: 0, rewet: 28, flow: [null, null, null, null], lightsOn: '06:00', photo: null, tapEC: 0.2, leafOff: -1.5, cap: 5 };

  // ---------- Nutrient lines ----------
  // Each line: products in MIXING ORDER; each week's d[] aligns with products. Doses are per litre (mL, or g for dry). A pair [lo,hi] is a range; 0 = not this week.
  // ecIncludesSource: true when the chart's EC already counts the source water; false when it is nutrient-only (tap is added for comparison).
  const NUTRIENT_LINES = [
    {
      id: 'mills_reg', brand: 'Mills', name: 'Mills Basis — Regular', ph: '5.8–6.2', ecIncludesSource: true,
      source: 'Mills chart as tuned on the cheat sheet for 0.2 EC tap, Go Green CalMag 2 mL/L through bulk.',
      note: 'Read EC after Go Green goes in: expect 0.5–0.8 before A and B. Never let A and B concentrates touch. Vitalize and Go Green under 10 mL: syringe, not cap.',
      options: [{ id: 'lowbase', label: 'Tap + Go Green read under 0.6: add 0.5 mL/L to Basis A and B', add: { basis_a: 0.5, basis_b: 0.5 } }],
      products: [
        { id: 'vitalize', name: 'Vitalize', type: 'additive', unit: 'mL' }, { id: 'gogreen', name: 'Go Green CalMag', type: 'additive', unit: 'mL' },
        { id: 'basis_a', name: 'Basis A', type: 'base', unit: 'mL' }, { id: 'basis_b', name: 'Basis B', type: 'base', unit: 'mL' },
        { id: 'start_r', name: 'Start-R', type: 'additive', unit: 'mL' }, { id: 'c4', name: 'C4', type: 'additive', unit: 'mL' }, { id: 'pk', name: 'Ultimate PK', type: 'additive', unit: 'mL' }, { id: 'fishez', name: 'Sleeps With The Fishez', type: 'additive', unit: 'mL', note: 'hypochlorous acid — add last, every tank' },
      ],
      weeks: [
        { label: 'Seedling, small pots (½ growth 1)', stage: 'seedling', ec: '1.0–1.2', d: [0.2, 2, 0.5, 0.5, 1, 0, 0, 0.25] },
        { label: 'Early veg (growth 1)', stage: 'veg', ec: '1.3–1.5', d: [0.2, 2, 1, 1, 1, 0, 0, 0.25] },
        { label: 'Late veg (growth 2)', stage: 'veg', ec: '1.7–1.9', d: [0.2, 2, [1, 1.5], [1, 1.5], 2, 0, 0, 0.25] },
        { label: 'Stretch wk 1 (bloom 1)', stage: 'stretch', ec: '1.9–2.1', d: [0.2, 2, 2, 2, 1, 0, 0, 0.25] },
        { label: 'Stretch wk 2 (bloom 2)', stage: 'stretch', ec: '2.1–2.3', d: [0.2, 2, 2.5, 2.5, 1, 0.5, 0, 0.25] },
        { label: 'Stretch wk 3 (bloom 3)', stage: 'stretch', ec: '2.3–2.5', d: [0.2, 2, 3.5, 3.5, 0, 1, 0, 0.25] },
        { label: 'Bulk wk 4 (bloom 4)', stage: 'bulk', ec: '2.5–2.7', d: [0.2, 2, 4, 4, 0, 1.5, 0, 0.25] },
        { label: 'Bulk wk 5–6 (bloom 5–6)', stage: 'bulk', ec: '2.6–2.8', d: [0.1, 2, 3.5, 3.5, 0, 1.5, 2, 0.25] },
        { label: 'Ripen wk 7–8 (bloom 7–8)', stage: 'ripen', ec: '2.4–2.6', d: [0, 0, [4, 4.5], [4, 4.5], 0, 0, 2.5, 0.25], note: 'Go Green is out this week: it carries nitrogen you don’t want in ripen. A and B are already lifted to cover the base.' },
        { label: 'Final week (bloom 9)', stage: 'ripen', ec: '1.8–2.0', d: [0, 0, 3, 3, 0, 0, 2, 0.25], note: 'Go Green is out this week: it carries nitrogen you don’t want in ripen. A and B are already lifted to cover the base.' },
      ],
    },
    {
      id: 'mills_hc', brand: 'Mills', name: 'Mills Basis — HC', ph: '5.8–6.2', ecIncludesSource: true,
      source: 'Mills HC chart as tuned on the cheat sheet for 0.2 EC tap, Go Green CalMag 2 mL/L through bulk.',
      note: 'HC is the concentrate: same products, smaller doses. Read EC after Go Green goes in. Never let A and B concentrates touch.',
      options: [{ id: 'lowbase', label: 'Tap + Go Green read under 0.6: add 0.5 mL/L to Basis A and B', add: { basis_a: 0.5, basis_b: 0.5 } }],
      products: [
        { id: 'vitalize', name: 'Vitalize', type: 'additive', unit: 'mL' }, { id: 'gogreen', name: 'Go Green CalMag', type: 'additive', unit: 'mL' },
        { id: 'basis_a', name: 'Basis A HC', type: 'base', unit: 'mL' }, { id: 'basis_b', name: 'Basis B HC', type: 'base', unit: 'mL' },
        { id: 'start_r', name: 'Start-R', type: 'additive', unit: 'mL' }, { id: 'c4', name: 'C4', type: 'additive', unit: 'mL' }, { id: 'pk', name: 'Ultimate PK', type: 'additive', unit: 'mL' }, { id: 'fishez', name: 'Sleeps With The Fishez', type: 'additive', unit: 'mL', note: 'hypochlorous acid — add last, every tank' },
      ],
      weeks: [
        { label: 'Seedling, small pots (½ growth 1)', stage: 'seedling', ec: '1.0–1.2', d: [0.2, 2, 0.1, 0.1, 0.4, 0, 0, 0.25] },
        { label: 'Early veg (growth 1)', stage: 'veg', ec: '1.3–1.5', d: [0.2, 2, 0.2, 0.2, 0.4, 0, 0, 0.25] },
        { label: 'Late veg (growth 2)', stage: 'veg', ec: '1.7–1.9', d: [0.2, 2, [0.4, 0.6], [0.4, 0.6], 0.7, 0, 0, 0.25] },
        { label: 'Stretch wk 1 (bloom 1)', stage: 'stretch', ec: '1.9–2.1', d: [0.2, 2, 0.9, 0.9, 0.4, 0, 0, 0.25] },
        { label: 'Stretch wk 2 (bloom 2)', stage: 'stretch', ec: '2.1–2.3', d: [0.2, 2, 0.9, 0.9, 0.4, 0.2, 0, 0.25] },
        { label: 'Stretch wk 3 (bloom 3)', stage: 'stretch', ec: '2.3–2.5', d: [0.2, 2, 1.4, 1.4, 0, 0.4, 0, 0.25] },
        { label: 'Bulk wk 4 (bloom 4)', stage: 'bulk', ec: '2.5–2.7', d: [0.2, 2, 1.5, 1.5, 0, 0.4, 0, 0.25] },
        { label: 'Bulk wk 5–6 (bloom 5–6)', stage: 'bulk', ec: '2.6–2.8', d: [0.1, 2, 1.4, 1.4, 0, 0.6, 1, 0.25] },
        { label: 'Ripen wk 7–8 (bloom 7–8)', stage: 'ripen', ec: '2.4–2.6', d: [0, 0, 1.8, 1.8, 0, 0, 1.5, 0.25], note: 'Go Green is out this week: it carries nitrogen you don’t want in ripen. A and B are already lifted to cover the base.' },
        { label: 'Final week (bloom 9)', stage: 'ripen', ec: '1.8–2.0', d: [0, 0, 1.3, 1.3, 0, 0, 1, 0.25], note: 'Go Green is out this week: it carries nitrogen you don’t want in ripen. A and B are already lifted to cover the base.' },
      ],
    },
    {
      id: 'athena_blended', brand: 'Athena', name: 'Athena Blended Line', ph: '5.8–6.2 in coco; 6.0–6.4 final week', ecIncludesSource: false,
      source: 'Athena Blended Line feed schedule, support.athenaag.com attachment updated Aug 2024, printed in mL per US gallon; converted at 3.785 L per gallon. Spray program (IPM, Stack) not included. A "with Fade" variant exists: weeks 8–9 drop Bloom A/B for Fade 3.17 mL/L with PK 3.17, EC 1.7.',
      note: 'Balance goes in first as pH up: titrate 0.26 mL/L (1 mL/gal) at a time to pH, note what it took, add that first next batch. Cleanse always last. CaMg and Cleanse are printed as ranges; both ends are shown.',
      products: [
        { id: 'balance', name: 'Balance', type: 'additive', unit: 'mL', note: 'pH up, always first' },
        { id: 'grow_b', name: 'Grow B', type: 'base', unit: 'mL' }, { id: 'grow_a', name: 'Grow A', type: 'base', unit: 'mL' },
        { id: 'bloom_b', name: 'Bloom B', type: 'base', unit: 'mL' }, { id: 'bloom_a', name: 'Bloom A', type: 'base', unit: 'mL' },
        { id: 'pk', name: 'PK', type: 'additive', unit: 'mL' }, { id: 'camg', name: 'CaMg', type: 'additive', unit: 'mL' }, { id: 'cleanse', name: 'Cleanse', type: 'additive', unit: 'mL', note: 'last in' },
      ],
      weeks: [
        { label: 'Clone pre-soak', stage: 'seedling', ec: '1.0', d: ['to pH', 0, 0, 1.32, 1.32, 0, 0, 0.26] },
        { label: 'Clone feed', stage: 'seedling', ec: '2.0', d: ['to pH', 0, 0, 2.64, 2.64, 0, 0, 0.26] },
        { label: 'Veg wk 1–4', stage: 'veg', ec: '2.1', d: ['to pH', 2.91, 2.91, 0, 0, 0, [0.79, 1.32], [0.53, 1.32]], note: 'Longer veg: repeat this week.' },
        { label: 'Flower wk 1–2', stage: 'stretch', ec: '2.3', d: ['to pH', 0, 0, 3.17, 3.17, 0, [0.79, 1.32], [0.53, 1.32]] },
        { label: 'Flower wk 3', stage: 'stretch', ec: '2.5', d: ['to pH', 0, 0, 3.17, 3.17, 1.06, [0.79, 1.32], [0.53, 1.32]], note: 'PK starts.' },
        { label: 'Flower wk 4', stage: 'bulk', ec: '2.6', d: ['to pH', 0, 0, 3.17, 3.17, 1.59, [0.79, 1.32], [0.53, 1.32]], note: 'Peak EC.' },
        { label: 'Flower wk 5', stage: 'bulk', ec: '2.4', d: ['to pH', 0, 0, 2.64, 2.64, 2.38, [0.79, 1.32], [0.53, 1.32]] },
        { label: 'Flower wk 6', stage: 'bulk', ec: '2.3', d: ['to pH', 0, 0, 2.38, 2.38, 2.64, [0.79, 1.32], [0.53, 1.32]] },
        { label: 'Flower wk 7', stage: 'ripen', ec: '1.7', d: ['to pH', 0, 0, 1.32, 1.32, 3.17, [0.79, 1.32], [0.53, 1.32]], note: 'Last CaMg week.' },
        { label: 'Flower wk 8–9', stage: 'ripen', ec: '1.5', d: ['to pH', 0, 0, 1.06, 1.06, 2.64, 0, [0.53, 1.32]], note: 'No CaMg. pH 6.0–6.4 in week 9. Coco: flush the last 3 days.' },
        { label: 'Flush', stage: 'flush', ec: '<0.1', d: [0, 0, 0, 0, 0, 0, 0, 2.64], note: 'RO water plus Cleanse only. Coco: the last 3 days.' },
      ],
    },
    {
      id: 'athena_pro', brand: 'Athena', name: 'Athena Pro Line (dry)', ph: '5.8–6.2 in coco; 6.0–6.4 final week', ecIncludesSource: false,
      source: 'Athena Pro Line feed schedule, with Fade, measuring by weight, support.athenaag.com updated Jul 2024: grams per US gallon ÷ 3.785 for g/L; Fade and Cleanse are mL. Cross-checked against the Pro Dosage Reference Guide (EC 3.0 = 7.7 g Grow or Bloom + 4.6 g Core per gallon).',
      note: 'Balance or Pro Balance first as pH up (titrate). Dissolve each powder fully before the next goes in. Cleanse last. Athena runs a flat EC 3.0 feed; to run lower, scale Grow/Bloom and Core together (Core is about 0.6× Grow/Bloom): EC 2.0 = 1.29 g + 0.77 g per L, EC 2.5 = 1.66 g + 1.00 g.',
      products: [
        { id: 'balance', name: 'Balance / Pro Balance', type: 'additive', unit: 'mL', note: 'pH up, always first' },
        { id: 'pro_grow', name: 'Pro Grow', type: 'base', unit: 'g' }, { id: 'pro_bloom', name: 'Pro Bloom', type: 'base', unit: 'g' }, { id: 'pro_core', name: 'Pro Core', type: 'base', unit: 'g' },
        { id: 'fade', name: 'Fade', type: 'additive', unit: 'mL' }, { id: 'cleanse', name: 'Cleanse', type: 'additive', unit: 'mL', note: 'last in' },
      ],
      weeks: [
        { label: 'Clone pre-soak & feed', stage: 'seedling', ec: '2.0', d: ['to pH', 0, 1.29, 0.77, 0, 0.26] },
        { label: 'Veg wk 1–4', stage: 'veg', ec: '3.0', d: ['to pH', 2.03, 0, 1.22, 0, [0.53, 1.32]], note: 'Longer veg: repeat this week.' },
        { label: 'Flower wk 1–3', stage: 'stretch', ec: '3.0', d: ['to pH', 0, 2.03, 1.22, 0, [0.53, 1.32]] },
        { label: 'Flower wk 4–6', stage: 'bulk', ec: '3.0', d: ['to pH', 0, 2.03, 1.22, 0, [0.53, 1.32]] },
        { label: 'Flower wk 7', stage: 'ripen', ec: '3.0', d: ['to pH', 0, 2.03, 1.22, 0, [0.53, 1.32]], note: 'Cultivar dependent: a resilient plant can swap Core for Fade (5.02 mL/L) from here.' },
        { label: 'Flower wk 8–9', stage: 'ripen', ec: '3.0', d: ['to pH', 0, 2.03, 0, 5.02, [0.53, 1.32]], note: 'Core out, Fade in. Check pH after the switch; 6.0–6.4 in week 9. Coco: flush the last 3 days. Without Fade: Bloom 0.95 g + Core 0.55 g per L, EC 1.5.' },
        { label: 'Flush', stage: 'flush', ec: '<0.1', d: [0, 0, 0, 0, 0, 2.64], note: 'RO water plus Cleanse only. Coco: the last 3 days.' },
      ],
    },
    {
      id: 'cyco_basic', brand: 'Cyco', name: 'Cyco Platinum — Basic chart', ph: '5.5–6.2', ecIncludesSource: false,
      source: 'Cyco 2022 metric Basic feed chart, cycoflower.com, printed in mL per litre for 0–200 ppm (RO) water; cross-checked against the Cyco brochure reprint. PPM on the 700 scale. Cyco says coco uses the hydro chart.',
      note: 'Cyco prints no mixing order: fill the tank, A then B, pH 5.5–5.8, then additives in chart order. Chart says "flush with Kleanse" once a week (one plain-water watering) and Kleanse’s dose is not printed anywhere official, so take it off the bottle. Potash Plus and Swell are never used together.',
      products: [
        { id: 'grow_a', name: 'Grow A', type: 'base', unit: 'mL' }, { id: 'grow_b', name: 'Grow B', type: 'base', unit: 'mL' },
        { id: 'bloom_a', name: 'Bloom A', type: 'base', unit: 'mL' }, { id: 'bloom_b', name: 'Bloom B', type: 'base', unit: 'mL' },
        { id: 'b1_boost', name: 'B1 Boost', type: 'additive', unit: 'mL' }, { id: 'dr_repair', name: 'Dr Repair', type: 'additive', unit: 'mL' },
        { id: 'silica', name: 'Silica', type: 'additive', unit: 'mL' }, { id: 'potash_plus', name: 'Potash Plus', type: 'additive', unit: 'mL' }, { id: 'swell', name: 'Swell', type: 'additive', unit: 'mL', note: 'adds about 200 ppm' },
      ],
      weeks: [
        { label: 'Growth wk 1', stage: 'seedling', ec: '1.2', d: [2, 2, 0, 0, 1, 1, 0, 0, 0] },
        { label: 'Growth wk 2', stage: 'veg', ec: '1.45', d: [2.5, 2.5, 0, 0, 1, 1, 0, 0, 0] },
        { label: 'Growth wk 3', stage: 'veg', ec: '1.45', d: [2.5, 2.5, 0, 0, 1, 1, 0, 0, 0] },
        { label: 'Growth wk 4–6', stage: 'veg', ec: '1.7', d: [3, 3, 0, 0, 1, 1, 0, 0, 0] },
        { label: 'Bloom wk 1–3', stage: 'stretch', ec: '2.0', d: [0, 0, 3, 3, 0, 1, 0, 2, 0] },
        { label: 'Bloom wk 4', stage: 'bulk', ec: '2.0', d: [0, 0, 3, 3, 0, 1, 0, 2, 0], note: 'Cyco FAQ: after week 4 give one plain-water feed, then start Swell without Potash.' },
        { label: 'Bloom wk 5–6', stage: 'bulk', ec: '2.15', d: [0, 0, 3, 3, 0, 1, 1, 0, 2.5] },
        { label: 'Bloom wk 7', stage: 'ripen', ec: '2.15', d: [0, 0, 3, 3, 0, 1, 1, 0, 2.5] },
        { label: 'Bloom wk 8', stage: 'ripen', ec: '2.15', d: [0, 0, 3, 3, 0, 1, 1, 0, 2.5], note: 'Chart prints full doses; Cyco’s FAQ says week 8 is plain water all week until harvest.' },
        { label: 'Final flush', stage: 'flush', ec: '', d: [0, 0, 0, 0, 0, 0, 0, 0, 0], note: 'Plain water with Kleanse at the label rate.' },
      ],
    },
    {
      id: 'cyco_advanced', brand: 'Cyco', name: 'Cyco Platinum — Advanced chart', ph: '5.5–6.2 (calculator: 5.5–5.8 in bloom)', ecIncludesSource: false,
      source: 'Cyco 2022 metric Advanced feed chart, cycoflower.com, mL per litre for 0–200 ppm (RO) water; every value matched against Cyco’s own calculator data and the brochure reprint. PPM on the 700 scale. Dr Repair is printed as optional, 1 mL/L through the cycle.',
      note: 'No official mixing order: A then B, pH, then additives in chart order. Grow XL is one week only and drops pH, so re-check. Weekly flush with Kleanse at the label rate (dose not printed). Potash Plus wk 1–4, Swell wk 5–8, never together.',
      products: [
        { id: 'grow_a', name: 'Grow A', type: 'base', unit: 'mL' }, { id: 'grow_b', name: 'Grow B', type: 'base', unit: 'mL' },
        { id: 'bloom_a', name: 'Bloom A', type: 'base', unit: 'mL' }, { id: 'bloom_b', name: 'Bloom B', type: 'base', unit: 'mL' },
        { id: 'b1_boost', name: 'B1 Boost', type: 'additive', unit: 'mL' }, { id: 'uptake', name: 'Uptake', type: 'additive', unit: 'mL' }, { id: 'zyme', name: 'Zyme', type: 'additive', unit: 'mL' },
        { id: 'silica', name: 'Silica', type: 'additive', unit: 'mL' }, { id: 'ryzofuel', name: 'Ryzofuel', type: 'additive', unit: 'mL' }, { id: 'grow_xl', name: 'Grow XL', type: 'additive', unit: 'mL', note: 'lowers pH' },
        { id: 'potash_plus', name: 'Potash Plus', type: 'additive', unit: 'mL' }, { id: 'supa_stiky', name: 'Supa Stiky', type: 'additive', unit: 'mL' }, { id: 'swell', name: 'Swell', type: 'additive', unit: 'mL' },
        { id: 'suga_rush', name: 'Suga Rush', type: 'additive', unit: 'mL' }, { id: 'dr_repair', name: 'Dr Repair', type: 'additive', unit: 'mL', note: 'optional' },
      ],
      weeks: [
        { label: 'Growth wk 1–2', stage: 'seedling', ec: '1.6', d: [2, 2, 0, 0, 2, 1, 2, 1, 1, 0, 0, 0, 0, 0, 1] },
        { label: 'Growth wk 3', stage: 'veg', ec: '2.1', d: [3, 3, 0, 0, 2, 1, 2, 1, 1, 0.5, 0, 0, 0, 0, 1], note: 'Grow XL this week only. It lifts ppm and lowers pH.' },
        { label: 'Growth wk 4–6', stage: 'veg', ec: '2.1', d: [3, 3, 0, 0, 2, 1, 2, 1, 1, 0, 0, 0, 0, 0, 1] },
        { label: 'Bloom wk 1–3', stage: 'stretch', ec: '2.1', d: [0, 0, 3, 3, 2, 1, 2, 1, 0, 0, 1, 0, 0, 1, 1] },
        { label: 'Bloom wk 4', stage: 'bulk', ec: '2.1', d: [0, 0, 3, 3, 2, 1, 2, 1, 0, 0, 1, 0, 0, 1, 1], note: 'Cyco FAQ: after week 4 give one plain-water feed, then start Swell without Potash.' },
        { label: 'Bloom wk 5–6', stage: 'bulk', ec: '2.3', d: [0, 0, 3, 3, 2, 1, 2, 2, 0, 0, 0, 1, 2.5, 1, 1], note: 'Silica steps up to 2 mL/L.' },
        { label: 'Bloom wk 7', stage: 'ripen', ec: '2.3', d: [0, 0, 3, 3, 2, 1, 2, 2, 0, 0, 0, 1, 2.5, 1, 1] },
        { label: 'Bloom wk 8', stage: 'ripen', ec: '2.3', d: [0, 0, 3, 3, 2, 1, 2, 2, 0, 0, 0, 1, 2.5, 1, 1], note: 'Chart prints full doses; Cyco’s FAQ says week 8 is plain water all week until harvest.' },
        { label: 'Final flush', stage: 'flush', ec: '', d: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0], note: 'Plain water with Kleanse at the label rate.' },
      ],
    },
    {
      id: 'an_sensi_coco_base', brand: 'Advanced Nutrients', name: 'AN pH Perfect Sensi Coco — base only', ph: 'pH Perfect buffers to 5.5–6.3', ecIncludesSource: false,
      source: 'Advanced Nutrients pH Perfect Sensi Coco global feed chart (mL/L) and product page; identical in AN’s nutrient-calculator data. AN prints no EC or ppm targets for this line.',
      note: 'Water first, Part A, mix well, then Part B. Never let the concentrates touch. Week 1 rate repeats for clones in pre-veg; repeat grow week 4 for longer veg. Tip burn: cut base strength 25%. At 1 mL/L the pH buffer is weak, so check pH on seedling mixes.',
      products: [
        { id: 'grow_a', name: 'Sensi Coco Grow A', type: 'base', unit: 'mL' }, { id: 'grow_b', name: 'Sensi Coco Grow B', type: 'base', unit: 'mL' },
        { id: 'bloom_a', name: 'Sensi Coco Bloom A', type: 'base', unit: 'mL' }, { id: 'bloom_b', name: 'Sensi Coco Bloom B', type: 'base', unit: 'mL' },
      ],
      weeks: [
        { label: 'Grow wk 1', stage: 'seedling', ec: '', d: [1, 1, 0, 0] },
        { label: 'Grow wk 2', stage: 'veg', ec: '', d: [2, 2, 0, 0] },
        { label: 'Grow wk 3', stage: 'veg', ec: '', d: [3, 3, 0, 0] },
        { label: 'Grow wk 4', stage: 'veg', ec: '', d: [4, 4, 0, 0], note: 'Repeat for longer veg.' },
        { label: 'Bloom wk 1–3', stage: 'stretch', ec: '', d: [0, 0, 4, 4] },
        { label: 'Bloom wk 4–6', stage: 'bulk', ec: '', d: [0, 0, 4, 4], note: 'Repeat week 4 if the strain runs past 8 weeks.' },
        { label: 'Bloom wk 7', stage: 'ripen', ec: '', d: [0, 0, 4, 4], note: 'Last fed week.' },
        { label: 'Bloom wk 8 — flush', stage: 'flush', ec: '', d: [0, 0, 0, 0], note: 'Nutrient-free flush period: plain water.' },
      ],
    },
    {
      id: 'an_sensi_coco_topshelf', brand: 'Advanced Nutrients', name: 'AN pH Perfect Sensi Coco — Top-Shelf recipe', ph: 'pH Perfect buffers to 5.5–6.3', ecIncludesSource: false,
      source: 'Advanced Nutrients pH Perfect Sensi Coco global feed chart, Top-Shelf Recipe page (mL/L; the USA chart is the same numbers ×4 per US gallon). The Master Recipe adds Tarantula, Piranha, Rhino Skin, Sensizym, Bud Factor X and Tasty Terpenes at 2 mL/L. No EC printed.',
      note: 'Water, Part A, mix, Part B, then each additive one at a time with a full mix between. Big Bud Coco is the coco SKU, not the liquid or powder Big Bud. Start without extra Cal-Mag; add Sensi Cal-Mag Xtra only on symptoms.',
      products: [
        { id: 'grow_a', name: 'Sensi Coco Grow A', type: 'base', unit: 'mL' }, { id: 'grow_b', name: 'Sensi Coco Grow B', type: 'base', unit: 'mL' },
        { id: 'bloom_a', name: 'Sensi Coco Bloom A', type: 'base', unit: 'mL' }, { id: 'bloom_b', name: 'Sensi Coco Bloom B', type: 'base', unit: 'mL' },
        { id: 'b52', name: 'B-52', type: 'additive', unit: 'mL' }, { id: 'voodoo', name: 'Voodoo Juice', type: 'additive', unit: 'mL' }, { id: 'bud_ignitor', name: 'Bud Ignitor', type: 'additive', unit: 'mL' },
        { id: 'big_bud_coco', name: 'Big Bud Coco', type: 'additive', unit: 'mL' }, { id: 'overdrive', name: 'Overdrive', type: 'additive', unit: 'mL' }, { id: 'bud_candy', name: 'Bud Candy', type: 'additive', unit: 'mL' },
        { id: 'flawless', name: 'Flawless Finish', type: 'additive', unit: 'mL' },
      ],
      weeks: [
        { label: 'Grow wk 1', stage: 'seedling', ec: '', d: [1, 1, 0, 0, 2, 2, 0, 0, 0, 0, 0], note: 'Repeat this rate for clones in pre-veg.' },
        { label: 'Grow wk 2', stage: 'veg', ec: '', d: [2, 2, 0, 0, 2, 2, 0, 0, 0, 0, 0] },
        { label: 'Grow wk 3', stage: 'veg', ec: '', d: [3, 3, 0, 0, 2, 0, 0, 0, 0, 0, 0] },
        { label: 'Grow wk 4', stage: 'veg', ec: '', d: [4, 4, 0, 0, 2, 0, 0, 0, 0, 0, 0], note: 'Repeat for longer veg.' },
        { label: 'Bloom wk 1', stage: 'stretch', ec: '', d: [0, 0, 4, 4, 0, 2, 2, 0, 0, 2, 0] },
        { label: 'Bloom wk 2', stage: 'stretch', ec: '', d: [0, 0, 4, 4, 0, 2, 2, 2, 0, 2, 0], note: 'Big Bud Coco starts.' },
        { label: 'Bloom wk 3', stage: 'stretch', ec: '', d: [0, 0, 4, 4, 2, 0, 0, 2, 0, 2, 0], note: 'B-52 back in; Voodoo Juice and Bud Ignitor stop.' },
        { label: 'Bloom wk 4–5', stage: 'bulk', ec: '', d: [0, 0, 4, 4, 2, 0, 0, 2, 0, 2, 0], note: 'Repeat week 4 if the strain runs past 8 weeks.' },
        { label: 'Bloom wk 6', stage: 'bulk', ec: '', d: [0, 0, 4, 4, 2, 0, 0, 0, 2, 2, 0], note: 'Overdrive replaces Big Bud Coco.' },
        { label: 'Bloom wk 7', stage: 'ripen', ec: '', d: [0, 0, 4, 4, 2, 0, 0, 0, 2, 2, 0], note: 'Last fed week.' },
        { label: 'Bloom wk 8 — flush', stage: 'flush', ec: '', d: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 2], note: 'Nutrient-free flush: plain water plus Flawless Finish.' },
      ],
    },
    {
      id: 'canna_coco', brand: 'Canna', name: 'Canna Coco A + B', ph: '5.5–6.2', ecIncludesSource: false,
      source: 'Canna Australia Coco Grow Schedule V25.01 (canna.com.au, 2026), printed in mL per 10 L, ÷ 10 for mL/L. EC shown is Canna’s "EC nutrition"; their "EC total" adds water brought to 0.4 with CalMag Agent. Verified twice from the PDF.',
      note: 'Water, Coco A, stir, Coco B, stir, let it stand a while. Never mix the concentrates. Additives next, CalMag Agent last; wait 24–48 h after CalMag before adjusting pH (it dips then rises). Rhizotonic nudges pH up, so set pH after it. CalMag Agent is 0–1.1 mL/L to bring source water to EC 0.4: at 0.2 tap that is about half the max. Longer veg: repeat D6–25. Longer flower: repeat W3–5.',
      products: [
        { id: 'coco_a', name: 'Coco A', type: 'base', unit: 'mL' }, { id: 'coco_b', name: 'Coco B', type: 'base', unit: 'mL' },
        { id: 'rhizotonic', name: 'Rhizotonic', type: 'additive', unit: 'mL' }, { id: 'cannazym', name: 'Cannazym', type: 'additive', unit: 'mL', note: 'double if coco is reused' },
        { id: 'cannaboost', name: 'Cannaboost', type: 'additive', unit: 'mL', note: 'up to 4 mL/L' }, { id: 'pk', name: 'PK 13/14', type: 'additive', unit: 'mL' },
        { id: 'calmag', name: 'CalMag Agent', type: 'additive', unit: 'mL', note: 'to EC 0.4 water, last in' },
      ],
      weeks: [
        { label: 'Rooting D1–5', stage: 'seedling', ec: '1.6 (2.0 total)', d: [2.9, 2.9, 4, 0, 0, 0, [0, 1.1]], note: 'From a one-week-old cutting or seedling, 18 h light.' },
        { label: 'Vegetative D6–25', stage: 'veg', ec: '1.6 (2.0 total)', d: [2.9, 2.9, 2, 2.5, 0, 0, [0, 1.1]], note: 'Repeat for a longer veg.' },
        { label: 'Flower W1–2', stage: 'stretch', ec: '1.8 (2.2 total)', d: [3.3, 3.3, 2, 2.5, 2, 0, [0, 1.1]], note: 'First 12 h weeks. Cannaboost starts.' },
        { label: 'Flower W3', stage: 'stretch', ec: '1.8 (2.2 total)', d: [3.3, 3.3, 0.5, 2.5, 2, 0, [0, 1.1]], note: 'Rhizotonic drops to 0.5 mL/L.' },
        { label: 'Flower W4–5', stage: 'bulk', ec: '1.8 (2.2 total)', d: [3.3, 3.3, 0.5, 2.5, 2, 0, [0, 1.1]], note: 'Repeat W3–5 for a longer flower.' },
        { label: 'Flower W6', stage: 'bulk', ec: '2.3 (2.7 total)', d: [3.3, 3.3, 0.5, 2.5, 2, 1.5, [0, 1.1]], note: 'PK 13/14 week, 3–4 weeks before harvest. EC includes the full PK dose.' },
        { label: 'Flower W7', stage: 'ripen', ec: '1.6 (2.0 total)', d: [2.9, 2.9, 0.5, 2.5, 2, 0, [0, 1.1]], note: 'Base drops back. Last Rhizotonic week.' },
        { label: 'Flower W8', stage: 'ripen', ec: '1.6 (2.0 total)', d: [2.9, 2.9, 0, 2.5, 2, 0, [0, 1.1]], note: 'Cannazym 2.5–5 mL/L (5 if the coco is reused).' },
        { label: 'Flower W9 — flush', stage: 'flush', ec: '0 (0.4 total)', d: [0, 0, 0, 2.5, 2, 0, [0, 1.1]], note: 'No Coco A/B. Chart still prints Cannazym, Cannaboost and CalMag this week.' },
      ],
    },
    {
      id: 'gh_flora_6part', brand: 'General Hydroponics', name: 'GH Flora Series 6-Part — Medium (coco)', ph: '5.5–6.5 (from the label; not printed on the chart)', ecIncludesSource: false,
      source: 'GH FloraSeries 6-Part (Performance) weekly feed chart, generalhydroponics.com PDF revised July 2026, Medium feed: the schedule GH tags for coco coir and 1–5 drip irrigations a day. Printed per US gallon (3.79 L); ÷ 3.785 for mL/L. PPM on the 500 scale. Light and Aggressive schedules exist on the same PDF; GH publishes no drain-to-waste or metric edition.',
      note: 'FloraMicro into fresh water first, mix, then FloraGro, then FloraBloom. Never combine the concentrates. CALiMAGic after the base, before pH; GH gives no order among the other supplements. Add each product one at a time with a full mix between. GH does not say whether its EC range counts source water; treat it as nutrient-only.',
      products: [
        { id: 'floramicro', name: 'FloraMicro', type: 'base', unit: 'mL', note: 'always first' }, { id: 'floragro', name: 'FloraGro', type: 'base', unit: 'mL' }, { id: 'florabloom', name: 'FloraBloom', type: 'base', unit: 'mL' },
        { id: 'calimagic', name: 'CALiMAGic', type: 'additive', unit: 'mL', note: 'adjust as needed' }, { id: 'floralicious', name: 'Floralicious Plus', type: 'additive', unit: 'mL' }, { id: 'koolbloom', name: 'Liquid KoolBloom', type: 'additive', unit: 'mL' },
      ],
      weeks: [
        { label: 'Grow wk 1 (seedling/clone)', stage: 'seedling', ec: '0.5–0.6', d: [0.5, 0.5, 0.5, 0, 0, 0] },
        { label: 'Grow wk 2', stage: 'veg', ec: '1.1–1.3', d: [0.79, 1.19, 0.61, 0.5, 0.26, 0] },
        { label: 'Grow wk 3', stage: 'veg', ec: '1.4–1.8', d: [1.19, 1.61, 0.79, 0.5, 0.26, 0] },
        { label: 'Grow wk 4 (late growth)', stage: 'veg', ec: '1.7–2.1', d: [1.51, 1.74, 1.11, 0.5, 0.4, 0] },
        { label: 'Bloom wk 1–2 (early bloom)', stage: 'stretch', ec: '1.6–2.0', d: [1.11, 1.4, 1.4, 0.5, 0.4, 0.26] },
        { label: 'Bloom wk 3–5 (mid bloom)', stage: 'bulk', ec: '1.6–2.0', d: [1.0, 0.74, 1.8, 0.5, 0.4, 0.5], note: 'FloraGro drops, FloraBloom and KoolBloom step up.' },
        { label: 'Bloom wk 6–7 (late bloom)', stage: 'ripen', ec: '1.1–1.4', d: [0.79, 0.79, 0.9, 0.26, 0.4, 0.26] },
        { label: 'Bloom wk 8 (ripen)', stage: 'ripen', ec: '0.7–0.9', d: [0.66, 0.66, 0.95, 0, 0, 0] },
        { label: 'Bloom wk 9 — flush', stage: 'flush', ec: '', d: [0, 0, 0, 0, 0, 0], note: 'Water only.' },
      ],
    },
    {
      id: 'gh_flora_3part', brand: 'General Hydroponics', name: 'GH Flora Series 3-Part — Medium (base only)', ph: '5.5–6.5 (from the label; not printed on the chart)', ecIncludesSource: false,
      source: 'GH FloraSeries 3-Part (Basic) weekly feed chart, generalhydroponics.com PDF revised July 2026, Medium feed, per US gallon ÷ 3.785. PPM on the 500 scale. GH tags this program hydroponics/soilless, not coco, because it carries no extra Ca/Mg: in coco GH’s own advice is to add CALiMAGic (the 6-Part chart does).',
      note: 'FloraMicro into fresh water first, mix, then FloraGro, then FloraBloom; never combine the concentrates. Check pH and EC after mixing. Two printed oddities kept as printed: Bloom wk 7 FloraBloom is 4.6 mL/gal against 4.5 in wk 6.',
      products: [
        { id: 'floramicro', name: 'FloraMicro', type: 'base', unit: 'mL', note: 'always first' }, { id: 'floragro', name: 'FloraGro', type: 'base', unit: 'mL' }, { id: 'florabloom', name: 'FloraBloom', type: 'base', unit: 'mL' },
      ],
      weeks: [
        { label: 'Grow wk 1 (seedling/clone)', stage: 'seedling', ec: '0.5–0.6', d: [0.53, 0.53, 0.53] },
        { label: 'Grow wk 2', stage: 'veg', ec: '1.0–1.2', d: [1.11, 1.0, 0.79] },
        { label: 'Grow wk 3', stage: 'veg', ec: '1.3–1.6', d: [1.48, 1.37, 1.0] },
        { label: 'Grow wk 4 (late growth)', stage: 'veg', ec: '1.6–2.0', d: [1.8, 1.69, 1.27] },
        { label: 'Bloom wk 1–2 (early bloom)', stage: 'stretch', ec: '1.6–1.9', d: [1.61, 1.4, 1.8] },
        { label: 'Bloom wk 3–5 (mid bloom)', stage: 'bulk', ec: '1.6–1.9', d: [1.4, 1.4, 2.01] },
        { label: 'Bloom wk 6–7 (late bloom)', stage: 'ripen', ec: '1.0–1.3', d: [1.0, 1.0, [1.19, 1.22]], note: 'FloraBloom 1.19 in wk 6, 1.22 in wk 7 as printed.' },
        { label: 'Bloom wk 8 (ripen)', stage: 'ripen', ec: '0.7–0.9', d: [0.61, 0.61, 0.95] },
        { label: 'Bloom wk 9 — flush', stage: 'flush', ec: '', d: [0, 0, 0], note: 'Water only.' },
      ],
    },
    {
      id: 'hygen_coco', brand: 'Hy-Gen', name: 'Hy-Gen Coco two-part', ph: '5.8–6.5', ecIncludesSource: false,
      source: 'Hy-Gen cocopeat feeding schedule, revised edition 2023 (hy-gennutrients.com), printed in mL per 10 L, ÷ 10 for mL/L. One value covers Part A and Part B each. EC target is nutrient-only in RO water: Hy-Gen says subtract your tap EC from the meter reading.',
      note: 'No printed mixing order: A, B, then Budlink as "Part C" with every nutrient change, then the supplements. Hy-Gen says the organic supplements can safely run higher than the chart. Cocobloom only once buds have formed (2–3 weeks after the flip); the chart overlaps Cocogrow and Cocobloom in weeks 5–6. No flush week printed.',
      products: [
        { id: 'grow_a', name: 'Cocogrow A', type: 'base', unit: 'mL' }, { id: 'grow_b', name: 'Cocogrow B', type: 'base', unit: 'mL' },
        { id: 'bloom_a', name: 'Cocobloom A', type: 'base', unit: 'mL' }, { id: 'bloom_b', name: 'Cocobloom B', type: 'base', unit: 'mL' },
        { id: 'budlink', name: 'Budlink (silica, Part C)', type: 'additive', unit: 'mL' }, { id: 'nitro_k', name: 'Nitro-K', type: 'additive', unit: 'mL' }, { id: 'pk_top_up', name: 'PK Top Up', type: 'additive', unit: 'mL' },
        { id: 'omegazyme', name: 'Omegazyme', type: 'additive', unit: 'mL' }, { id: 'humiboosta', name: 'Humiboosta', type: 'additive', unit: 'mL' }, { id: 'sea', name: 'Sea Essentials', type: 'additive', unit: 'mL' },
      ],
      weeks: [
        { label: 'Seedlings / cuttings', stage: 'seedling', ec: '0.8', d: [1.5, 1.5, 0, 0, 1, 0, 0, 1.5, 0, 0] },
        { label: 'Week 1', stage: 'veg', ec: '1.2', d: [2, 2, 0, 0, 2, 0.5, 0, 2, 0.5, 0] },
        { label: 'Week 2', stage: 'veg', ec: '1.8', d: [2.5, 2.5, 0, 0, 2.5, 1, 0, 2, 1, 0] },
        { label: 'Week 3', stage: 'veg', ec: '2.1', d: [3, 3, 0, 0, 3, 1.5, 0, 2.5, 1, 0] },
        { label: 'Week 4', stage: 'veg', ec: '2.2', d: [3, 3, 0, 0, 3, 2, 0, 3, 1, 1] },
        { label: 'Week 5', stage: 'stretch', ec: '2.2', d: [2, 2, 1, 1, 3, 1, 0.5, 1, 1.5, 1], note: 'Transition: Cocogrow tapers, Cocobloom ramps.' },
        { label: 'Week 6', stage: 'stretch', ec: '2.2', d: [1, 1, 2, 2, 3, 0, 1, 0, 1.5, 1.5], note: 'Transition: both bases fed.' },
        { label: 'Week 7', stage: 'stretch', ec: '2.2', d: [0, 0, 3, 3, 3, 0, 1.5, 0, 1.5, 1.5] },
        { label: 'Week 8', stage: 'bulk', ec: '2.1', d: [0, 0, 3, 3, 3, 0, 2, 0, 1, 2] },
        { label: 'Week 9', stage: 'bulk', ec: '2.1', d: [0, 0, 3, 3, 3, 0, 3, 0, 1, 2] },
        { label: 'Week 10', stage: 'bulk', ec: '2.1', d: [0, 0, 3, 3, 2.5, 0, 3, 0, 1, 3] },
        { label: 'Week 11', stage: 'ripen', ec: '1.8', d: [0, 0, 3, 3, 2.5, 0, 2, 0, 0, 3] },
        { label: 'Week 12', stage: 'ripen', ec: '1.8', d: [0, 0, 3, 3, 2.5, 0, 1, 0, 0, 2] },
      ],
    },
    {
      id: 'nutrifield_coco', brand: 'Nutrifield', name: 'Nutrifield Coco 2-Part — full range', ph: 'not printed; Nutrifield says adjust pH last', ecIncludesSource: true,
      source: 'Nutrifield 2-Part full-range feed chart (Coco A&B + Signature + Bio additives), charts issued 14 Sep 2026, matched to the data block in Nutrifield’s own feed calculator and both print charts. mL per litre. Target EC is the final tank reading. A High Output chart (EC to 3.0, Coco A/B to 5 mL/L) also exists.',
      note: 'Nutrifield’s order is the reverse of most: shake the bottles, additives first at their dose, then Coco A and Coco B up to the target EC, pH last. On RO water only, Calcium Magnesium 1.25 mL/L goes in first. Micro Thrive goes straight into the substrate weekly (no mL printed) and needs dechlorinated water. Fulife can replace Cargo Boost at the Fulife rate. No flush week printed.',
      products: [
        { id: 'root_nectar', name: 'Root Nectar', type: 'additive', unit: 'mL' }, { id: 'pk_heavy', name: 'PK Heavy', type: 'additive', unit: 'mL' }, { id: 'crystalic', name: 'Crystalic', type: 'additive', unit: 'mL' },
        { id: 'veg_ignitor', name: 'Veg Ignitor', type: 'additive', unit: 'mL' }, { id: 'cargo_boost', name: 'Cargo Boost', type: 'additive', unit: 'mL' }, { id: 'bud_burst', name: 'Bud Burst', type: 'additive', unit: 'mL' },
        { id: 'coco_a', name: 'Coco A', type: 'base', unit: 'mL', note: 'to target EC' }, { id: 'coco_b', name: 'Coco B', type: 'base', unit: 'mL', note: 'to target EC' },
      ],
      weeks: [
        { label: 'Established seedlings', stage: 'seedling', ec: '1.1', d: [1, 0, 0, 0, 0, 0, 1.5, 1.5] },
        { label: 'Veg 1', stage: 'veg', ec: '1.6', d: [1, 0, 0, 0.2, 1, 0, 2.5, 2.5] },
        { label: 'Veg 2', stage: 'veg', ec: '1.6', d: [1, 0, 0, 0.3, 1, 0, 2.5, 2.5] },
        { label: 'Veg 3–4', stage: 'veg', ec: '1.8', d: [1, 0, 0, 0.5, 1, 0, 3, 3], note: 'Repeat week 4 for a longer veg.' },
        { label: 'Flower 1', stage: 'stretch', ec: '1.8', d: [1, 0, 0, 0.7, 2, 0, 2.5, 2.5] },
        { label: 'Flower 2', stage: 'stretch', ec: '1.8', d: [1, 0, 2, 0, 2, 2, 2.5, 2.5], note: 'Crystalic and Bud Burst start.' },
        { label: 'Flower 3', stage: 'stretch', ec: '2.0', d: [1, 0.5, 2, 0, 2, 3, 3, 3], note: 'PK Heavy starts.' },
        { label: 'Flower 4', stage: 'bulk', ec: '2.0', d: [1, 0.5, 2, 0, 2, 3, 3, 3] },
        { label: 'Flower 5', stage: 'bulk', ec: '2.2', d: [0.5, 0.5, 2, 0, 2, 3, 3.5, 3.5], note: 'Peak EC.' },
        { label: 'Flower 6', stage: 'bulk', ec: '2.0', d: [0.5, 0.5, 2, 0, 1.5, 4, 3, 3] },
        { label: 'Flower 7', stage: 'ripen', ec: '1.8', d: [0.5, 0, 2, 0, 1.5, 3, 3, 3] },
        { label: 'Flower 8', stage: 'ripen', ec: '1.6', d: [0.5, 0, 2, 0, 1.5, 2, 2.5, 2.5], note: 'Repeat until ripe if needed.' },
      ],
    },
    {
      id: 'hg_cocos', brand: 'House & Garden', name: 'House & Garden Cocos', ph: '5.5–6.5; mix to 5.8–6.0', ecIncludesSource: false,
      source: 'House & Garden Australia Cocos/Hydro Nutrient Feed Guide (house-garden.com.au Classic chart, matching the 2016 print and the Pro guide), printed in mL per litre of each part with EC on the 700 ppm scale, calculated on RO water. Shooting Powder printed as sachets per 100 L; 65 g sachet. The Pro guide adds Algen Extract 1, Magnesium 0.5 and Nitrogen 0.25–1 mL/L.',
      note: 'Water, Cocos A, mix, let it stand, Cocos B, mix, let it stand, then pH, then the additives one at a time (Roots Excelurator goes in after the base). Drip Clean every feed. Shooting Powder or Top Shooter, never both, and it goes in last: get the tank to EC 1.2 and pH 5.8 first, dissolve the powder in a small bucket, add it, and don’t touch pH again unless it passes 6.5. Flush weekly while on either booster. Magic Green is foliar only.',
      products: [
        { id: 'cocos_a', name: 'Cocos A', type: 'base', unit: 'mL' }, { id: 'cocos_b', name: 'Cocos B', type: 'base', unit: 'mL' },
        { id: 'drip_clean', name: 'Drip Clean', type: 'additive', unit: 'mL' }, { id: 'roots', name: 'Roots Excelurator', type: 'additive', unit: 'mL', note: 'after the base' },
        { id: 'amino', name: 'Amino Treatment', type: 'additive', unit: 'mL' }, { id: 'multizyme', name: 'Multizyme', type: 'additive', unit: 'mL' },
        { id: 'bud_xl', name: 'Bud XL', type: 'additive', unit: 'mL' }, { id: 'top_booster', name: 'Top Booster', type: 'additive', unit: 'mL' },
        { id: 'shooting_powder', name: 'Shooting Powder', type: 'additive', unit: 'g', note: 'OR Top Shooter; last in' }, { id: 'top_shooter', name: 'Top Shooter', type: 'additive', unit: 'mL', note: 'OR Shooting Powder; last in' },
      ],
      weeks: [
        { label: 'Growth wk 1', stage: 'seedling', ec: '1.2', d: [1.5, 1.5, 0.1, 0.3, 0.2, 0, 0, 0, 0, 0] },
        { label: 'Growth wk 2', stage: 'veg', ec: '1.4–1.6', d: [2, 2, 0.1, 0.3, 0.25, 1, 0, 0, 0, 0] },
        { label: 'Growth wk 3', stage: 'veg', ec: '1.6–1.8', d: [2.5, 2.5, 0.1, 0.3, 0.35, 1, 0, 0, 0, 0] },
        { label: 'Growth wk 4', stage: 'veg', ec: '1.8', d: [2.75, 2.75, 0.1, 0.3, 0.5, 1, 0, 0, 0, 0], note: 'Repeat for a longer veg.' },
        { label: 'Flower wk 1', stage: 'stretch', ec: '1.8', d: [2.75, 2.75, 0.1, 0.3, 1, 1, 0, 0, 0, 0] },
        { label: 'Flower wk 2', stage: 'stretch', ec: '2.0', d: [3, 3, 0.1, 0.3, 1, 1, 0, 0, 0, 0], note: 'Last Roots Excelurator week of the first run.' },
        { label: 'Flower wk 3', stage: 'stretch', ec: '2.0', d: [3, 3, 0.1, 0, 1, 1, 0, 0, 0, 0] },
        { label: 'Flower wk 4', stage: 'bulk', ec: '2.0', d: [3, 3, 0.1, 0, 1, 1, 1, 0, 0, 0], note: 'Bud XL starts; last Amino week.' },
        { label: 'Flower wk 5', stage: 'bulk', ec: '2.0', d: [3, 3, 0.1, 0, 0, 1, 1, 1.5, 0, 0], note: 'Top Booster this week only. Big leaves yellowing afterwards is normal.' },
        { label: 'Flower wk 6', stage: 'ripen', ec: '1.2', d: [1.5, 1.5, 0.1, 0.3, 0, 1, 1, 0, 0.65, 0.5], note: 'Base drops to 1.5. Shooting Powder 1 sachet per 100 L (0.65 g/L) or Top Shooter 0.5 mL/L, not both. EC 1.2 is before the booster goes in.' },
        { label: 'Flower wk 7–8', stage: 'ripen', ec: '1.2', d: [1.5, 1.5, 0.1, 0.3, 0, 1, 1, 0, 1.3, 1], note: 'Shooting Powder 2 sachets per 100 L (1.3 g/L) or Top Shooter 1 mL/L, not both.' },
        { label: 'Flush', stage: 'flush', ec: '', d: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0], note: 'Plain pH-adjusted water, 3–5 days before harvest.' },
      ],
    },
  ];

  // Which chart week the calendar lands on, per line, one token per week in order:
  // s = seedling column, v1-2 / v3+ = veg weeks, f4 / f5-6 / f8+ = flower weeks, fl = flush, - = never auto-picked.
  const WEEK_MAP = {
    mills_reg: ['s', 'v1-2', 'v3+', 'f1', 'f2', 'f3', 'f4', 'f5-6', 'f7-8', 'f9+'],
    mills_hc: ['s', 'v1-2', 'v3+', 'f1', 'f2', 'f3', 'f4', 'f5-6', 'f7-8', 'f9+'],
    athena_blended: ['-', 's', 'v1+', 'f1-2', 'f3', 'f4', 'f5', 'f6', 'f7', 'f8-9', 'fl'],
    athena_pro: ['s', 'v1+', 'f1-3', 'f4-6', 'f7', 'f8-9', 'fl'],
    cyco_basic: ['s', 'v1', 'v2', 'v3+', 'f1-3', 'f4', 'f5-6', 'f7', 'f8', 'fl'],
    cyco_advanced: ['s', 'v1', 'v2+', 'f1-3', 'f4', 'f5-6', 'f7', 'f8', 'fl'],
    an_sensi_coco_base: ['s', 'v1', 'v2', 'v3+', 'f1-3', 'f4-6', 'f7', 'fl'],
    an_sensi_coco_topshelf: ['s', 'v1', 'v2', 'v3+', 'f1', 'f2', 'f3', 'f4-5', 'f6', 'f7', 'fl'],
    canna_coco: ['s', 'v1+', 'f1-2', 'f3', 'f4-5', 'f6', 'f7', 'f8', 'fl'],
    gh_flora_6part: ['s', 'v1', 'v2', 'v3+', 'f1-2', 'f3-5', 'f6-7', 'f8', 'fl'],
    gh_flora_3part: ['s', 'v1', 'v2', 'v3+', 'f1-2', 'f3-5', 'f6-7', 'f8', 'fl'],
    hygen_coco: ['s', 'v1', 'v2', 'v3', 'v4+', 'f1', 'f2', 'f3', 'f4', 'f5', 'f6', 'f7', 'f8+'],
    nutrifield_coco: ['s', 'v1', 'v2', 'v3+', 'f1', 'f2', 'f3', 'f4', 'f5', 'f6', 'f7', 'f8+'],
    hg_cocos: ['s', 'v1', 'v2', 'v3+', 'f1', 'f2', 'f3', 'f4', 'f5', 'f6', 'f7-8', 'fl'],
  };

  // ---------- State ----------
  const state = { config: { ...DEFAULT_CONFIG }, targets: {}, log: [], run: null, runs: [], tab: 'today', range: 14, vpdMode: 'on', editing: null, readOnly: false };
  let db = null, mode = 'connecting', setupDirty = false, targetDirty = false;

  function targetsFor(stage) { return Object.assign({}, DEFAULT_TARGETS[stage], state.targets[stage] || {}); }
  function fcRef() { const v = state.config.fc[state.config.refPot]; return (v === null || v === undefined) ? { v: 60, assumed: true } : { v, assumed: false }; }
  function flowRef() { const v = state.config.flow[state.config.refPot]; return (v === null || v === undefined || v <= 0) ? { v: 67, assumed: true } : { v, assumed: false }; }
  function photoperiod(stage) { return state.config.photo || STAGE_META[stage].photoperiod; }
  function toMin(t) { const m = /^(\d{1,2}):(\d{2})$/.exec(t || ''); return m ? (+m[1]) * 60 + (+m[2]) : 360; }
  function hhmm(min) { min = ((Math.round(min) % 1440) + 1440) % 1440; return String(Math.floor(min / 60)).padStart(2, '0') + ':' + String(min % 60).padStart(2, '0'); }
  function svp(t) { return 0.6108 * Math.exp((17.27 * t) / (t + 237.3)); }
  function vpd(t, rh, leafOff) { if (t === null || rh === null) return null; return Math.max(0, svp(t + leafOff) - svp(t) * rh / 100); }
  function band(v, b) { if (v === null || v === undefined || !b) return 'none'; if (v < b[0] - 1e-9) return 'low'; if (v > b[1] + 1e-9) return 'high'; return 'ok'; }
  const STATUS_WORD = { ok: 'in band', low: 'low', high: 'high', bad: 'out', none: '' };

  // ---------- Run calendar ----------
  const RUN_DEFAULT = { name: '', strain: '', startDate: '', vegDate: '', flipDate: '', harvestDate: '', seedlingWeeks: 2, stretchEnd: 3, bulkEnd: 6, flowerWeeks: 9, autoStage: false, notes: '' };
  function pISO(s) { const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(s || ''); return m ? new Date(+m[1], +m[2] - 1, +m[3], 12) : null; }
  function toISO(d) { return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); }
  function addD(d, n) { const x = new Date(d); x.setDate(x.getDate() + n); return x; }
  function dDiff(a, b) { return Math.round((b - a) / 86400000); }
  function shortD(d) { return d.toLocaleDateString('en-AU', { day: 'numeric', month: 'short' }); }
  function todayD() { return pISO(todayISO()); }
  function calendar(run) {
    if (!run || !run.startDate) return null;
    const d0 = pISO(run.startDate); if (!d0) return null;
    const t = todayD();
    const sw = Math.max(0, +run.seedlingWeeks || 0), se = Math.max(1, +run.stretchEnd || 3), be = Math.max(se, +run.bulkEnd || 6), fw = Math.max(be, +run.flowerWeeks || 9);
    let vegStart = pISO(run.vegDate) || addD(d0, sw * 7); if (vegStart < d0) vegStart = d0;
    const flip = pISO(run.flipDate); if (flip && flip < vegStart) vegStart = flip;
    const harvest = pISO(run.harvestDate);
    const expected = flip ? addD(flip, fw * 7) : null;
    const c = { run, d0, vegStart, flip, harvest, expected, se, be, fw, day: dDiff(d0, t) + 1, segments: [] };
    c.segments.push({ stage: 'seedling', from: d0, to: addD(vegStart, -1) });
    c.segments.push({ stage: 'veg', from: vegStart, to: flip ? addD(flip, -1) : null });
    if (flip) {
      c.segments.push({ stage: 'stretch', from: flip, to: addD(flip, se * 7 - 1) });
      c.segments.push({ stage: 'bulk', from: addD(flip, se * 7), to: addD(flip, be * 7 - 1) });
      c.segments.push({ stage: 'ripen', from: addD(flip, be * 7), to: addD(flip, fw * 7 - 1) });
    }
    if (c.day < 1) { c.phase = 'pre'; c.stage = 'seedling'; return c; }
    if (harvest && t >= harvest) { c.phase = 'done'; c.stage = null; return c; }
    if (flip && t >= flip) {
      const n = dDiff(flip, t); c.phase = 'flower'; c.week = Math.floor(n / 7) + 1; c.wday = n % 7 + 1;
      c.stage = c.week <= se ? 'stretch' : c.week <= be ? 'bulk' : 'ripen'; c.over = c.week > fw;
      c.next = c.week <= se ? { stage: 'bulk', on: addD(flip, se * 7) } : c.week <= be ? { stage: 'ripen', on: addD(flip, be * 7) } : { stage: 'harvest', on: expected };
      return c;
    }
    if (t >= vegStart) { const n = dDiff(vegStart, t); c.phase = 'veg'; c.week = Math.floor(n / 7) + 1; c.wday = n % 7 + 1; c.stage = 'veg'; c.next = { stage: 'flip', on: null }; return c; }
    const n = dDiff(d0, t); c.phase = 'seedling'; c.week = Math.floor(n / 7) + 1; c.wday = n % 7 + 1; c.stage = 'seedling'; c.next = { stage: 'veg', on: vegStart }; return c;
  }
  function calLabel(c) {
    if (!c) return '';
    if (c.phase === 'pre') return 'Starts ' + fmtDate(toISO(c.d0));
    if (c.phase === 'done') return 'Harvested ' + fmtDate(toISO(c.harvest));
    const ph = c.phase === 'flower' ? 'Flower' : c.phase === 'veg' ? 'Veg' : 'Seedling';
    return 'Day ' + c.day + ' · ' + ph + ' wk ' + c.week + (c.phase === 'flower' ? ' of ' + c.fw : '') + ', day ' + c.wday;
  }
  function untilNext(c) {
    if (!c || !c.next || c.phase === 'done' || c.phase === 'pre') return '';
    if (!c.next.on) return c.next.stage === 'flip' ? 'not flipped yet' : '';
    const n = dDiff(todayD(), c.next.on), what = c.next.stage === 'harvest' ? 'harvest' : STAGE_META[c.next.stage].name.toLowerCase();
    return n <= 0 ? what + ' starts today' : n === 1 ? what + ' tomorrow' : n + ' days until ' + what;
  }
  function parseTok(tok) {
    if (tok === 's' || tok === 'fl' || tok === '-') return { k: tok };
    const m = /^([vf])(\d+)(?:-(\d+)|(\+))?$/.exec(tok); return m ? { k: m[1], a: +m[2], b: m[4] ? 99 : (m[3] ? +m[3] : +m[2]) } : { k: '-' };
  }
  function calendarWeekIndex(line, c) {
    const map = WEEK_MAP[line.id]; if (!map || !c || c.phase === 'pre') return -1;
    const toks = map.map(parseTok);
    const last = (k) => { let j = -1; toks.forEach((t, i) => { if (t.k === k) j = i; }); return j; };
    if (c.phase === 'seedling') return toks.findIndex((t) => t.k === 's');
    if (c.phase === 'veg') { const i = toks.findIndex((t) => t.k === 'v' && c.week >= t.a && c.week <= t.b); return i >= 0 ? i : last('v'); }
    if (c.phase === 'flower') {
      if (c.over) { const f = toks.findIndex((t) => t.k === 'fl'); if (f >= 0) return f; }
      const i = toks.findIndex((t) => t.k === 'f' && c.week >= t.a && c.week <= t.b); return i >= 0 ? i : last('f');
    }
    const f = toks.findIndex((t) => t.k === 'fl'); return f >= 0 ? f : last('f');
  }

  // ---------- Storage ----------
  const LS = 'steering-set-points';
  function readLocal() { try { return JSON.parse(localStorage.getItem(LS) || 'null') || {}; } catch (e) { return {}; } }
  function writeLocal(d) { const s = JSON.stringify(d); try { localStorage.setItem(LS, s); } catch (e) {} window.sspSave(LS, s); }
  function setMode(m) { mode = m; const el = $('sync'); el.dataset.mode = m === 'connecting' ? '' : m; el.textContent = m === 'shared' ? 'Shared · live' : m === 'local' ? 'This device only' : m === 'readonly' ? 'Shared · read-only' : 'Connecting…'; }

  async function saveConfig(cfg) {
    state.config = cfg;
    if (db) { await db.doc('settings/config').set(cfg); } else { const d = readLocal(); d.config = cfg; writeLocal(d); }
  }
  async function saveTargets(t) {
    state.targets = t;
    if (db) { await db.doc('settings/targets').set({ stages: t }); } else { const d = readLocal(); d.targets = t; writeLocal(d); }
  }
  async function saveRun(r) {
    state.run = r;
    if (db) { await db.doc('settings/run').set(r); } else { const d = readLocal(); d.run = r; writeLocal(d); }
  }
  async function archiveRun(a) {
    let id = a.startDate || 'run'; if ((state.runs || []).some((x) => x.id === id)) id = id + '-' + Date.now().toString(36);
    if (db) { await db.collection('runs').doc(id).set(a); await db.doc('settings/run').delete(); }
    else { const d = readLocal(); d.runs = (d.runs || []).concat([Object.assign({ id }, a)]); d.run = null; writeLocal(d); state.runs = d.runs; }
    state.run = null;
  }
  async function saveEntry(e) {
    if (db) { await db.collection('log').doc(e.id).set(e); }
    else { const d = readLocal(); d.log = (d.log || []).filter((x) => x.id !== e.id).concat([e]); writeLocal(d); state.log = d.log; renderLog(); renderTrends(); }
  }
  async function deleteEntry(id) {
    if (db) { await db.collection('log').doc(id).delete(); }
    else { const d = readLocal(); d.log = (d.log || []).filter((x) => x.id !== id); writeLocal(d); state.log = d.log; renderLog(); renderTrends(); }
  }
  function handleWriteError(err, toast) {
    const code = err && err.code;
    if (code === 'invalid_argument' && db) { state.readOnly = true; setMode('readonly'); toast.textContent = 'You have view access only; nothing was saved.'; }
    else if (code === 'quota_exceeded') { toast.textContent = 'Storage is full. Delete old entries to save new ones.'; }
    else { toast.textContent = 'Could not save. Try again in a moment.'; }
  }

  async function initStore() {
    try { db = (window.claude && window.claude.use) ? await window.claude.use('db') : null; } catch (e) { db = null; }
    if (db) {
      setMode('shared');
      db.doc('settings/config').onSnapshot((s) => { if (s.exists) renderAllWith(Object.assign({}, DEFAULT_CONFIG, s.data())); cfgLoaded = true; if (!setupDirty) fillSetup(); applyAutoStage(); renderAll(); }, () => {});
      db.doc('settings/targets').onSnapshot((s) => { state.targets = (s.exists && s.data().stages) || {}; if (!targetDirty) fillTargets(); renderAll(); }, () => {});
      db.doc('settings/run').onSnapshot((s) => { state.run = s.exists ? Object.assign({}, RUN_DEFAULT, s.data()) : null; runLoaded = true; if (!runDirty) fillRunForm(); applyAutoStage(); pickWeek(); fillMixerWeeks(); renderAll(); }, () => {});
      db.collection('runs').limit(100).onSnapshot((q) => { state.runs = q.docs.map((d) => Object.assign({ id: d.id }, d.data())); renderGarden(); }, () => {});
      db.collection('log').limit(1000).onSnapshot((q) => { state.log = q.docs.map((d) => Object.assign({ id: d.id }, d.data())); renderLog(); renderTrends(); }, () => {});
    } else {
      setMode('local');
      const d = readLocal();
      if (d.config) state.config = Object.assign({}, DEFAULT_CONFIG, d.config);
      if (d.targets) state.targets = d.targets;
      state.log = d.log || [];
      state.run = d.run ? Object.assign({}, RUN_DEFAULT, d.run) : null; state.runs = d.runs || [];
      cfgLoaded = runLoaded = true;
      fillSetup(); fillTargets(); fillRunForm(); applyAutoStage(); $('l-stage').value = state.config.stage; pickWeek(); fillMixerWeeks(); renderAll();
    }
  }
  // ---------- Scan a reading (camera / screenshot → Claude → form) ----------
  const scan = { files: [], urls: [], sample: null, limits: null, ctl: null, found: null, choice: {} };
  async function initScan() {
    try { scan.sample = (window.claude && window.claude.use) ? await window.claude.use('sample') : null; } catch (e) { scan.sample = null; }
    if (!scan.sample) return;
    try { scan.limits = await scan.sample.limits(); } catch (e) { scan.limits = null; }
    if (!scan.limits || !scan.limits.images) return;
    const acc = scan.limits.images.mediaTypes && scan.limits.images.mediaTypes.length ? scan.limits.images.mediaTypes.join(',') : 'image/*';
    $('sc-pick').accept = acc; $('sc-cam').accept = acc;
    $('scancard').hidden = false;
  }
  function scanHide() { $('scancard').hidden = true; }
  async function shrink(file) {
    // Downsize on the page so a 12 MP photo doesn't have to leave the phone at full size; the platform resizes again anyway.
    try {
      const bmp = await createImageBitmap(file); const max = 1600, r = Math.min(1, max / Math.max(bmp.width, bmp.height));
      if (r === 1 && file.size < 2500000) { bmp.close && bmp.close(); return file; }
      const c = document.createElement('canvas'); c.width = Math.round(bmp.width * r); c.height = Math.round(bmp.height * r);
      c.getContext('2d').drawImage(bmp, 0, 0, c.width, c.height); bmp.close && bmp.close();
      const blob = await new Promise((res) => c.toBlob(res, 'image/jpeg', 0.88));
      return blob || file;
    } catch (e) { return file; }
  }
  function renderThumbs() {
    const box = $('sc-thumbs'); box.innerHTML = '';
    scan.urls.forEach((u, i) => { const d = document.createElement('div'); d.className = 'thumb'; const im = document.createElement('img'); im.src = u; im.alt = 'image ' + (i + 1); const b = document.createElement('button'); b.type = 'button'; b.textContent = '×'; b.setAttribute('aria-label', 'Remove image ' + (i + 1)); b.addEventListener('click', () => removeImg(i)); d.append(im, b); box.appendChild(d); });
    const n = scan.files.length, max = scan.limits && scan.limits.images ? scan.limits.images.maxCount : 4;
    $('sc-count').textContent = n ? n + ' of ' + max : ''; $('sc-act').hidden = !n;
  }
  function removeImg(i) { try { URL.revokeObjectURL(scan.urls[i]); } catch (e) {} scan.files.splice(i, 1); scan.urls.splice(i, 1); renderThumbs(); }
  function clearImgs() { scan.urls.forEach((u) => { try { URL.revokeObjectURL(u); } catch (e) {} }); scan.files = []; scan.urls = []; renderThumbs(); $('sc-found').hidden = true; $('sc-found').innerHTML = ''; scan.found = null; }
  async function addFiles(list) {
    const max = scan.limits && scan.limits.images ? scan.limits.images.maxCount : 4, toast = $('sc-toast'); toast.textContent = '';
    for (const f of Array.from(list || [])) {
      if (scan.files.length >= max) { toast.textContent = 'Up to ' + max + ' images per read.'; break; }
      if (!/^image\//.test(f.type)) { toast.textContent = 'That file isn’t an image.'; continue; }
      const blob = await shrink(f); scan.files.push(blob); scan.urls.push(URL.createObjectURL(blob));
    }
    renderThumbs();
  }
  $('sc-cam').addEventListener('change', (e) => { addFiles(e.target.files); e.target.value = ''; });
  $('sc-pick').addEventListener('change', (e) => { addFiles(e.target.files); e.target.value = ''; });
  $('sc-clear').addEventListener('click', clearImgs);
  $('sc-stop').addEventListener('click', () => { if (scan.ctl) scan.ctl.abort(); });

  function scanPrompt() {
    const cfg = state.config, on = toMin(cfg.lightsOn), hrs = photoperiod(cfg.stage);
    return [
      'You are reading grow-room instrument photos for a coco drain-to-waste log. Read ONLY what is visible; never guess a number that is not shown. Reply with one JSON object and nothing else.',
      '',
      'What the images may be:',
      '- A Spider Farmer GGS controller home screen: tiles such as Temperature (air, °C), Humidity (RH %), VPD (kPa), PPFD, "Soil Temperature" (°C), "WC" (substrate water content %), "Soil EC" (mS/cm). A clock and date may be shown at the top.',
      '- A GGS "Soil Sensor" list: one row per sensor with a 4-character ID (e.g. 1A2B), temperature °C, WC %, EC mS/cm.',
      '- A GGS "Sensor Settings" or "Sensor Calibration" screen: its Soil Temperature / WC / Soil EC values are calibration OFFSETS, not readings. Report them under offsets and nowhere else.',
      '- A handheld EC/pH pen: the top large number is EC in mS/cm (if it reads over 20 it is ppm: divide by 700 and say so in notes), the lower number is pH. A pen may show only one of the two.',
      '- A phone screenshot of a grow app (GrowHub, Spider Farmer app) showing temperature, humidity, VPD, soil values, or an irrigation summary (shots, litres, runoff).',
      '- Anything else: describe it in notes and leave numbers null.',
      '',
      'Return exactly this shape (numbers or null; strings or null):',
      '{"kind":"controller|sensor_list|offsets|pen|app|other","clock":"HH:MM or null","sensors":[{"id":"1A2B","wc":50.0,"ec":0.50,"temp":22.0}],"air":{"temp":null,"rh":null,"vpd":null},"pen":{"ec":2.00,"ph":6.00},"irrigation":{"shots":null,"litres":null,"runoffPct":null},"offsets":{"temp":null,"wc":null,"ec":null},"notes":"one short sentence on what the images show and anything odd","confidence":"high|medium|low"}',
      '',
      'Rules: a single controller WC/Soil EC/Soil Temperature tile is one sensor with id null. Keep units as printed (°C, %, mS/cm, kPa). If two images show the same instrument, prefer the clearer one and say so. Do not invent a pen reading from a controller screen or vice versa.',
      '',
      'Context for your notes only (do not change the numbers): lights on at ' + hhmm(on) + ' for ' + hrs + ' h; current stage ' + STAGE_META[cfg.stage].name + '.',
    ].join('\n');
  }
  function withinDay(minOfDay) { const on = toMin(state.config.lightsOn), off = on + photoperiod(state.config.stage) * 60; const m = ((minOfDay - on) % 1440 + 1440) % 1440; return m < (off - on); }
  function nowMin() { const d = new Date(); return d.getHours() * 60 + d.getMinutes(); }
  function clockMin(s) { const m = /^(\d{1,2}):(\d{2})$/.exec(s || ''); return m ? (+m[1]) * 60 + (+m[2]) : null; }

  $('sc-read').addEventListener('click', async () => {
    if (!scan.sample || !scan.files.length) return;
    const btn = $('sc-read'), toast = $('sc-toast'), stop = $('sc-stop');
    btn.disabled = true; stop.hidden = false; toast.textContent = 'Reading… (first time, Claude asks you to allow it)';
    scan.ctl = new AbortController();
    try {
      const r = await scan.sample.json(scanPrompt(), { images: scan.files, signal: scan.ctl.signal, modelTier: 'default', cache: false });
      scan.found = (r && typeof r === 'object') ? r : null;
      if (!scan.found) { toast.textContent = 'Nothing readable came back. Try a sharper photo.'; }
      else { toast.textContent = ''; scan.choice = {}; applyFound(); }
    } catch (e) {
      const c = e && e.code;
      if (c === 'cancelled') toast.textContent = 'Stopped.';
      else if (c === 'not_granted' || c === 'sampling_disabled' || c === 'not_declared' || c === 'capability_disabled' || c === 'capability_removed') { toast.textContent = ''; scanHide(); }
      else if (c === 'images_unavailable') { toast.textContent = 'This view can’t send images to Claude.'; scanHide(); }
      else if (c === 'image_rejected') toast.textContent = 'An image was refused (type or size). Try another.';
      else if (c === 'rate_limited') toast.textContent = 'Claude is busy or you’ve hit your usage limit. Try again in a bit.';
      else if (c === 'invalid_json' || c === 'empty_completion') toast.textContent = 'Couldn’t read numbers off that. Try a closer, straighter shot.';
      else if (c === 'session_expired') toast.textContent = 'Sign in again, then retry.';
      else if (c === 'refused') toast.textContent = 'Claude declined that image.';
      else toast.textContent = 'Reading failed. Try again.';
    }
    btn.disabled = false; stop.hidden = true; scan.ctl = null;
  });

  // Decide where each found number goes, show the decisions, fill the form.
  function applyFound() {
    const f = scan.found, box = $('sc-found'); box.innerHTML = ''; box.hidden = false;
    const rows = [];
    const setField = (k, v) => { if (v === null || v === undefined || !Number.isFinite(+v)) return; const el = $('l-' + k); el.value = +v; el.classList.add('filled'); };
    LOG_FIELDS.forEach((k) => $('l-' + k).classList.remove('filled'));
    const row = (label, html) => { const d = document.createElement('div'); d.className = 'fl'; d.innerHTML = '<span class="chip ok">' + esc(label) + '</span>' + html; rows.push(d); };
    if (f.kind === 'offsets' || (f.offsets && (f.offsets.wc !== null && f.offsets.wc !== undefined))) {
      row('Calibration screen', '<span>Offsets, not readings: WC ' + esc(fmt(f.offsets && f.offsets.wc, 1)) + ', temp ' + esc(fmt(f.offsets && f.offsets.temp, 1)) + ', EC ' + esc(fmt(f.offsets && f.offsets.ec, 2)) + '. Nothing logged from it' + ((f.offsets && +f.offsets.wc) ? '; WC offset should be 0.' : '.') + '</span>');
    }
    // Sensors: pick one (reference pot first), or average when they agree
    const sensors = Array.isArray(f.sensors) ? f.sensors.filter((s) => s && Number.isFinite(+s.wc)) : [];
    if (sensors.length) {
      let pickIdx = scan.choice.sensor;
      if (pickIdx === undefined) { pickIdx = sensors.length > 1 && Math.abs(+sensors[0].wc - +sensors[1].wc) <= 3 ? 'avg' : 0; scan.choice.sensor = pickIdx; }
      const chosen = pickIdx === 'avg' ? { wc: sensors.reduce((a, s) => a + +s.wc, 0) / sensors.length, ec: sensors.every((s) => Number.isFinite(+s.ec)) ? sensors.reduce((a, s) => a + +s.ec, 0) / sensors.length : null, temp: sensors.every((s) => Number.isFinite(+s.temp)) ? sensors.reduce((a, s) => a + +s.temp, 0) / sensors.length : null } : sensors[pickIdx];
      // VWC slot: lights-on reading if within 2 h after lights-on (by the screen clock, else now), otherwise "after P1"
      let slot = scan.choice.slot;
      if (!slot) { const t = clockMin(f.clock) ?? nowMin(); const on = toMin(state.config.lightsOn); const since = ((t - on) % 1440 + 1440) % 1440; slot = since <= 120 ? 'vwcLo' : 'vwcHi'; scan.choice.slot = slot; }
      let h = '';
      if (sensors.length > 1) { h += '<span class="sw" data-k="sensor">' + sensors.map((s, i) => '<button type="button" data-v="' + i + '" aria-pressed="' + String(pickIdx === i) + '">' + esc(s.id || 'sensor ' + (i + 1)) + ' ' + esc(fmt(+s.wc, 1)) + '%</button>').join('') + '<button type="button" data-v="avg" aria-pressed="' + String(pickIdx === 'avg') + '">average</button></span>'; }
      else h += '<span>' + esc(sensors[0].id ? sensors[0].id + ' ' : '') + esc(fmt(+sensors[0].wc, 1)) + '%' + (Number.isFinite(+sensors[0].ec) ? ' · ' + esc(fmt(+sensors[0].ec, 2)) + ' mS/cm' : '') + (Number.isFinite(+sensors[0].temp) ? ' · ' + esc(fmt(+sensors[0].temp, 1)) + ' °C' : '') + '</span>';
      h += '<span class="sw" data-k="slot"><button type="button" data-v="vwcLo" aria-pressed="' + String(slot === 'vwcLo') + '">VWC at lights-on</button><button type="button" data-v="vwcHi" aria-pressed="' + String(slot === 'vwcHi') + '">VWC after P1</button></span>';
      row('Substrate', h);
      setField(slot, Math.round(+chosen.wc * 10) / 10);
      if (Number.isFinite(+chosen.temp)) setField('subT', Math.round(+chosen.temp * 10) / 10);
      if (sensors.length > 1) { const spread = Math.max(...sensors.map((s) => +s.wc)) - Math.min(...sensors.map((s) => +s.wc)); if (spread > 3) row('Note', '<span>Sensors are ' + esc(fmt(spread, 1)) + ' points apart. One may be outside the wetted zone; log the one you trust, not the average.</span>'); }
    }
    // Pen
    if (f.pen && (Number.isFinite(+f.pen.ec) || Number.isFinite(+f.pen.ph))) {
      let target = scan.choice.pen; if (!target) { target = 'runoff'; scan.choice.pen = target; }
      let h = '<span>' + (Number.isFinite(+f.pen.ec) ? 'EC ' + esc(fmt(+f.pen.ec, 2)) : '') + (Number.isFinite(+f.pen.ph) ? (Number.isFinite(+f.pen.ec) ? ' · ' : '') + 'pH ' + esc(fmt(+f.pen.ph, 2)) : '') + '</span>';
      h += '<span class="sw" data-k="pen"><button type="button" data-v="runoff" aria-pressed="' + String(target === 'runoff') + '">Runoff</button><button type="button" data-v="tank" aria-pressed="' + String(target === 'tank') + '">Tank</button></span>';
      row('Pen', h);
      if (Number.isFinite(+f.pen.ec)) setField(target === 'tank' ? 'tankEC' : 'runoffEC', +f.pen.ec);
      if (Number.isFinite(+f.pen.ph)) setField(target === 'tank' ? 'feedPh' : 'ph', +f.pen.ph);
    }
    // Air climate → day or night by the clock
    if (f.air && (Number.isFinite(+f.air.temp) || Number.isFinite(+f.air.rh))) {
      let period = scan.choice.air; if (!period) { const t = clockMin(f.clock) ?? nowMin(); period = withinDay(t) ? 'day' : 'night'; scan.choice.air = period; }
      let h = '<span>' + (Number.isFinite(+f.air.temp) ? esc(fmt(+f.air.temp, 1)) + ' °C' : '') + (Number.isFinite(+f.air.rh) ? ' · ' + esc(fmt(+f.air.rh, 0)) + '% RH' : '') + (Number.isFinite(+f.air.vpd) ? ' · VPD ' + esc(fmt(+f.air.vpd, 2)) : '') + '</span>';
      h += '<span class="sw" data-k="air"><button type="button" data-v="day" aria-pressed="' + String(period === 'day') + '">Lights on</button><button type="button" data-v="night" aria-pressed="' + String(period === 'night') + '">Lights off</button></span>';
      row('Air', h);
      if (Number.isFinite(+f.air.temp)) setField(period === 'day' ? 'dayT' : 'nightT', +f.air.temp);
      if (Number.isFinite(+f.air.rh)) setField(period === 'day' ? 'dayRH' : 'nightRH', +f.air.rh);
    }
    if (f.irrigation) { if (Number.isFinite(+f.irrigation.shots)) setField('shots', +f.irrigation.shots); if (Number.isFinite(+f.irrigation.litres)) setField('litres', +f.irrigation.litres); if (Number.isFinite(+f.irrigation.runoffPct)) setField('runoffPct', +f.irrigation.runoffPct); if ([f.irrigation.shots, f.irrigation.litres, f.irrigation.runoffPct].some((v) => Number.isFinite(+v))) row('Irrigation', '<span>shots ' + esc(fmt(+f.irrigation.shots)) + ' · ' + esc(fmt(+f.irrigation.litres, 1)) + ' L · runoff ' + esc(fmt(+f.irrigation.runoffPct)) + '%</span>'); }
    if (!rows.length) row('Nothing usable', '<span>' + esc(f.notes || 'No readings found in the image.') + '</span>');
    else if (f.notes) { const d = document.createElement('div'); d.className = 'fl'; d.innerHTML = '<span class="note">' + esc(f.notes) + (f.confidence && f.confidence !== 'high' ? ' (confidence ' + esc(f.confidence) + ')' : '') + '</span>'; rows.push(d); }
    const tail = document.createElement('div'); tail.className = 'fl'; tail.innerHTML = '<span class="note">Filled fields are outlined. Check them against the photo, add anything else, then Save entry.</span>';
    rows.push(tail); rows.forEach((r) => box.appendChild(r));
    if (!$('l-date').value) $('l-date').value = todayISO();
    // Append the scan note once
    const ta = $('l-note'), tag = 'Scanned: ' + (f.notes || 'instrument photo');
    if (f.notes && !ta.value.includes(f.notes)) ta.value = (ta.value ? ta.value + ' ' : '') + tag;
  }
  $('sc-found').addEventListener('click', (e) => {
    const b = e.target.closest('.sw button'); if (!b || !scan.found) return;
    const k = b.parentElement.dataset.k, v = b.dataset.v;
    if (k === 'sensor') scan.choice.sensor = v === 'avg' ? 'avg' : +v; else scan.choice[k] = v;
    // Clear the fields this choice can move, then re-apply
    if (k === 'sensor' || k === 'slot') ['vwcLo', 'vwcHi', 'subT'].forEach((f) => { if ($('l-' + f).classList.contains('filled')) { $('l-' + f).value = ''; } });
    if (k === 'pen') ['tankEC', 'feedPh', 'runoffEC', 'ph'].forEach((f) => { if ($('l-' + f).classList.contains('filled')) { $('l-' + f).value = ''; } });
    if (k === 'air') ['dayT', 'dayRH', 'nightT', 'nightRH'].forEach((f) => { if ($('l-' + f).classList.contains('filled')) { $('l-' + f).value = ''; } });
    applyFound();
  });

  let cfgLoaded = false, runLoaded = false, runDirty = false, autoStageKey = '';
  async function applyAutoStage() {
    const run = state.run; if (!run || !run.autoStage || state.readOnly || !cfgLoaded || !runLoaded) return;
    const c = calendar(run); if (!c || !c.stage || !STAGE_META[c.stage] || c.stage === state.config.stage) return;
    const key = c.stage + '|' + todayISO(); if (autoStageKey === key) return; autoStageKey = key;
    const cfg = Object.assign({}, state.config, { stage: c.stage });
    try { renderAllWith(cfg); await saveConfig(cfg); } catch (err) { handleWriteError(err, $('r-toast')); }
  }

  // ---------- Stage bar & tabs ----------
  function renderStagebar() {
    const bar = $('stagebar'); bar.innerHTML = '';
    STAGE_ORDER.forEach((k) => {
      const b = document.createElement('button'); b.type = 'button'; b.textContent = STAGE_META[k].name; b.dataset.stage = k;
      b.setAttribute('aria-pressed', String(state.config.stage === k));
      b.addEventListener('click', async () => {
        if (state.config.stage === k) return;
        const cfg = Object.assign({}, state.config, { stage: k }); const prev = state.config;
        renderAllWith(cfg);
        try { await saveConfig(cfg); } catch (err) { state.config = prev; renderAll(); handleWriteError(err, $('l-toast')); }
      });
      bar.appendChild(b);
    });
  }
  function renderAllWith(cfg) { const changed = state.config.stage !== cfg.stage; state.config = cfg; if (changed) pickWeek(); fillMixerWeeks(); renderAll(); }
  const TABS = ['today', 'garden', 'mixer', 'log', 'trends', 'setup'];
  function showTab(t) {
    state.tab = t;
    TABS.forEach((k) => { $('view-' + k).hidden = (k !== t); $('tab-' + k).setAttribute('aria-selected', String(k === t)); });
    if (t === 'trends') renderTrends();
  }
  $('tabs').addEventListener('click', (e) => { const b = e.target.closest('button[data-tab]'); if (b) showTab(b.dataset.tab); });

  // ---------- Today ----------
  function row(k, v, s, cls) { return '<div class="row"><div class="k">' + k + '</div><div class="v ' + (cls || '') + '">' + v + '</div>' + (s ? '<div class="s">' + s + '</div>' : '') + '</div>'; }
  function renderToday() {
    const stage = state.config.stage, meta = STAGE_META[stage], T = targetsFor(stage), cfg = state.config;
    const fc = fcRef(), flow = flowRef(), potL = cfg.potL || 15;
    $('t-stage-name').textContent = meta.name;
    const steer = $('t-steer'); steer.textContent = meta.steer === 'gen' ? 'Generative' : 'Vegetative'; steer.className = 'steer' + (meta.steer === 'gen' ? ' gen' : '');
    $('t-goal').textContent = meta.goal;
    const cal = calendar(state.run), tc = $('t-cal');
    if (!cal) { tc.hidden = true; }
    else {
      tc.hidden = false; let h = esc(calLabel(cal));
      if (cal.stage && STAGE_META[cal.stage] && cal.stage !== stage) h += ' — the calendar says <b>' + STAGE_META[cal.stage].name + '</b>.' + (state.readOnly ? '' : '<button type="button" class="btn sec sm" id="t-calset" data-stage="' + cal.stage + '">Switch to ' + STAGE_META[cal.stage].name + '</button>');
      else { const u = untilNext(cal); if (u) h += ' · ' + esc(u) + (cal.next && cal.next.on ? ' (' + esc(fmtDate(toISO(cal.next.on))) + ')' : ''); }
      tc.innerHTML = h;
    }
    $('t-fcwarn').hidden = !(meta.drip && fc.assumed);
    const on = toMin(cfg.lightsOn), hrs = photoperiod(stage), off = on + hrs * 60;
    $('t-lights').textContent = hhmm(on) + ' → ' + hhmm(off) + ' · ' + hrs + '/' + (24 - hrs);

    let irr = '';
    if (!meta.drip) {
      irr += row('Watering', 'by hand', 'Hand-water 100–200 mL in a ring around the stem, roughly daily. Outer coco moist, no runoff, no drybacks yet.');
      irr += row('Switch the drip on when', 'roots at pot edge', '4–5 nodes, roots to the wall of the 15 L, and that pot’s FC measured.');
    } else {
      const loVwc = [fc.v - T.dryback[1], fc.v - T.dryback[0]];
      // Floor is relative to the measured FC: the deepest dryback in the band, never under the rewet point, never above the printed floor.
      const floorV = Math.max(cfg.rewet, Math.min(T.floor[0], fc.v - T.dryback[1]));
      const floorTxt = '≥ ' + fmt(floorV, 0) + '%';
      const shotML = (p) => potL * 1000 * p / 100;
      const sec = (ml) => Math.round(ml / flow.v * 60);
      const p1ml = [shotML(T.p1Shot[0]), shotML(T.p1Shot[1])];
      const p2ml = [shotML(T.p2Shot[0]), shotML(T.p2Shot[1])];
      const p1stop = [fc.v + T.p1Stop[0], fc.v + T.p1Stop[1]];
      const p2trig = [fc.v + T.p2Trig[0], fc.v + T.p2Trig[1]];
      const recoverL = [T.dryback[0] * potL / 100, T.dryback[1] * potL / 100];
      const first = [on + T.p1Start[0], on + T.p1Start[1]];
      const last = [off - T.lastShot[1] * 60, off - T.lastShot[0] * 60];
      irr += row('Field capacity (pot ' + (cfg.refPot + 1) + ')', fmt(fc.v, 1) + '<small>%</small>' + (fc.assumed ? ' <small>assumed</small>' : ''), 'Rewet point ' + fmt(cfg.rewet) + '%. Never plan a dryback under it.', 'water-val');
      irr += row('P0 dryback', rng(T.dryback, 0) + '<small>pts</small>', 'VWC at lights-on ' + rng(loVwc, 0, '%') + '. Overnight floor ' + floorTxt + '.', 'water-val');
      irr += row('P1 first shot', hhmm(first[0]) + '–' + hhmm(first[1]), rng(T.p1Start, 0, ' min') + ' after lights-on.');
      irr += row('P1 shot', rng(p1ml, 0) + '<small>mL</small>', rng(T.p1Shot, 1, '%') + ' of pot = ' + rng([sec(p1ml[0]), sec(p1ml[1])], 0, ' s') + ' at ' + fmt(flow.v) + ' mL/min' + (flow.assumed ? ' (assumed; jug it)' : '') + '. Every ' + rng(T.p1Gap, 0, ' min') + ', stop at ' + rng(p1stop, 0, '%') + '.');
      irr += row('P1 volume to recover', rng(recoverL, 1) + '<small>L</small>', 'points × ' + fmt(potL / 100, 2) + ' L. Short P1 leaves old concentrated solution in the pot.');
      irr += row('P2 trigger', rng(p2trig, 0) + '<small>%</small>', 'Irrigate ' + rng(p2ml, 0, ' mL') + ' (' + rng([sec(p2ml[0]), sec(p2ml[1])], 0, ' s') + ') when VWC drops to this.', 'water-val');
      irr += row('Last shot by', hhmm(last[0]) + '–' + hhmm(last[1]), rng(T.lastShot, 1, ' h') + ' before lights-off at ' + hhmm(off) + '. Locked out until P1.');
      irr += row('Shots per day', rng(T.shots, 0), 'P1 + P2 combined.');
      irr += row('Runoff', rng(T.runoff, 0) + '<small>%</small>', 'Rootzone EC ' + rng(T.ecRatio, 1, '×') + ' feed. Above 2× is accumulation.');
      irr += row('Water per pot', rng(T.lDay, 1) + '<small>L/day</small>', 'Hard cap ' + fmt(cfg.cap, 1) + ' L in Home Assistant. Past that is a stuck trigger or a leak.');
      irr += row('GGS drip mode', fmt(p2trig[0]) + '% · ' + sec(p2ml[0]) + ' s · ' + fmt(T.p1Gap[0]) + ' min', 'Trigger VWC, pump run time, soak interval. Window ' + hhmm(first[0]) + '–' + hhmm(last[1]) + '.');
    }
    $('t-irr').innerHTML = irr;

    $('t-leafoff').textContent = fmt(cfg.leafOff, 1) + ' °C';
    let clim = '';
    clim += row('Day temp', rng(T.dayT, 0) + '<small>°C</small>');
    clim += row('Night temp', rng(T.nightT, 0) + '<small>°C</small>', meta.steer === 'gen' && stage === 'stretch' ? 'Keep the day/night gap small to limit stretch.' : '');
    clim += row('RH', rng(T.rh, 0) + '<small>%</small>');
    clim += row('VPD, lights on', rng(T.vpdOn, 1) + '<small>kPa</small>', 'Leaf VPD with the day offset applied.');
    clim += row('VPD, lights off', rng(T.vpdOff, 1) + '<small>kPa</small>', 'Night leaf offset 0. Dehumidifier does the night work, not the heater.');
    clim += row('Substrate', rng(T.subT, 0) + '<small>°C</small>', 'Below 17 °C drybacks stall and it looks like root rot.');
    clim += row('Light', rng(T.light, 0) + '<small>%</small>', 'GrowHub intensity on the VSFD6500, ' + hrs + '/' + (24 - hrs) + '.');
    $('t-clim').innerHTML = clim;

    $('t-tap').textContent = fmt(cfg.tapEC, 2);
    const tank = [T.feedEC[0] + cfg.tapEC, T.feedEC[1] + cfg.tapEC];
    let feed = '';
    feed += row('Nutrient EC', rng(T.feedEC, 1) + '<small>mS/cm</small>', stage === 'veg' ? '1.2–1.8 early veg, 1.8–2.4 late veg.' : stage === 'ripen' ? 'Taper 2.4 → 1.6 over the final fortnight.' : stage === 'bulk' ? 'Hold steady or nudge up. Don’t chase.' : '', 'ec-val');
    feed += row('Tank EC to mix to', rng(tank, 2) + '<small>mS/cm</small>', 'Nutrient band plus the ' + fmt(cfg.tapEC, 2) + ' tap water carries.', 'ec-val');
    feed += row('pH', rng(T.ph, 1), 'Let it drift across the band. Measure runoff pH, not just the tank.');
    if (meta.drip) feed += row('Runoff EC', rng([tank[0] * T.ecRatio[0], tank[1] * T.ecRatio[1]], 1) + '<small>mS/cm</small>', rng(T.ecRatio, 1, '×') + ' the tank EC. Compare at the same VWC day to day.', 'ec-val');
    $('t-feed').innerHTML = feed;
    renderVpdNow();
  }

  function renderVpdNow() {
    const T = targetsFor(state.config.stage), on = state.vpdMode === 'on';
    $('vpd-on').setAttribute('aria-pressed', String(on)); $('vpd-off').setAttribute('aria-pressed', String(!on));
    const t = num($('vpd-t').value), rh = num($('vpd-rh').value);
    const v = vpd(t, rh, on ? state.config.leafOff : 0), b = on ? T.vpdOn : T.vpdOff;
    $('vpd-val').innerHTML = (v === null ? '—' : fmt(v, 2)) + ' <small>kPa</small>';
    const st = band(v, b), chip = $('vpd-chip');
    chip.className = 'chip ' + (st === 'none' ? '' : st);
    chip.textContent = (st === 'none' ? '' : STATUS_WORD[st] + ' · ') + 'target ' + rng(b, 1);
    let note = '';
    if (v !== null && st !== 'ok' && t !== null) {
      // RH that would land mid-band at this temperature
      const mid = (b[0] + b[1]) / 2, leaf = on ? state.config.leafOff : 0;
      const rhNeeded = (svp(t + leaf) - mid) / svp(t) * 100;
      note = 'At ' + fmt(t, 1) + ' °C, ' + fmt(rhNeeded, 0) + '% RH puts you mid-band.' + (st === 'high' ? ' Raise RH or drop temp.' : ' Lower RH or lift temp.');
    } else if (v !== null) { note = 'Leaf offset ' + (on ? fmt(state.config.leafOff, 1) : '0') + ' °C applied.'; }
    $('vpd-note').textContent = note;
  }
  async function setStage(k, toast) {
    if (!STAGE_META[k] || state.config.stage === k) return;
    const cfg = Object.assign({}, state.config, { stage: k }), prev = state.config;
    renderAllWith(cfg);
    try { await saveConfig(cfg); } catch (err) { state.config = prev; renderAll(); handleWriteError(err, toast || $('l-toast')); }
  }
  $('view-today').addEventListener('click', (e) => { const b = e.target.closest('#t-calset'); if (b) setStage(b.dataset.stage); });
  ['vpd-t', 'vpd-rh'].forEach((id) => $(id).addEventListener('input', renderVpdNow));
  $('vpd-on').addEventListener('click', () => { state.vpdMode = 'on'; renderVpdNow(); });
  $('vpd-off').addEventListener('click', () => { state.vpdMode = 'off'; renderVpdNow(); });

  // ---------- Log ----------
  const LOG_FIELDS = ['vwcLo', 'vwcHi', 'subT', 'tankEC', 'feedPh', 'runoffEC', 'runoffPct', 'shots', 'litres', 'ph', 'dayT', 'dayRH', 'nightT', 'nightRH'];
  function todayISO() { const d = new Date(); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); }
  function fmtDate(iso) { const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso); if (!m) return iso; const d = new Date(+m[1], +m[2] - 1, +m[3]); return d.toLocaleDateString('en-AU', { weekday: 'short', day: 'numeric', month: 'short' }); }
  function fillStageSelects() {
    [$('l-stage'), $('tg-stage')].forEach((sel) => { const cur = sel.value; sel.innerHTML = STAGE_ORDER.map((k) => '<option value="' + k + '">' + STAGE_META[k].name + '</option>').join(''); sel.value = STAGE_ORDER.includes(cur) ? cur : state.config.stage; });
  }
  function clearLogForm() {
    state.editing = null; $('logform').reset(); $('l-date').value = todayISO(); $('l-stage').value = state.config.stage;
    $('log-title').textContent = 'Log today'; $('l-save').textContent = 'Save entry';
    LOG_FIELDS.forEach((k) => $('l-' + k).classList.remove('filled'));
    if (typeof clearImgs === 'function') clearImgs();
  }
  function loadEntry(e) {
    state.editing = e.id; $('l-date').value = e.date || e.id; $('l-stage').value = e.stage || state.config.stage;
    LOG_FIELDS.forEach((k) => { $('l-' + k).value = (e[k] === null || e[k] === undefined) ? '' : e[k]; });
    $('l-note').value = e.note || '';
    $('log-title').textContent = 'Edit ' + fmtDate(e.id); $('l-save').textContent = 'Update entry';
    showTab('log'); window.scrollTo({ top: 0 });
  }
  $('l-clear').addEventListener('click', clearLogForm);
  $('logform').addEventListener('submit', async (ev) => {
    ev.preventDefault();
    const date = $('l-date').value; if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) { $('l-toast').textContent = 'Pick a date.'; return; }
    const e = { id: date, date, stage: $('l-stage').value, note: $('l-note').value.trim(), savedAt: new Date().toISOString() };
    LOG_FIELDS.forEach((k) => { e[k] = num($('l-' + k).value); });
    const fc = fcRef(); e.fcRef = fc.assumed ? null : fc.v;
    const btn = $('l-save'); btn.disabled = true; $('l-toast').textContent = '';
    try {
      if (state.editing && state.editing !== date) await deleteEntry(state.editing);
      await saveEntry(e);
      $('l-toast').textContent = 'Saved ' + fmtDate(date) + '.'; clearLogForm();
    } catch (err) { handleWriteError(err, $('l-toast')); }
    btn.disabled = false;
  });

  function gradeEntry(e) {
    const stage = STAGE_ORDER.includes(e.stage) ? e.stage : state.config.stage, T = targetsFor(stage), cfg = state.config;
    const fc = (e.fcRef !== null && e.fcRef !== undefined) ? e.fcRef : fcRef().v;
    const out = [];
    const push = (label, v, unit, st, d, extra) => { if (v === null || v === undefined) return; out.push({ label, v, unit, st, d, extra }); };
    if (T.dryback) {
      if (e.vwcLo !== null && e.vwcLo !== undefined) {
        const db_ = fc - e.vwcLo; let st = band(db_, T.dryback); let word = STATUS_WORD[st];
        const floorV = Math.max(cfg.rewet, Math.min(T.floor[0], fc - T.dryback[1]));
        if (e.vwcLo < floorV) { st = 'bad'; word = 'under floor (' + fmt(floorV, 0) + ')'; }
        if (e.vwcLo < cfg.rewet) { st = 'bad'; word = 'under rewet'; }
        out.push({ label: 'Dryback', v: db_, unit: 'pts', st, d: 0, extra: fmt(e.vwcLo, 0) + '% at lights-on · ' + word });
      }
      if (e.vwcHi !== null && e.vwcHi !== undefined) {
        const st = band(e.vwcHi, [fc + T.p1Stop[0] - 1, fc + T.p1Stop[1] + 1]);
        out.push({ label: 'After P1', v: e.vwcHi, unit: '%', st, d: 0, extra: 'target ' + rng([fc + T.p1Stop[0], fc + T.p1Stop[1]], 0, '%') + ' · ' + (st === 'high' ? 'past FC' : st === 'low' ? 'short of target' : STATUS_WORD[st]) });
      }
    } else if (e.vwcLo !== null && e.vwcLo !== undefined) { out.push({ label: 'VWC lights-on', v: e.vwcLo, unit: '%', st: 'none', d: 0, extra: 'no drybacks in ' + STAGE_META[stage].name.toLowerCase() }); }
    push('Substrate', e.subT, '°C', band(e.subT, T.subT), 1, 'target ' + rng(T.subT, 0));
    const tank = [T.feedEC[0] + cfg.tapEC, T.feedEC[1] + cfg.tapEC];
    push('Tank EC', e.tankEC, 'mS/cm', band(e.tankEC, tank), 2, 'target ' + rng(tank, 2));
    if (e.runoffEC !== null && e.runoffEC !== undefined && e.tankEC) {
      const r = e.runoffEC / e.tankEC; let st = T.ecRatio ? band(r, T.ecRatio) : 'none'; let word = T.ecRatio ? 'target ' + rng(T.ecRatio, 1, '×') : '';
      if (r > 2) { st = 'bad'; word = 'accumulating, >2×'; }
      out.push({ label: 'Runoff EC', v: r, unit: '×', st, d: 2, extra: fmt(e.runoffEC, 2) + ' mS/cm · ' + word });
    } else if (e.runoffEC !== null && e.runoffEC !== undefined) { push('Runoff EC', e.runoffEC, 'mS/cm', 'none', 2, 'no tank EC to compare'); }
    if (T.runoff) push('Runoff', e.runoffPct, '%', band(e.runoffPct, T.runoff), 0, 'target ' + rng(T.runoff, 0, '%'));
    if (T.shots) push('Shots', e.shots, '', band(e.shots, T.shots), 0, 'target ' + rng(T.shots, 0));
    if (T.lDay && e.litres !== null && e.litres !== undefined) { let st = band(e.litres, T.lDay); let word = 'target ' + rng(T.lDay, 1, ' L'); if (e.litres > cfg.cap) { st = 'bad'; word = 'over the ' + fmt(cfg.cap, 1) + ' L cap'; } out.push({ label: 'Water', v: e.litres, unit: 'L', st, d: 1, extra: word }); }
    push('Feed pH', e.feedPh, '', band(e.feedPh, T.ph), 2, 'target ' + rng(T.ph, 1));
    if (e.ph !== null && e.ph !== undefined) { let st = band(e.ph, T.ph); let word = 'target ' + rng(T.ph, 1); if (e.feedPh !== null && e.feedPh !== undefined) { const drift = e.ph - e.feedPh; word += ' · ' + (drift >= 0 ? '+' : '') + fmt(drift, 2) + ' vs feed'; if (drift > 0.6) { st = st === 'ok' ? 'high' : st; word += ', rootzone drifting up'; } } out.push({ label: 'Runoff pH', v: e.ph, unit: '', st, d: 2, extra: word }); }
    push('Day temp', e.dayT, '°C', band(e.dayT, T.dayT), 1, 'target ' + rng(T.dayT, 0));
    push('Day RH', e.dayRH, '%', band(e.dayRH, T.rh), 0, 'target ' + rng(T.rh, 0));
    const vOn = vpd(e.dayT, e.dayRH, cfg.leafOff); if (vOn !== null) push('VPD on', vOn, 'kPa', band(vOn, T.vpdOn), 2, 'target ' + rng(T.vpdOn, 1));
    push('Night temp', e.nightT, '°C', band(e.nightT, T.nightT), 1, 'target ' + rng(T.nightT, 0));
    const vOff = vpd(e.nightT, e.nightRH, 0); if (vOff !== null) push('VPD off', vOff, 'kPa', band(vOff, T.vpdOff), 2, 'target ' + rng(T.vpdOff, 1));
    return out;
  }

  function renderLog() {
    const list = state.log.slice().sort((a, b) => (b.id > a.id ? 1 : -1));
    $('log-count').textContent = list.length ? list.length + (list.length === 1 ? ' day' : ' days') : '';
    const fc = fcRef(); $('log-fcref').textContent = 'FC ' + fmt(fc.v, 1) + '%' + (fc.assumed ? ' assumed' : '');
    const box = $('entries');
    if (!list.length) { box.innerHTML = '<div class="empty">No entries yet. Log the first day’s readings above and each one gets graded against the stage band.</div>'; return; }
    box.innerHTML = list.map((e) => {
      const g = gradeEntry(e);
      const metrics = g.map((m) => '<div class="m ' + m.st + '"><div class="ml">' + esc(m.label) + '</div><div class="mv">' + fmt(m.v, m.d) + (m.unit ? '<small> ' + esc(m.unit) + '</small>' : '') + '</div><div class="ms">' + esc(m.extra || '') + '</div></div>').join('');
      const stageName = STAGE_META[e.stage] ? STAGE_META[e.stage].name : '';
      return '<div class="entry" data-id="' + esc(e.id) + '"><div class="eh"><span class="d">' + esc(fmtDate(e.id)) + '</span><span class="st">' + esc(stageName) + '</span></div>' +
        (metrics ? '<div class="metrics">' + metrics + '</div>' : '<p class="en">No readings on this entry.</p>') +
        (e.note ? '<p class="en">' + esc(e.note) + '</p>' : '') +
        (state.readOnly ? '' : '<div class="ea"><button type="button" class="btn sec sm" data-act="edit">Edit</button><button type="button" class="btn danger sm" data-act="del">Delete</button></div>') +
        '</div>';
    }).join('');
  }
  $('entries').addEventListener('click', async (ev) => {
    const b = ev.target.closest('button[data-act]'); if (!b) return;
    const card = b.closest('.entry'), id = card.dataset.id, e = state.log.find((x) => x.id === id); if (!e) return;
    if (b.dataset.act === 'edit') { loadEntry(e); return; }
    if (b.dataset.act === 'del') {
      if (b.dataset.armed !== '1') { b.dataset.armed = '1'; b.textContent = 'Really delete?'; setTimeout(() => { b.dataset.armed = ''; b.textContent = 'Delete'; }, 4000); return; }
      b.disabled = true;
      try { await deleteEntry(id); if (state.editing === id) clearLogForm(); } catch (err) { handleWriteError(err, $('l-toast')); b.disabled = false; }
    }
  });

  // ---------- Trends ----------
  document.querySelectorAll('[data-range]').forEach((b) => b.addEventListener('click', () => {
    state.range = +b.dataset.range; document.querySelectorAll('[data-range]').forEach((x) => x.setAttribute('aria-pressed', String(x === b))); renderTrends();
  }));
  function rangeEntries() {
    const list = state.log.slice().sort((a, b) => (a.id > b.id ? 1 : -1));
    if (!state.range) return list;
    const cut = new Date(); cut.setDate(cut.getDate() - state.range + 1);
    const iso = cut.getFullYear() + '-' + String(cut.getMonth() + 1).padStart(2, '0') + '-' + String(cut.getDate()).padStart(2, '0');
    return list.filter((e) => e.id >= iso);
  }
  function niceTicks(lo, hi, n) {
    const span = hi - lo || 1, raw = span / n, p = Math.pow(10, Math.floor(Math.log10(raw))), m = raw / p;
    const step = (m < 1.5 ? 1 : m < 3 ? 2 : m < 7 ? 5 : 10) * p;
    const start = Math.floor(lo / step) * step, out = [];
    for (let v = start; v <= hi + 1e-9; v += step) out.push(+v.toFixed(6));
    return { ticks: out, lo: start, hi: out[out.length - 1] };
  }
  // series: [{values:[..], color, dash, ghost}], bands: [{ per point [lo,hi], color }], refLine: value
  function chartSVG(entries, series, bands, opts) {
    const W = 360, H = 190, pl = 36, pr = 10, pt = 12, pb = 24, iw = W - pl - pr, ih = H - pt - pb;
    const n = entries.length;
    if (!n) return '<div class="empty">Nothing in this range yet.</div>';
    const vals = [];
    series.forEach((s) => s.values.forEach((v) => { if (v !== null && Number.isFinite(v)) vals.push(v); }));
    bands.forEach((b) => b.per.forEach((p) => { if (p) vals.push(p[0], p[1]); }));
    if (opts.ref !== null && opts.ref !== undefined) vals.push(opts.ref);
    if (!vals.length) return '<div class="empty">No readings for this chart in the range.</div>';
    let lo = Math.min.apply(null, vals), hi = Math.max.apply(null, vals);
    if (opts.min !== undefined) lo = Math.min(lo, opts.min);
    if (hi - lo < (opts.minSpan || 1)) { const c = (hi + lo) / 2; lo = c - (opts.minSpan || 1) / 2; hi = c + (opts.minSpan || 1) / 2; }
    const pad = (hi - lo) * 0.08; lo -= pad; hi += pad;
    const tk = niceTicks(lo, hi, 4); lo = tk.lo; hi = tk.hi;
    const y = (v) => pt + ih - (v - lo) / (hi - lo) * ih;
    const x = (i) => n === 1 ? pl + iw / 2 : pl + i / (n - 1) * iw;
    const slot = n === 1 ? iw * 0.3 : Math.min(28, iw / (n - 1) * 0.6);
    let s = '<svg viewBox="0 0 ' + W + ' ' + H + '" role="img" aria-label="' + esc(opts.label) + '">';
    tk.ticks.forEach((t) => { s += '<line x1="' + pl + '" x2="' + (W - pr) + '" y1="' + y(t).toFixed(1) + '" y2="' + y(t).toFixed(1) + '" stroke="var(--line)" stroke-width="1"/>'; s += '<text x="' + (pl - 6) + '" y="' + (y(t) + 4).toFixed(1) + '" text-anchor="end" font-size="10" font-family="var(--font-mono)" fill="var(--muted)">' + fmt(t, opts.dec) + '</text>'; });
    bands.forEach((b) => { b.per.forEach((p, i) => { if (!p) return; const top = y(p[1]), bot = y(p[0]); s += '<rect x="' + (x(i) - slot / 2).toFixed(1) + '" y="' + top.toFixed(1) + '" width="' + slot.toFixed(1) + '" height="' + Math.max(1, bot - top).toFixed(1) + '" fill="' + b.color + '" fill-opacity="0.22" stroke="' + b.color + '" stroke-opacity="0.5" stroke-width="1"/>'; }); });
    if (opts.ref !== null && opts.ref !== undefined) s += '<line x1="' + pl + '" x2="' + (W - pr) + '" y1="' + y(opts.ref).toFixed(1) + '" y2="' + y(opts.ref).toFixed(1) + '" stroke="var(--fg)" stroke-dasharray="4 4" stroke-width="1" stroke-opacity="0.6"/>';
    series.forEach((se) => {
      const pts = se.values.map((v, i) => (v === null || !Number.isFinite(v)) ? null : [x(i), y(v)]);
      let d = '', pen = false;
      pts.forEach((p) => { if (!p) { pen = false; return; } d += (pen ? 'L' : 'M') + p[0].toFixed(1) + ' ' + p[1].toFixed(1); pen = true; });
      if (d) s += '<path d="' + d + '" fill="none" stroke="' + se.color + '" stroke-width="' + (se.ghost ? 1.5 : 2) + '"' + (se.ghost ? ' stroke-opacity="0.6" stroke-dasharray="3 3"' : '') + ' stroke-linejoin="round"/>';
      let lastIdx = -1; pts.forEach((p, i) => { if (p) lastIdx = i; });
      pts.forEach((p, i) => { if (!p) return; const r = i === lastIdx ? 4 : 2.5; s += '<circle cx="' + p[0].toFixed(1) + '" cy="' + p[1].toFixed(1) + '" r="' + r + '" fill="' + (se.ghost ? 'var(--surface)' : se.color) + '" stroke="' + se.color + '" stroke-width="1.5"/>'; });
    });
    const lab = (i) => { const m = /^\d{4}-(\d{2})-(\d{2})$/.exec(entries[i].id); return m ? (+m[2]) + '/' + (+m[1]) : entries[i].id; };
    const idx = n <= 3 ? entries.map((_, i) => i) : [0, Math.floor((n - 1) / 2), n - 1];
    idx.forEach((i) => { s += '<text x="' + x(i).toFixed(1) + '" y="' + (H - 7) + '" text-anchor="' + (i === 0 ? 'start' : i === n - 1 ? 'end' : 'middle') + '" font-size="10" font-family="var(--font-mono)" fill="var(--muted)">' + lab(i) + '</text>'; });
    s += '</svg>';
    return s;
  }
  function renderTrends() {
    if ($('view-trends').hidden) return;
    const es = rangeEntries(), cfg = state.config, fcNow = fcRef().v;
    const fcOf = (e) => (e.fcRef !== null && e.fcRef !== undefined) ? e.fcRef : fcNow;
    const tOf = (e) => targetsFor(STAGE_ORDER.includes(e.stage) ? e.stage : cfg.stage);
    const nn = (v) => (v === null || v === undefined) ? null : v;
    $('ch-vwc').innerHTML = chartSVG(es,
      [{ values: es.map((e) => nn(e.vwcHi)), color: 'var(--muted)', ghost: true }, { values: es.map((e) => nn(e.vwcLo)), color: 'var(--water)' }],
      [{ per: es.map((e) => { const T = tOf(e); return T.dryback ? [fcOf(e) - T.dryback[1], fcOf(e) - T.dryback[0]] : null; }), color: 'var(--water)' }],
      { ref: fcNow, dec: 0, minSpan: 10, label: 'VWC at lights-on and after P1 against the dryback band' });
    $('ch-ec').innerHTML = chartSVG(es,
      [{ values: es.map((e) => (e.runoffEC && e.tankEC) ? e.runoffEC / e.tankEC : null), color: 'var(--ec)' }],
      [{ per: es.map((e) => { const T = tOf(e); return T.ecRatio ? T.ecRatio : null; }), color: 'var(--ec)' }],
      { ref: null, dec: 1, minSpan: 0.6, min: 0.8, label: 'Runoff EC divided by tank EC against the target band' });
    $('ch-vpd').innerHTML = chartSVG(es,
      [{ values: es.map((e) => vpd(nn(e.nightT), nn(e.nightRH), 0)), color: 'var(--night)', ghost: true }, { values: es.map((e) => vpd(nn(e.dayT), nn(e.dayRH), cfg.leafOff)), color: 'var(--accent)' }],
      [{ per: es.map((e) => tOf(e).vpdOn), color: 'var(--accent)' }, { per: es.map((e) => tOf(e).vpdOff), color: 'var(--night)' }],
      { ref: null, dec: 1, minSpan: 0.6, min: 0.4, label: 'Leaf VPD lights on and off against each stage band' });
  }

  // ---------- Setup ----------
  function fillSetup() {
    const c = state.config;
    $('s-potL').value = c.potL; $('s-refPot').value = String(c.refPot); $('s-rewet').value = c.rewet;
    for (let i = 0; i < 4; i++) { $('s-fc' + i).value = c.fc[i] === null || c.fc[i] === undefined ? '' : c.fc[i]; $('s-flow' + i).value = c.flow[i] === null || c.flow[i] === undefined ? '' : c.flow[i]; }
    $('s-lightsOn').value = c.lightsOn; $('s-photo').value = c.photo || ''; $('s-tapEC').value = c.tapEC; $('s-leafOff').value = c.leafOff; $('s-cap').value = c.cap;
    setupDirty = false;
  }
  $('setupform').addEventListener('input', () => { setupDirty = true; });
  $('setupform').addEventListener('submit', async (ev) => {
    ev.preventDefault();
    const c = Object.assign({}, state.config);
    c.potL = num($('s-potL').value) || 15; c.refPot = +$('s-refPot').value || 0; c.rewet = num($('s-rewet').value) ?? 28;
    c.fc = [0, 1, 2, 3].map((i) => num($('s-fc' + i).value)); c.flow = [0, 1, 2, 3].map((i) => num($('s-flow' + i).value));
    c.lightsOn = $('s-lightsOn').value || '06:00'; c.photo = num($('s-photo').value); c.tapEC = num($('s-tapEC').value) ?? 0.2; c.leafOff = num($('s-leafOff').value) ?? -1.5; c.cap = num($('s-cap').value) ?? 5;
    const spread = c.fc.filter((v) => v !== null); let warn = '';
    if (spread.length > 1 && Math.max.apply(null, spread) - Math.min.apply(null, spread) > 3) warn = ' Pots differ by more than 3 points: check packing, sensor depth and emitters.';
    const btn = $('s-save'); btn.disabled = true; $('s-toast').textContent = '';
    try { await saveConfig(c); setupDirty = false; renderAll(); $('s-toast').textContent = 'Setup saved.' + warn; } catch (err) { handleWriteError(err, $('s-toast')); }
    btn.disabled = false;
  });

  function fillTargets() {
    const stage = $('tg-stage').value || state.config.stage, T = targetsFor(stage), meta = STAGE_META[stage];
    let h = '<div class="th">Target</div><div class="th">Min</div><div class="th">Max</div>';
    TARGET_KEYS.forEach(([k, label, unit, d]) => {
      if (!T[k]) return;
      h += '<div class="tl">' + esc(label) + (unit ? '<small>' + esc(unit) + '</small>' : '') + '</div>';
      h += '<input id="tg-' + k + '-0" type="number" inputmode="decimal" step="' + (d === 0 ? '1' : d === 1 ? '0.1' : '0.01') + '" value="' + T[k][0] + '" aria-label="' + esc(label) + ' min">';
      h += '<input id="tg-' + k + '-1" type="number" inputmode="decimal" step="' + (d === 0 ? '1' : d === 1 ? '0.1' : '0.01') + '" value="' + T[k][1] + '" aria-label="' + esc(label) + ' max">';
    });
    $('tgrid').innerHTML = h; targetDirty = false;
    $('tg-reset').disabled = !state.targets[stage];
    $('tg-reset').textContent = meta.drip ? 'Reset this stage' : 'Reset this stage';
  }
  $('tg-stage').addEventListener('change', fillTargets);
  $('tgrid').addEventListener('input', () => { targetDirty = true; });
  $('targetform').addEventListener('submit', async (ev) => {
    ev.preventDefault();
    const stage = $('tg-stage').value, out = {}, base = DEFAULT_TARGETS[stage];
    let changed = false;
    TARGET_KEYS.forEach(([k]) => {
      if (!base[k]) return;
      let a = num($('tg-' + k + '-0').value), b = num($('tg-' + k + '-1').value);
      if (a === null) a = base[k][0]; if (b === null) b = base[k][1]; if (b < a) { const t = a; a = b; b = t; }
      if (a !== base[k][0] || b !== base[k][1]) { out[k] = [a, b]; changed = true; }
    });
    const t = Object.assign({}, state.targets); if (changed) t[stage] = out; else delete t[stage];
    const btn = $('tg-save'); btn.disabled = true; $('tg-toast').textContent = '';
    try { await saveTargets(t); fillTargets(); renderAll(); $('tg-toast').textContent = changed ? STAGE_META[stage].name + ' targets saved.' : STAGE_META[stage].name + ' is back on the cheat sheet.'; } catch (err) { handleWriteError(err, $('tg-toast')); }
    btn.disabled = false;
  });
  $('tg-reset').addEventListener('click', async () => {
    const stage = $('tg-stage').value, t = Object.assign({}, state.targets); delete t[stage];
    try { await saveTargets(t); fillTargets(); renderAll(); $('tg-toast').textContent = STAGE_META[stage].name + ' reset to the cheat sheet.'; } catch (err) { handleWriteError(err, $('tg-toast')); }
  });

  // ---------- Mixer ----------
  const MXLS = 'steering-mixer';
  const mixer = { line: NUTRIENT_LINES[0].id, week: 0, vol: 20, opts: {} };
  try { const s = JSON.parse(localStorage.getItem(MXLS) || 'null'); if (s) { if (NUTRIENT_LINES.some((l) => l.id === s.line)) mixer.line = s.line; if (Number.isInteger(s.week)) mixer.week = s.week; if (s.vol) mixer.vol = s.vol; if (s.opts) mixer.opts = s.opts; } } catch (e) {}
  function mixerLine() { return NUTRIENT_LINES.find((l) => l.id === mixer.line) || NUTRIENT_LINES[0]; }
  function mxFmt(v) { if (v >= 100) return String(Math.round(v)); if (v >= 10) return (Math.round(v * 10) / 10).toFixed(1).replace(/\.0$/, ''); const r = Math.round(v * 100) / 100; return String(r); }
  function mxRange(d, mult, unit) { const a = Array.isArray(d) ? d : [d, d]; const lo = a[0] * mult, hi = a[1] * mult; return (lo === hi ? mxFmt(lo) : mxFmt(lo) + '–' + mxFmt(hi)) + (unit ? ' ' + unit : ''); }
  function fillMixerLines() {
    const sel = $('mx-line'); sel.innerHTML = '';
    const brands = []; NUTRIENT_LINES.forEach((l) => { if (!brands.includes(l.brand)) brands.push(l.brand); });
    brands.forEach((b) => { const g = document.createElement('optgroup'); g.label = b; NUTRIENT_LINES.filter((l) => l.brand === b).forEach((l) => { const o = document.createElement('option'); o.value = l.id; o.textContent = l.name; g.appendChild(o); }); sel.appendChild(g); });
    sel.value = mixer.line;
  }
  function fillMixerWeeks() {
    const line = mixerLine(), sel = $('mx-week'); sel.innerHTML = '';
    line.weeks.forEach((w, i) => { const o = document.createElement('option'); o.value = String(i); o.textContent = w.label; sel.appendChild(o); });
    if (mixer.week >= line.weeks.length) mixer.week = 0;
    sel.value = String(mixer.week);
  }
  function pickWeekForStage(stage) {
    const line = mixerLine(); let i = line.weeks.findIndex((w) => w.stage === stage);
    if (i < 0 && stage === 'seedling') i = 0;
    if (i < 0) i = line.weeks.findIndex((w) => w.stage === 'veg');
    if (i >= 0) mixer.week = i;
  }
  // Calendar week when it agrees with the stage chip; otherwise the chip wins.
  function pickWeek() {
    const c = calendar(state.run);
    if (c && c.stage === state.config.stage) { const i = calendarWeekIndex(mixerLine(), c); if (i >= 0) { mixer.week = i; return; } }
    pickWeekForStage(state.config.stage);
  }
  function renderMixer() {
    const line = mixerLine(), week = line.weeks[mixer.week] || line.weeks[0], L = Math.max(0, mixer.vol || 0), cfg = state.config;
    $('mx-weekstage').textContent = STAGE_META[week.stage] ? STAGE_META[week.stage].name + ' · ' + (STAGE_META[week.stage].steer === 'gen' ? 'generative' : 'vegetative') : 'Flush';
    const opts = $('mx-opts'); opts.innerHTML = '';
    (line.options || []).forEach((o) => {
      const lab = document.createElement('label'); lab.className = 'check';
      const cb = document.createElement('input'); cb.type = 'checkbox'; cb.id = 'mx-opt-' + line.id + '-' + o.id; cb.checked = !!(mixer.opts[line.id] && mixer.opts[line.id][o.id]);
      cb.addEventListener('change', () => { mixer.opts[line.id] = mixer.opts[line.id] || {}; mixer.opts[line.id][o.id] = cb.checked; persistMixer(); renderMixer(); });
      const sp = document.createElement('span'); sp.textContent = o.label; lab.append(cb, sp); opts.appendChild(lab);
    });
    $('mx-linenote').textContent = line.note || '';
    const cal = calendar(state.run), ci = cal ? calendarWeekIndex(line, cal) : -1, calrow = $('mx-calrow');
    if (ci < 0) { calrow.hidden = true; }
    else { calrow.hidden = false; $('mx-usecal').hidden = ci === mixer.week; const u = untilNext(cal), calTxt = calLabel(cal) + (u ? ' · ' + u : ''); $('mx-caltext').textContent = ci === mixer.week ? 'Matches the calendar: ' + calTxt + '.' : 'Calendar: ' + calTxt + ' → "' + line.weeks[ci].label + '".'; }
    const doses = week.d.slice();
    (line.options || []).forEach((o) => { if (mixer.opts[line.id] && mixer.opts[line.id][o.id] && o.add) { line.products.forEach((p, i) => { if (o.add[p.id] && typeof doses[i] !== 'string') doses[i] = Array.isArray(doses[i]) ? [doses[i][0] + o.add[p.id], doses[i][1] + o.add[p.id]] : (doses[i] || 0) + o.add[p.id]; }); } });
    $('mx-forvol').textContent = L ? mxFmt(L) + ' L tank' : '';
    let h = '', n = 0;
    line.products.forEach((p, i) => {
      const d = doses[i]; if (!d || (Array.isArray(d) && !d[1])) return; n += 1;
      if (typeof d === 'string') {
        h += '<div class="item"><div class="n">' + n + '</div><div class="name">' + esc(p.name) + '<span class="tag add">' + (p.type === 'base' ? 'base' : 'additive') + '</span><span class="per">' + esc(p.note || '') + '</span></div><div class="ml" style="font-size:15px;font-family:var(--font-body);font-weight:600">' + esc(d) + '</div></div>';
        return;
      }
      const top = (Array.isArray(d) ? d[1] : d) * L;
      h += '<div class="item"><div class="n">' + n + '</div><div class="name">' + esc(p.name) + (p.type === 'additive' ? '<span class="tag add">additive</span>' : '') + (L && p.unit === 'mL' && top < 10 ? '<span class="tag">syringe</span>' : '') +
        '<span class="per">' + mxRange(d, 1, p.unit + '/L') + (p.note ? ' · ' + esc(p.note) : '') + '</span></div><div class="ml">' + mxRange(d, L, '') + '<small>' + p.unit + '</small></div></div>';
    });
    $('mx-items').innerHTML = h || '<div class="empty">Plain water this week.</div>';
    $('mx-weeknote').textContent = week.note || '';
    const T = STAGE_META[week.stage] ? targetsFor(week.stage) : null, tank = T ? [T.feedEC[0] + cfg.tapEC, T.feedEC[1] + cfg.tapEC] : null;
    $('mx-ec-chart').innerHTML = (week.ec ? esc(week.ec) : '—') + '<small> mS/cm</small>';
    $('mx-ec-stage').innerHTML = tank ? rng(tank, 2) + '<small> mS/cm</small>' : '—<small> water</small>';
    $('mx-ecnote').textContent = (week.ec ? (line.ecIncludesSource ? 'Chart EC counts the source water. ' : 'Chart EC is nutrient only; your tap adds ' + fmt(cfg.tapEC, 2) + '. ') : 'No EC printed on this chart. ') + (tank ? 'Stage target is the steering band for ' + STAGE_META[week.stage].name.toLowerCase() + ' plus tap. ' : 'Flush week: plain water, no target. ') + 'pH ' + line.ph + '. Mix, pH, then read EC: short means more base, not more additives.';
    let t = '<table class="chart-t"><thead><tr><th>Week</th>' + line.products.map((p) => '<th>' + esc(p.name) + '<br>' + p.unit + '/L</th>').join('') + '<th>EC</th></tr></thead><tbody>';
    line.weeks.forEach((w, i) => { t += '<tr' + (i === mixer.week ? ' style="background:var(--surface-2)"' : '') + '><td>' + esc(w.label) + '</td>' + w.d.map((d) => '<td>' + ((!d || (Array.isArray(d) && !d[1])) ? '·' : typeof d === 'string' ? esc(d) : mxRange(d, 1, '')) + '</td>').join('') + '<td>' + esc(w.ec || '—') + '</td></tr>'; });
    $('mx-table').innerHTML = t + '</tbody></table>';
    $('mx-source').textContent = line.source || '';
    persistMixer();
  }
  function persistMixer() { const s = JSON.stringify(mixer); try { localStorage.setItem(MXLS, s); } catch (e) {} window.sspSave(MXLS, s); }
  $('mx-line').addEventListener('change', () => { mixer.line = $('mx-line').value; pickWeek(); fillMixerWeeks(); renderMixer(); });
  $('mx-week').addEventListener('change', () => { mixer.week = +$('mx-week').value; renderMixer(); });
  $('mx-vol').addEventListener('input', () => { mixer.vol = num($('mx-vol').value) || 0; renderMixer(); });
  $('mx-chips').addEventListener('click', (e) => { const b = e.target.closest('button[data-vol]'); if (!b) return; mixer.vol = +b.dataset.vol; $('mx-vol').value = mixer.vol; renderMixer(); });
  $('mx-usecal').addEventListener('click', () => { const c = calendar(state.run); const i = c ? calendarWeekIndex(mixerLine(), c) : -1; if (i >= 0) { mixer.week = i; fillMixerWeeks(); renderMixer(); } });
  function mixerFollowStage() { pickWeek(); fillMixerWeeks(); renderMixer(); }

  // ---------- Garden ----------
  function fillRunForm() {
    const r = Object.assign({}, RUN_DEFAULT, state.run || {});
    $('r-name').value = r.name; $('r-strain').value = r.strain; $('r-start').value = r.startDate; $('r-veg').value = r.vegDate; $('r-flip').value = r.flipDate; $('r-harvest').value = r.harvestDate;
    $('r-seedWk').value = r.seedlingWeeks; $('r-stretchEnd').value = r.stretchEnd; $('r-bulkEnd').value = r.bulkEnd; $('r-flowerWk').value = r.flowerWeeks; $('r-auto').checked = !!r.autoStage; $('r-notes').value = r.notes || '';
    $('r-archive').hidden = !state.run; runDirty = false;
  }
  $('runform').addEventListener('input', () => { runDirty = true; });
  $('runform').addEventListener('submit', async (ev) => {
    ev.preventDefault();
    const r = Object.assign({}, RUN_DEFAULT, state.run || {}, {
      name: $('r-name').value.trim(), strain: $('r-strain').value.trim(), startDate: $('r-start').value, vegDate: $('r-veg').value, flipDate: $('r-flip').value, harvestDate: $('r-harvest').value,
      seedlingWeeks: num($('r-seedWk').value) ?? 2, stretchEnd: num($('r-stretchEnd').value) ?? 3, bulkEnd: num($('r-bulkEnd').value) ?? 6, flowerWeeks: num($('r-flowerWk').value) ?? 9, autoStage: $('r-auto').checked, notes: $('r-notes').value.trim(),
    });
    const toast = $('r-toast');
    if (!pISO(r.startDate)) { toast.textContent = 'The start date is the one that matters; the rest can wait.'; return; }
    if (r.flipDate && pISO(r.flipDate) < pISO(r.startDate)) { toast.textContent = 'Flip date is before the start date.'; return; }
    if (r.harvestDate && (!r.flipDate || pISO(r.harvestDate) < pISO(r.flipDate))) { toast.textContent = 'Harvest needs a flip date before it.'; return; }
    if (r.bulkEnd < r.stretchEnd || r.flowerWeeks < r.bulkEnd) { toast.textContent = 'Weeks must run stretch → bulk → flower length in order.'; return; }
    const btn = $('r-save'); btn.disabled = true; toast.textContent = '';
    try { await saveRun(r); runDirty = false; autoStageKey = ''; await applyAutoStage(); pickWeek(); fillMixerWeeks(); fillRunForm(); renderAll(); toast.textContent = 'Run saved.'; }
    catch (err) { handleWriteError(err, toast); }
    btn.disabled = false;
  });
  $('r-archive').addEventListener('click', async () => {
    const b = $('r-archive'), toast = $('r-toast'); if (!state.run) return;
    if (b.dataset.armed !== '1') { b.dataset.armed = '1'; b.textContent = 'Really archive? It moves to Past runs.'; setTimeout(() => { b.dataset.armed = ''; b.textContent = 'Harvested: archive this run'; }, 5000); return; }
    b.disabled = true;
    const a = Object.assign({}, state.run, { harvestDate: state.run.harvestDate || todayISO(), archivedAt: new Date().toISOString() });
    try { await archiveRun(a); fillRunForm(); pickWeek(); fillMixerWeeks(); renderAll(); toast.textContent = 'Archived. Enter the next run’s start date when it goes in.'; }
    catch (err) { handleWriteError(err, toast); }
    b.disabled = false; b.dataset.armed = ''; b.textContent = 'Harvested: archive this run';
  });
  function renderBar(c) {
    const t = todayD(), start = c.d0;
    const end = c.expected ? (c.harvest && c.harvest > c.expected ? c.harvest : c.expected) : addD(t, 14);
    const total = Math.max(1, dDiff(start, end) + 1);
    let h = '<div class="tl">';
    c.segments.forEach((s) => { const to = s.to || end; const w = Math.max(0, dDiff(s.from, to) + 1) / total * 100; h += '<span class="st-' + s.stage + '" style="width:' + w.toFixed(2) + '%" title="' + s.stage + '"></span>'; });
    h += '</div>';
    if (c.phase !== 'pre') h += '<i class="now" style="left:' + Math.min(100, Math.max(0, (dDiff(start, t) + 0.5) / total * 100)).toFixed(2) + '%"></i>';
    return h;
  }
  function renderGarden() {
    const c = calendar(state.run), rows = $('g-rows'), bar = $('g-bar'), act = $('g-act'), steer = $('g-steer');
    if (!c) {
      $('g-title').textContent = 'No run on the calendar'; $('g-big').innerHTML = ''; steer.hidden = true; bar.innerHTML = ''; rows.innerHTML = ''; act.innerHTML = '';
      $('g-sub').textContent = 'Put in the day the seeds or clones went in. The flip date can wait until you do it. From those two dates this tab works out the week and stage, can drive the stage chip, and picks the mixer week.';
      renderPast(); return;
    }
    const r = c.run, t = todayD();
    $('g-title').textContent = (r.name || 'This run') + (r.strain ? ' · ' + r.strain : '');
    if (c.stage && STAGE_META[c.stage]) { steer.hidden = false; steer.textContent = STAGE_META[c.stage].name + ' · ' + (STAGE_META[c.stage].steer === 'gen' ? 'generative' : 'vegetative'); steer.className = 'steer' + (STAGE_META[c.stage].steer === 'gen' ? ' gen' : ''); } else { steer.hidden = true; }
    let big = '', sub = '';
    if (c.phase === 'pre') { big = 'Starts in ' + (1 - c.day) + ' days'; sub = 'Seeds or clones go in ' + fmtDate(toISO(c.d0)) + '.'; }
    else if (c.phase === 'done') { big = 'Harvested<small>day ' + (dDiff(c.d0, c.harvest) + 1) + '</small>'; sub = (c.flip ? Math.round(dDiff(c.flip, c.harvest) / 7 * 10) / 10 + ' weeks of flower. ' : '') + 'Archive this run to clear the calendar for the next one.'; }
    else {
      const ph = c.phase === 'flower' ? 'Flower week ' + c.week : c.phase === 'veg' ? 'Veg week ' + c.week : 'Seedling week ' + c.week;
      big = ph + '<small>' + (c.phase === 'flower' ? 'of ' + c.fw + ' · ' : '') + 'day ' + c.wday + '</small>';
      sub = 'Day ' + c.day + ' since the start. ';
      if (c.phase === 'flower') {
        if (c.over) sub += 'Past the expected harvest by ' + dDiff(c.expected, t) + ' days. ';
        else if (c.next.stage === 'harvest') sub += 'Harvest due ' + fmtDate(toISO(c.expected)) + ', ' + dDiff(t, c.expected) + ' days to go. ';
        else sub += STAGE_META[c.next.stage].name + ' from ' + fmtDate(toISO(c.next.on)) + '. Harvest due ' + fmtDate(toISO(c.expected)) + '. ';
        if (c.stage === 'stretch') sub += 'Watch the internodes: once they stop lengthening the stretch is over, whatever the week says.';
        if (c.week === c.fw) sub += 'Final week: the line’s own chart decides the finish.';
      } else if (c.phase === 'veg') { sub += 'Not flipped yet. Flip today and harvest would land about ' + fmtDate(toISO(addD(t, c.fw * 7))) + '.'; }
      else { sub += 'Veg feed from ' + fmtDate(toISO(c.vegStart)) + (r.vegDate ? '.' : ' unless you set a veg date.'); }
    }
    if (c.next && c.next.on && c.phase !== 'done') {
      const n = dDiff(t, c.next.on), what = c.next.stage === 'harvest' ? 'harvest' : STAGE_META[c.next.stage].name.toLowerCase();
      sub = (n <= 0 ? what.charAt(0).toUpperCase() + what.slice(1) + ' starts today. ' : n === 1 ? 'Tomorrow: ' + what + '. ' : n + ' days until ' + what + '. ') + sub;
    }
    $('g-big').innerHTML = big; $('g-sub').textContent = sub;
    bar.innerHTML = renderBar(c);
    let h = '';
    c.segments.forEach((s) => {
      const name = STAGE_META[s.stage].name, to = s.to;
      let st;
      if (to && t > to) st = 'done'; else if (t >= s.from) st = 'now · day ' + (dDiff(s.from, t) + 1) + (to ? ' of ' + (dDiff(s.from, to) + 1) : ''); else st = 'in ' + dDiff(t, s.from) + ' days';
      h += '<div class="row"><div class="k"><i class="dot st-' + s.stage + '"></i>' + name + '</div><div class="v" style="font-size:13px">' + shortD(s.from) + ' – ' + (to ? shortD(to) : '…') + '</div><div class="s">' + st + '</div></div>';
    });
    h += '<div class="row"><div class="k"><i class="dot" style="background:var(--fg)"></i>Harvest</div><div class="v" style="font-size:13px">' + (c.harvest ? shortD(c.harvest) : c.expected ? '~ ' + shortD(c.expected) : '—') + '</div><div class="s">' + (c.harvest ? 'done' : c.expected ? (dDiff(t, c.expected) >= 0 ? dDiff(t, c.expected) + ' days to go' : dDiff(c.expected, t) + ' days over') : 'set the flip date to project it') + '</div></div>';
    rows.innerHTML = h;
    let a = '';
    if (c.stage && STAGE_META[c.stage]) {
      if (c.stage === state.config.stage) a = '<span class="chip ok">stage chip matches</span>';
      else a = '<span class="chip high">stage chip is on ' + STAGE_META[state.config.stage].name + '</span>' + (state.readOnly ? '' : '<button type="button" class="btn sec sm" id="g-setstage" data-stage="' + c.stage + '">Set chip to ' + STAGE_META[c.stage].name + '</button>');
      if (r.autoStage) a += '<span class="note">follows the calendar</span>';
    }
    a += '<button type="button" class="btn sec sm" id="g-mix">Mix a tank for this week</button>';
    act.innerHTML = a;
    renderPast();
  }
  function renderPast() {
    const list = (state.runs || []).slice().sort((a, b) => ((b.startDate || '') > (a.startDate || '') ? 1 : -1));
    $('g-pastcount').textContent = list.length ? list.length + (list.length === 1 ? ' run' : ' runs') : '';
    $('g-past').innerHTML = list.length ? list.map((r) => {
      const fl = r.flipDate && r.harvestDate ? Math.round(dDiff(pISO(r.flipDate), pISO(r.harvestDate)) / 7 * 10) / 10 : null;
      return '<div class="entry"><div class="eh"><span class="d">' + esc(r.name || fmtDate(r.startDate)) + '</span><span class="st">' + esc(r.strain || '') + '</span></div><p class="en">' + esc(fmtDate(r.startDate)) + (r.flipDate ? ' · flipped ' + esc(fmtDate(r.flipDate)) : '') + (r.harvestDate ? ' · harvested ' + esc(fmtDate(r.harvestDate)) : '') + (fl !== null ? ' · ' + fl + ' wk of flower' : '') + '</p>' + (r.notes ? '<p class="en">' + esc(r.notes) + '</p>' : '') + '</div>';
    }).join('') : '<div class="empty">Archived runs land here with their dates and notes.</div>';
  }
  $('view-garden').addEventListener('click', (e) => {
    const s = e.target.closest('#g-setstage'); if (s) { setStage(s.dataset.stage, $('r-toast')); return; }
    if (e.target.closest('#g-mix')) { const c = calendar(state.run); const i = c ? calendarWeekIndex(mixerLine(), c) : -1; if (i >= 0) mixer.week = i; else pickWeek(); fillMixerWeeks(); renderMixer(); showTab('mixer'); window.scrollTo({ top: 0 }); }
  });
  $('t-tomixer').addEventListener('click', () => { mixerFollowStage(); showTab('mixer'); window.scrollTo({ top: 0 }); });

  // ---------- Boot ----------
  function renderAll() { renderStagebar(); fillStageSelects(); renderToday(); renderGarden(); renderMixer(); renderLog(); renderTrends(); if (state.editing === null && !$('l-date').value) $('l-date').value = todayISO(); }
  function start(hot) {
    fillStageSelects(); fillSetup(); fillTargets(); fillRunForm(); clearLogForm();
    fillMixerLines(); fillMixerWeeks(); $('mx-vol').value = mixer.vol;
    if (hot && hot.tab && TABS.includes(hot.tab)) showTab(hot.tab);
    else if (location.hash && TABS.includes(location.hash.slice(1))) showTab(location.hash.slice(1));
    if (hot && hot.vpd) { $('vpd-t').value = hot.vpd.t; $('vpd-rh').value = hot.vpd.rh; state.vpdMode = hot.vpd.mode || 'on'; }
    renderAll();
    initStore();
    initScan();
  }
  try { if (window.claude && window.claude.hot && window.claude.hot.snapshot) window.claude.hot.snapshot(() => ({ tab: state.tab, vpd: { t: $('vpd-t').value, rh: $('vpd-rh').value, mode: state.vpdMode } })); } catch (e) {}
  if (window.claude && window.claude.hot && window.claude.hot.ready) window.claude.hot.ready(start); else start((window.claude && window.claude.hot && window.claude.hot.data) || {});
})();
