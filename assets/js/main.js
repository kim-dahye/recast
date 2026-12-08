(function () {
  "use strict";
  const C = { base: "#f16033", sft: "#febf06", sftText: "#b88900", ours: "#03a99a", other: "#c3cbd0", closed: "#8a959c", grid: "#e6eaec", axis: "#8a959c", ink: "#1d2327", muted: "#5f6b73" };
  const NS = "http://www.w3.org/2000/svg";
  const $ = (id) => document.getElementById(id);
  function el(tag, attrs, parent) {
    const e = document.createElementNS(NS, tag);
    for (const k in attrs || {}) e.setAttribute(k, attrs[k]);
    if (parent) parent.appendChild(e);
    return e;
  }
  function txt(parent, x, y, s, a) {
    const t = el("text", Object.assign({ x, y, "font-size": 13.5, fill: C.muted }, a || {}), parent);
    t.textContent = s; return t;
  }
  const cw = (box, design, min) => Math.round(Math.max(min, Math.min(design, box.clientWidth || design)));
  const narrow = (W) => W < 420;
  const tip = $("tip");
  function showTip(evt, html) { tip.innerHTML = html; tip.classList.add("on"); moveTip(evt); }
  function moveTip(evt) { tip.style.left = evt.clientX + 14 + "px"; tip.style.top = evt.clientY + 14 + "px"; }
  function hideTip() { tip.classList.remove("on"); }
  function hover(node, html) {
    node.addEventListener("mouseenter", (e) => showTip(e, html));
    node.addEventListener("mousemove", moveTip);
    node.addEventListener("mouseleave", hideTip);
    node.style.cursor = "default";
  }
  function toggle(boxId, items, on, onPick) {
    const box = $(boxId);
    box.innerHTML = items.map(([k, label]) => `<button data-k="${k}" class="${k === on ? "on" : ""}">${label}</button>`).join("");
    box.querySelectorAll("button").forEach((b) => b.addEventListener("click", () => {
      box.querySelectorAll("button").forEach((x) => x.classList.remove("on")); b.classList.add("on"); onPick(b.dataset.k);
    }));
  }
  function legend(boxId, series) {
    $(boxId).innerHTML = series.map((s) => `<span><i style="background:${s.color}"></i>${s.name}</span>`).join("");
  }

  const guess = $("guess"), revealBtn = $("revealBtn");
  if (revealBtn) revealBtn.addEventListener("click", () => {
    const on = guess.classList.toggle("revealed");
    revealBtn.textContent = on ? "Hide turn 20" : "Show turn 20";
  });


  function yAxis(svg, L, R, top, bot, lo, hi, ticks, fmt) {
    const Y = (v) => bot - (bot - top) * (v - lo) / (hi - lo);
    ticks.forEach((t) => {
      el("line", { x1: L, y1: Y(t), x2: R, y2: Y(t), stroke: t === lo ? C.axis : C.grid, "stroke-width": t === lo ? 1.5 : 1 }, svg);
      txt(svg, L - 8, Y(t) + 4, fmt ? fmt(t) : String(t), { "text-anchor": "end" });
    });
    return Y;
  }
  function niceRange(vals, bLo, bHi) {
    let mn = Math.min(...vals), mx = Math.max(...vals);
    const pad = (mx - mn) * 0.04 || 0.05 * Math.abs(mx) || 1;
    mn = Math.max(bLo, mn - pad); mx = Math.min(bHi, mx + pad);
    const raw = (mx - mn) / 5, p = Math.pow(10, Math.floor(Math.log10(raw))), f = raw / p;
    const step = (f <= 1 ? 1 : f <= 2 ? 2 : f <= 2.5 ? 2.5 : f <= 5 ? 5 : 10) * p;
    const lo = Math.max(bLo, Math.floor(mn / step - 1e-9) * step), hi = Math.min(bHi, Math.ceil(mx / step + 1e-9) * step);
    const ticks = []; for (let t = lo; t <= hi + step * 1e-6; t += step) ticks.push(+t.toFixed(6));
    const dec = Math.max(0, ...ticks.map((t) => (String(t).split(".")[1] || "").length));
    return { lo, hi, ticks, tickFmt: (v) => v.toFixed(dec) };
  }
  function lineChart(box, o) {
    box.innerHTML = "";
    const W = cw(box, 1000, 300), H = o.H || 300, L = 46, R = W - (narrow(W) ? 46 : 62), top = 26, bot = H - 34;
    const svg = el("svg", { viewBox: `0 0 ${W} ${H}`, role: "img", "aria-label": o.aria }, box);
    if (o.ylab) txt(svg, 0, 12, o.ylab, { fill: C.ink, "font-size": 14, "font-weight": 600 });
    const Y = yAxis(svg, L, R, top, bot, o.lo, o.hi, o.ticks, o.tickFmt);
    const X = (v) => L + (R - L) * (v - o.x0) / (o.x1 - o.x0);
    o.xs.forEach((x) => txt(svg, X(x), bot + 22, o.xlab(x), { "text-anchor": "middle", fill: C.ink, "font-size": 14.5 }));
    const ends = [];
    o.series.forEach((s) => {
      const pts = s.vals.map((v, i) => `${X(o.xs[i])},${Y(v)}`).join(" ");
      el("polyline", { points: pts, fill: "none", stroke: s.color, "stroke-width": s.ours ? 3.5 : 2.2, "stroke-linejoin": "round", "stroke-linecap": "round" }, svg);
      s.vals.forEach((v, i) => {
        if (o.skip0 && i === 0) return;
        const c = el("circle", { cx: X(o.xs[i]), cy: Y(v), r: s.ours ? 6 : 4.5, fill: s.color, stroke: "#fff", "stroke-width": 1.5 }, svg);
        hover(c, `${s.name} · ${o.xlab(o.xs[i])}<br><b>${o.fmt(v)}</b>`);
      });
      if (s.label !== false) ends.push({ y: Y(s.vals[s.vals.length - 1]), t: o.fmt(s.vals[s.vals.length - 1]), c: s.text || s.color, b: s.ours });
    });
    ends.sort((a, b) => a.y - b.y);
    for (let i = 1; i < ends.length; i++) ends[i].y = Math.max(ends[i].y, ends[i - 1].y + 15);
    const over = ends.length ? ends[ends.length - 1].y - bot : 0;
    if (over > 0) ends.forEach((e) => { e.y -= over; });
    ends.forEach((e) => txt(svg, R + 8, e.y + 4, e.t, { fill: e.c, "font-weight": e.b ? 700 : 500, "font-size": 14 }));
  }

  const SER = { base: ["Base", C.base], sft: ["+ Standard SFT", C.sft], ours: ["+ ReCAST (Ours)", C.ours] };
  const E20 = {
    f3: { name: "FLUX.3 Klein Base", m: {
      if: { base: [49.2, 52.0, 47.6, 46.8], sft: [74.6, 77.8, 74.6, 75.4], ours: [80.2, 81.3, 78.6, 79.4] },
      cum: { base: [52.8, 10.7, 1.2, 0.0], sft: [89.3, 54.8, 27.8, 13.9], ours: [94.0, 69.0, 36.9, 19.4] },
      lp: { base: [0.112, 0.206, 0.312, 0.423], sft: [0.120, 0.195, 0.268, 0.347], ours: [0.102, 0.149, 0.183, 0.223] },
      ss: { base: [0.924, 0.885, 0.846, 0.806], sft: [0.924, 0.891, 0.860, 0.834], ours: [0.939, 0.925, 0.914, 0.905] },
      drs: { base: [4.21, 4.07, 3.76, 3.33], sft: [4.28, 4.21, 4.09, 3.97], ours: [4.28, 4.26, 4.20, 4.16] } } },
    f2: { name: "FLUX.2 Klein 9B", m: {
      if: { base: [72.2, 73.4, 67.9, 69.8], ours: [76.6, 73.8, 68.3, 69.4] },
      cum: { base: [81.7, 46.4, 17.5, 7.5], ours: [88.1, 48.8, 23.0, 11.5] },
      lp: { base: [0.275, 0.497, 0.661, 0.762], ours: [0.070, 0.097, 0.122, 0.140] },
      ss: { base: [0.780, 0.692, 0.635, 0.606], ours: [0.955, 0.951, 0.945, 0.942] },
      drs: { base: [4.08, 3.44, 3.04, 2.87], ours: [4.31, 4.29, 4.28, 4.24] } } },
    q25: { name: "Qwen-Image-Edit-2511", m: {
      if: { base: [83.3, 84.1, 83.3, 81.7], ours: [84.1, 88.1, 82.1, 85.3] },
      cum: { base: [94.8, 67.1, 51.2, 32.1], ours: [95.2, 75.0, 52.0, 36.9] },
      lp: { base: [0.283, 0.390, 0.467, 0.529], ours: [0.230, 0.314, 0.384, 0.452] },
      ss: { base: [0.798, 0.778, 0.763, 0.755], ours: [0.857, 0.831, 0.804, 0.781] },
      drs: { base: [4.21, 4.06, 3.85, 3.68], ours: [4.26, 4.18, 4.05, 3.97] } } },
    q21: { name: "Qwen-Image-2.1", m: {
      if: { base: [65.9, 64.7, 62.3, 61.9], ours: [72.6, 77.4, 66.7, 69.0] },
      cum: { base: [78.6, 30.6, 11.1, 3.2], ours: [86.9, 49.6, 22.6, 9.5] },
      lp: { base: [0.244, 0.363, 0.458, 0.528], ours: [0.203, 0.275, 0.317, 0.360] },
      ss: { base: [0.784, 0.735, 0.710, 0.696], ours: [0.876, 0.861, 0.854, 0.848] },
      drs: { base: [4.13, 4.05, 3.90, 3.80], ours: [4.28, 4.22, 4.10, 3.94] } } },
  };
  const MET = {
    if: { name: "Per-turn IF", ylab: "Per-turn IF (%), higher is better", b: [0, 100], fmt: (v) => v.toFixed(1) },
    cum: { name: "Cumulative IF", ylab: "Cumulative IF (%), higher is better", b: [0, 100], fmt: (v) => v.toFixed(1) },
    lp: { name: "Background LPIPS", ylab: "Background LPIPS, lower is better", b: [0, 1], fmt: (v) => v.toFixed(3) },
    ss: { name: "Background SSIM", ylab: "Background SSIM, higher is better", b: [0, 1], fmt: (v) => v.toFixed(3) },
    drs: { name: "DRS", ylab: "DRS, higher is better", b: [1, 5], fmt: (v) => v.toFixed(2) },
  };
  let e20bb = "f3", e20m = "if";
  function drawE20() {
    const box = $("e20Chart"); if (!box) return;
    const d = E20[e20bb].m[e20m], m = MET[e20m];
    const series = Object.keys(d).map((k) => ({ name: SER[k][0], color: SER[k][1], text: k === "sft" ? C.sftText : SER[k][1], vals: d[k], ours: k === "ours" }));
    const r = niceRange(series.flatMap((s) => s.vals), m.b[0], m.b[1]);
    lineChart(box, { H: 360, xs: [5, 10, 15, 20], x0: 5, x1: 20, xlab: (t) => "Turn " + t, lo: r.lo, hi: r.hi, ticks: r.ticks, tickFmt: r.tickFmt, fmt: m.fmt, ylab: m.ylab, series, aria: `${m.name} on EdiVal-20, ${E20[e20bb].name}` });
    legend("e20Legend", series);
  }
  toggle("e20Bb", Object.keys(E20).map((k) => [k, E20[k].name]), e20bb, (k) => { e20bb = k; drawE20(); });
  toggle("e20M", Object.keys(MET).map((k) => [k, MET[k].name]), e20m, (k) => { e20m = k; drawE20(); });
  drawE20();

  const NOOP = {
    f3: [["Base", "base", [0, 0.315, 0.790, 0.935]], ["+ Standard SFT", "sft", [0, 0.229, 0.762, 0.574]], ["+ ReCAST (Ours)", "ours", [0, 0.011, 0.017, 0.024]]],
    f2: [["Base", "base", [0, 0.732, 1.130, 0.916]], ["+ Emu Edit (thresholding)", "other", [0, 0.165, 0.197, 0.212]], ["+ VAE-LFA", "other", [0, 0.532, 0.772, 0.869]], ["+ FreqEdit", "other", [0, 0.577, 0.763, 0.835]], ["+ MT-OPSD", "other", [0, 0.658, 0.827, 0.902]], ["+ TailSteer", "other", [0, 0.468, 0.805, 0.960]], ["+ ReCAST (Ours)", "ours", [0, 0.011, 0.010, 0.011]]],
  };
  let noopBb = "f3";
  function drawNoop() {
    const box = $("noopChart"); if (!box) return;
    const series = NOOP[noopBb].map(([n, k, v]) => ({ name: n, color: k === "other" ? C.other : C[k], text: k === "sft" ? C.sftText : C[k], vals: v, ours: k === "ours", label: k !== "other" }));
    lineChart(box, { xs: [0, 20, 50, 100], x0: 0, x1: 100, xlab: (t) => (t === 0 ? "Turn 0" : String(t)), lo: 0, hi: 1.2, ticks: [0, 0.3, 0.6, 0.9, 1.2], tickFmt: (v) => v.toFixed(1), fmt: (v) => v.toFixed(3), ylab: "Median LPIPS, lower is better", series, skip0: true, aria: "Median LPIPS against the original over 100 turns without edits" });
    legend("noopLegend", series);
  }
  toggle("noopBb", [["f3", "FLUX.3 Klein Base"], ["f2", "FLUX.2 Klein 9B"]], noopBb, (k) => { noopBb = k; drawNoop(); });
  drawNoop();

  const TAB3 = [
    ["Closed-source models (released outputs)"],
    ["Nano Banana 2", [78.9, 62.8, 48.6], [93.5, 90.5, 88.6], 75.6, "closed"],
    ["GPT Image 1.5", [78.8, 61.8, 47.3], [94.5, 91.2, 88.5], 75.4, "closed"],
    ["FLUX.2-max", [79.3, 60.8, 46.1], [92.9, 88.3, 85.8], 74.0, "closed"],
    ["Seedream 4.0", [79.3, 61.1, 45.0], [92.5, 88.0, 85.9], 73.7, "closed"],
    ["Nano Banana", [69.6, 52.4, 33.6], [93.9, 90.5, 89.5], 68.2, "closed"],
    ["GPT Image 1", [76.1, 56.0, 39.7], [81.0, 77.8, 75.5], 66.4, "closed"],
    ["FLUX.1 Kontext-max", [64.6, 44.8, 28.4], [93.9, 90.9, 88.4], 64.0, "closed"],
    ["Gemini 2.0 Flash", [59.1, 39.0, 19.8], [90.6, 85.1, 80.9], 56.9, "closed"],
    ["Open-source models"],
    ["InstructPix2Pix", [25.7, 4.9, 0.2], [76.9, 68.4, 60.3], 22.0],
    ["MagicBrush", [30.1, 10.3, 1.4], [87.0, 81.3, 76.9], 30.2],
    ["UltraEdit", [36.2, 6.6, 0.5], [86.8, 84.5, 82.4], 28.8],
    ["OmniGen", [47.4, 16.1, 4.0], [93.0, 88.4, 83.9], 40.8],
    ["AnyEdit", [25.5, 6.3, 2.1], [86.4, 78.9, 70.1], 27.1],
    ["Step1X-Edit", [61.0, 25.5, 8.7], [92.8, 88.5, 85.2], 50.0],
    ["FLUX.1 Kontext-dev", [50.4, 24.5, 8.4], [95.3, 92.2, 90.2], 48.1],
    ["VINCIE", [47.0, 19.4, 6.8], [86.1, 81.2, 78.3], 42.1],
    ["MT Forcing", [79.4, 58.4, 41.8], [90.8, 88.3, 87.7], 72.4],
    ["Qwen-Image-Edit", [73.8, 42.7, 20.3], [84.2, 80.5, 78.0], 59.1],
    ["Qwen-Image-Edit-2511", null, null, null, "q25"],
    ["Qwen-Image-Edit-2511", [79.2, 61.7, 46.2], [94.1, 89.8, 87.1], 74.7, "base", "q25"],
    ["+ ReCAST (Ours)", [81.6, 62.4, 46.7], [93.4, 90.1, 89.1], 75.6, "ours", "q25"],
    ["FLUX.2 Klein 9B", null, null, null, "f2"],
    ["FLUX.2 Klein 9B", [68.0, 47.6, 28.7], [93.7, 89.0, 85.5], 64.8, "base", "f2"],
    ["+ MT-OPSD", [68.2, 46.9, 28.9], [94.0, 89.8, 86.6], 65.0, "other", "f2"],
    ["+ VAE-LFA", [68.2, 47.9, 28.5], [93.7, 89.5, 86.1], 65.0, "other", "f2"],
    ["+ Emu Edit (thresholding)", [67.7, 43.7, 23.8], [94.3, 90.6, 88.0], 62.8, "other", "f2"],
    ["+ FreqEdit", [63.6, 41.6, 25.2], [94.1, 90.2, 87.9], 61.9, "other", "f2"],
    ["+ TailSteer", [68.4, 46.7, 27.4], [94.2, 90.0, 87.3], 64.7, "other", "f2"],
    ["+ ReCAST (Ours)", [70.3, 49.5, 31.5], [95.4, 93.2, 91.8], 67.9, "ours", "f2"],
    ["Qwen-Image-2.1", null, null, null, "q21"],
    ["Qwen-Image-2.1", [63.6, 40.6, 24.0], [96.4, 93.5, 91.3], 62.2, "base", "q21"],
    ["+ TailSteer", [62.6, 39.7, 23.4], [97.0, 94.2, 92.3], 61.9, "other", "q21"],
    ["+ ReCAST (Ours)", [74.8, 53.1, 33.6], [94.6, 90.1, 88.1], 69.2, "ours", "q21"],
    ["FLUX.3 Klein Base", null, null, null, "f3"],
    ["FLUX.3 Klein Base", [52.3, 27.8, 13.5], [96.2, 94.3, 92.4], 52.5, "base", "f3"],
    ["+ Self-rollout", [67.0, 44.4, 29.2], [95.1, 90.9, 87.5], 64.6, "other", "f3"],
    ["+ Standard SFT", [72.2, 51.6, 32.3], [94.7, 91.4, 88.9], 68.3, "sft", "f3"],
    ["+ ReCAST (Ours)", [73.3, 55.2, 37.4], [94.3, 91.0, 89.2], 70.6, "ours", "f3"],
    ["+ Upsampler", [74.7, 57.3, 42.7], [95.2, 92.0, 89.9], 73.0, "base", "f3"],
    ["+ ReCAST (Ours) + Upsampler", [80.9, 64.2, 50.0], [94.5, 91.1, 88.6], 76.8, "ours", "f3"],
  ];
  const BB = [["f3", "FLUX.3 Klein Base"], ["f2", "FLUX.2 Klein 9B"], ["q25", "Qwen-Image-Edit-2511"], ["q21", "Qwen-Image-2.1"]];
  let evBb = "f3";
  function drawEv() {
    const box = $("evChart"); if (!box) return; box.innerHTML = "";
    const rows = TAB3.filter((r) => r[4] === "closed").slice(0, 4).concat(TAB3.filter((r) => r[1] && r[5] === evBb));
    const W = cw(box, 1000, 300), rh = 30, gap = 14, top = 6, H = top + rows.length * rh + gap + 26;
    const L = narrow(W) ? 150 : 222, R = W - 46, svg = el("svg", { viewBox: `0 0 ${W} ${H}`, role: "img", "aria-label": "EdiVal-Bench Overall score" }, box);
    const A = 40, B = 80, X = (v) => L + (R - L) * (v - A) / (B - A);
    [40, 50, 60, 70, 80].forEach((t) => {
      el("line", { x1: X(t), y1: top, x2: X(t), y2: H - 22, stroke: t > A ? C.grid : C.axis, "stroke-width": t > A ? 1 : 1.5 }, svg);
      txt(svg, X(t), H - 6, String(t), { "text-anchor": "middle" });
    });
    rows.forEach((r, i) => {
      const y = top + i * rh + (i >= 4 ? gap : 0), kind = r[4];
      const col = kind === "closed" ? C.closed : kind === "other" ? C.other : C[kind];
      const name = narrow(W) ? r[0].replace(" (Ours)", "").replace("(thresholding)", "(thr.)") : r[0];
      txt(svg, L - 10, y + rh / 2 + 4, name, { "text-anchor": "end", fill: C.ink, "font-size": narrow(W) ? 12.5 : 14.5, "font-weight": kind === "ours" ? 700 : 400 });
      const b = el("rect", { x: X(A), y: y + 5, width: X(r[3]) - X(A), height: rh - 10, rx: 3, fill: kind === "other" ? "#fff" : col, stroke: kind === "other" ? "#aeb8be" : "none", "stroke-width": 1.5 }, svg);
      hover(b, `${r[0]}<br>Overall <b>${r[3].toFixed(1)}</b><br>IF ${r[1].join(" / ")}<br>CC ${r[2].join(" / ")}`);
      txt(svg, X(r[3]) + 6, y + rh / 2 + 4, r[3].toFixed(1), { fill: C.ink, "font-weight": kind === "ours" ? 700 : 400, "font-size": 14 });
    });
  }
  toggle("evBb", BB, evBb, (k) => { evBb = k; drawEv(); });
  drawEv();

  function table(id, title, head, rows) {
    const box = $(id); if (!box) return;
    box.innerHTML = `<h3 style="font-size:19px;margin:18px 0 8px">${title}</h3><table class="res"><thead><tr>${head.map((h) => `<th>${h}</th>`).join("")}</tr></thead><tbody>${rows}</tbody></table>`;
  }
  const f1 = (v) => v.toFixed(1);
  table("tabEv", "Results on EdiVal-Bench (%)",
    ["Model", "IF T1", "IF T2", "IF T3", "CC T1", "CC T2", "CC T3", "Overall"],
    TAB3.map((r) => {
      if (!r[1]) return `<tr class="group"><td colspan="8">${r[0]}</td></tr>`;
      return `<tr class="${r[4] === "ours" ? "ours" : ""}"><td>${r[0]}</td>${r[1].concat(r[2]).map((v) => `<td>${f1(v)}</td>`).join("")}<td>${f1(r[3])}</td></tr>`;
    }).join(""));
  const T20 = [
    ["FLUX.3 Klein Base"], ["Base", 46.8, 0.0, 0.423, 0.806, 3.33, 4.4], ["+ ReCAST (Ours)", 79.4, 19.4, 0.223, 0.905, 4.16, 43.2, 1],
    ["FLUX.2 Klein 9B"], ["Base", 69.8, 7.5, 0.762, 0.606, 2.87, 0.4], ["+ Emu Edit (thresholding)", 36.5, 0.0, 0.395, 0.829, 3.27, 7.0], ["+ VAE-LFA", 67.5, 8.7, 0.560, 0.722, 3.02, 1.3],
    ["+ FreqEdit", 63.1, 3.6, 0.570, 0.706, 3.78, 1.3], ["+ MT-OPSD", 66.7, 7.5, 0.585, 0.775, 3.22, 1.7], ["+ TailSteer", 67.9, 8.3, 0.561, 0.746, 3.51, 2.6], ["+ ReCAST (Ours)", 69.4, 11.5, 0.140, 0.942, 4.24, 52.8, 1],
    ["Qwen-Image-Edit-2511"], ["Base", 81.7, 32.1, 0.529, 0.755, 3.68, 1.3], ["+ ReCAST (Ours)", 85.3, 36.9, 0.452, 0.781, 3.97, 9.6, 1],
    ["Qwen-Image-2.1"], ["Base", 61.9, 3.2, 0.528, 0.696, 3.80, 0.9], ["+ TailSteer", 60.7, 1.2, 0.475, 0.730, 3.91, 2.2], ["+ ReCAST (Ours)", 69.0, 9.5, 0.360, 0.848, 3.94, 17.0, 1],
  ];
  table("tabT20", "EdiVal-20 at turn 20. Joint success: successful turn-20 instruction following and background LPIPS ≤ 0.2",
    ["Model", "IF (%) ↑", "Cum. IF (%) ↑", "LPIPS ↓", "SSIM ↑", "DRS ↑", "Joint (%) ↑"],
    T20.map((r) => r.length === 1 ? `<tr class="group"><td colspan="7">${r[0]}</td></tr>`
      : `<tr class="${r[7] ? "ours" : ""}"><td>${r[0]}</td><td>${f1(r[1])}</td><td>${f1(r[2])}</td><td>${r[3].toFixed(3)}</td><td>${r[4].toFixed(3)}</td><td>${r[5].toFixed(2)}</td><td>${f1(r[6])}</td></tr>`).join(""));

  const HERO = window.HERO || [];
  const EX = HERO.map((h) => ({ label: h.name, story: h }));
  const scrub = $("scrub"), range = $("turnRange"), lab = $("turnLab"), play = $("playBtn");
  const triBox = $("triBox"), swipeBox = $("swipeBox"), swipe = $("swipe"), swA = $("swA"), swB = $("swB");
  const ims = { r: $("imR"), g: $("imG"), n: $("imN") };
  const NAMES = { r: "ReCAST", g: "GPT Image 2.5", n: "Nano Banana 2" };
  const still = matchMedia("(prefers-reduced-motion: reduce)").matches;
  let cur = null, timer = null, inView = false, userStopped = false, view = "tri", other = "g";
  const frame = (h, m, t) => `assets/stories/${h.id}/${m}/${t}.jpg`;
  function setTurn(t) {
    const h = cur.story, T = h.turns;
    range.max = T; range.value = t; lab.textContent = `Turn ${t} / ${T}`;
    $("turnNo").textContent = t ? `Turn ${t}` : "Start";
    $("turnIns").textContent = t ? (h.ins[t - 1] || "").split(" Keep the same")[0] : "Original image";
    if (view === "tri") for (const m in ims) { ims[m].src = frame(h, m, t); ims[m].width = h.w; ims[m].height = h.h; }
    else {
      swA.src = frame(h, "r", t); swB.src = frame(h, other, t);
      swA.alt = `${cur.label}, turn ${t}, ReCAST`; swB.alt = `${cur.label}, turn ${t}, ${NAMES[other]}`;
    }
  }
  function stop() { clearInterval(timer); timer = null; play.innerHTML = '<i class="fas fa-play"></i>'; play.setAttribute("aria-label", "Play"); }
  function start() {
    const T = cur.story.turns;
    if (+range.value >= T) setTurn(0);
    play.innerHTML = '<i class="fas fa-pause"></i>'; play.setAttribute("aria-label", "Pause");
    timer = setInterval(() => { const t = +range.value + 1; setTurn(t); if (t >= T) stop(); }, 800);
  }
  function showEx(i) {
    stop(); cur = EX[i];
    document.querySelectorAll("#exTabs button").forEach((b) => { const on = +b.dataset.i === i; b.classList.toggle("on", on); b.setAttribute("aria-selected", on); });
    ims.r.alt = `${cur.label}, ReCAST`; ims.g.alt = `${cur.label}, GPT Image 2.5`; ims.n.alt = `${cur.label}, Nano Banana 2`;
    swipe.style.aspectRatio = `${cur.story.w} / ${cur.story.h}`; swipe.style.maxWidth = `${Math.min(760, Math.round(560 * cur.story.w / cur.story.h))}px`;
    for (let t = 0; t <= cur.story.turns; t++) for (const m in ims) { const im = new Image(); im.src = frame(cur.story, m, t); }
    setTurn(still ? cur.story.turns : 0); if (!still && inView) start();
  }
  function setView(v) {
    view = v; triBox.hidden = v !== "tri"; swipeBox.hidden = v !== "swipe"; $("cmpToggle").hidden = v !== "swipe";
    document.querySelectorAll("#viewToggle button").forEach((b) => b.classList.toggle("on", b.dataset.v === v));
    if (cur) setTurn(+range.value);
  }
  function setOther(m) {
    other = m; $("swTagR").textContent = NAMES[m];
    document.querySelectorAll("#cmpToggle button").forEach((b) => b.classList.toggle("on", b.dataset.m === m));
    if (cur) setTurn(+range.value);
  }
  function setSplit(p) {
    p = Math.max(0, Math.min(100, p));
    swipe.style.setProperty("--x", p + "%"); swipe.setAttribute("aria-valuenow", Math.round(p));
  }
  if (swipe) {
    let drag = false;
    const at = (e) => { const r = swipe.getBoundingClientRect(); setSplit(((e.clientX - r.left) / r.width) * 100); };
    swipe.addEventListener("pointerdown", (e) => { drag = true; swipe.setPointerCapture(e.pointerId); at(e); });
    swipe.addEventListener("pointermove", (e) => { if (drag) at(e); });
    swipe.addEventListener("pointerup", () => { drag = false; });
    swipe.addEventListener("pointercancel", () => { drag = false; });
    swipe.addEventListener("keydown", (e) => {
      const v = parseFloat(swipe.style.getPropertyValue("--x")) || 50;
      if (e.key === "ArrowLeft") { setSplit(v - 5); e.preventDefault(); }
      if (e.key === "ArrowRight") { setSplit(v + 5); e.preventDefault(); }
    });
    setSplit(50);
  }
  if (range && EX.length) {
    $("exTabs").innerHTML = EX.map((e, i) =>
      `<button type="button" role="tab" data-i="${i}"><img src="${frame(e.story, "r", 0)}" width="${e.story.w}" height="${e.story.h}" alt="" loading="lazy" /><span>${e.label}</span></button>`).join("");
    document.querySelectorAll("#exTabs button").forEach((b) => b.addEventListener("click", () => { userStopped = false; showEx(+b.dataset.i); }));
    document.querySelectorAll("#viewToggle button").forEach((b) => b.addEventListener("click", () => setView(b.dataset.v)));
    document.querySelectorAll("#cmpToggle button").forEach((b) => b.addEventListener("click", () => setOther(b.dataset.m)));
    play.addEventListener("click", () => { if (timer) { stop(); userStopped = true; } else { userStopped = false; start(); } });
    range.addEventListener("input", () => { stop(); userStopped = true; setTurn(+range.value); });
    if ("IntersectionObserver" in window) {
      new IntersectionObserver(([e]) => {
        inView = e.isIntersecting;
        if (still || !cur) return;
        if (inView) { if (!timer && !userStopped && +range.value < cur.story.turns) start(); }
        else if (timer) stop();
      }, { threshold: 0.4 }).observe($("exBox"));
    } else inView = true;
    showEx(0);
  }

  const hv = $("heroVideo");
  if (hv) {
    let userPaused = false, auto = false;
    hv.addEventListener("pause", () => { if (!auto) userPaused = true; auto = false; });
    hv.addEventListener("play", () => { userPaused = false; });
    if (!still && "IntersectionObserver" in window) {
      new IntersectionObserver(([e]) => {
        if (e.isIntersecting) { if (!userPaused) hv.play().catch(() => {}); }
        else if (!hv.paused) { auto = true; hv.pause(); }
      }, { threshold: 0.25 }).observe(hv);
    }
  }

  document.querySelectorAll(".fv").forEach((fv) => {
    const tabs = [...fv.querySelectorAll(".fv-tabs button")], panels = [...fv.querySelectorAll(".fv-panel")];
    tabs.forEach((b, i) => b.addEventListener("click", () => {
      tabs.forEach((x, k) => { x.classList.toggle("on", k === i); x.setAttribute("aria-selected", k === i); });
      panels.forEach((p, k) => { p.hidden = k !== i; });
    }));
  });

  let rt = null;
  window.addEventListener("resize", () => { clearTimeout(rt); rt = setTimeout(() => { drawE20(); drawNoop(); drawEv(); }, 150); });
  const cp = $("copyBib");
  if (cp) cp.addEventListener("click", async () => {
    try { await navigator.clipboard.writeText($("bibText").textContent); cp.textContent = "Copied"; }
    catch (e) { cp.textContent = "Select to copy"; }
    setTimeout(() => { cp.textContent = "Copy"; }, 1800);
  });

  const FILL = 0.6;
  const WS = [];
  for (let k = 1; k <= 8; k++) { const v = k * 0.25; if (v <= 1) WS.push(-v); WS.push(v); }
  const BLOCKS = "p, li, figcaption, .prob span:not(.ic)";
  const SKIP = "pre, table, .tri, .quad, .legend, .chart, .toggle, .tabs, .fv-tabs, .dstats, .num, .big, .instr, .meta";
  function lines(el) {
    const r = document.createRange(); r.selectNodeContents(el);
    const ls = [];
    for (const x of r.getClientRects()) {
      if (x.width < 0.5 || x.height < 4) continue;
      const L = ls.find((l) => x.top < l.bottom - 4 && x.bottom > l.top + 4);
      if (L) { L.left = Math.min(L.left, x.left); L.right = Math.max(L.right, x.right); L.bottom = Math.max(L.bottom, x.bottom); }
      else ls.push({ top: x.top, bottom: x.bottom, left: x.left, right: x.right });
    }
    return ls.sort((a, b) => a.top - b.top);
  }
  function measure(el, w) { const ls = lines(el), l = ls[ls.length - 1]; return { n: ls.length, f: l ? (l.right - l.left) / w : 1 }; }
  function fixLastLine(el) {
    const st = el.style; st.letterSpacing = st.wordSpacing = "";
    if (!el.offsetParent || el.closest(SKIP) || el.textContent.trim().split(/\s+/).length < 4) return;
    const cs = getComputedStyle(el), pl = parseFloat(cs.paddingLeft), pr = parseFloat(cs.paddingRight);
    const w = el.clientWidth - pl - pr; if (w <= 0) return;
    const m0 = measure(el, w); el.dataset.w0 = w;
    if (m0.n < 2 || m0.f >= FILL) return;
    for (const ws of WS) {
      st.letterSpacing = ws < 0 ? (ws * 0.08).toFixed(3) + "px" : ""; st.wordSpacing = ws + "px";
      const m = measure(el, w);
      if (m.n < 2 || (m.f >= FILL && m.n <= m0.n + 1)) return;
    }
    st.letterSpacing = st.wordSpacing = "";
  }
  function fixAll() { document.querySelectorAll(BLOCKS).forEach(fixLastLine); }
  const later = () => requestAnimationFrame(() => requestAnimationFrame(fixAll));
  (document.fonts ? document.fonts.ready : Promise.resolve()).then(later);
  let ft = null;
  window.addEventListener("resize", () => { clearTimeout(ft); ft = setTimeout(fixAll, 200); });
  document.addEventListener("click", (e) => { if (e.target.closest(".fv-tabs button, #revealBtn, summary")) later(); });
  document.querySelectorAll("details").forEach((d) => d.addEventListener("toggle", later));
})();
