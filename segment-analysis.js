(function segmentAnalysis() {
  const mountain = false;
  const profile = document.getElementById("profile"),
    host = mountain ? profile : profile.parentElement;
  const css = document.createElement("style");
  css.textContent =
    '.sa-panel{margin:12px 0;padding:10px 12px;border:1px solid #d7e1df;border-radius:9px;background:#f8faf8}.sa-fields{display:flex;gap:12px;flex-wrap:wrap;align-items:end}.sa-fields label{flex:1;min-width:100px;margin:4px 0}.sa-fields input{width:100%;max-width:180px}.sa-stats{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:6px;margin-top:8px}.sa-stats div{padding:6px;background:white;border-radius:6px;border:1px solid #d7e1df;min-width:0}.sa-stats b{display:block;font-size:clamp(12px,3.8vw,16px);line-height:1.2;white-space:nowrap}.sa-overlay{position:absolute;z-index:3;touch-action:none;cursor:crosshair;user-select:none}.sa-range{position:absolute;top:0;bottom:0;background:#c6aa7744;border-left:2px solid #855b16;border-right:2px solid #855b16;pointer-events:none}.sa-handle{position:absolute;top:0;bottom:0;width:28px;transform:translateX(-50%);cursor:ew-resize;touch-action:none;background:transparent;border:0;padding:0}.sa-handle:before{content:"";position:absolute;left:8px;top:0;width:12px;height:20px;background:#855b16;border:2px solid white;border-radius:4px}.sa-overlay[hidden],.sa-body[hidden]{display:none}';
  document.head.append(css);
  host.style.position = "relative";
  const overlay = document.createElement("div");
  overlay.className = "sa-overlay";
  overlay.hidden = true;
  Object.assign(overlay.style, {
    left: "44px",
    right: "14px",
    top: "13px",
    bottom: "26px",
  });
  overlay.innerHTML =
    '<div class="sa-range"></div><button class="sa-handle" aria-label="Início do segmento"></button><button class="sa-handle" aria-label="Fim do segmento"></button>';
  host.append(overlay);
  const panel = document.createElement("details");
  panel.className = "sa-panel";
  panel.innerHTML =
    '<summary>Segment Analysis</summary><div class="sa-body" hidden><div class="sa-fields"><label>Início (km)<br><input class="sa-start" type="number" min="0" step="any" inputmode="decimal"></label><label>Fim (km)<br><input class="sa-end" type="number" min="0" step="any" inputmode="decimal"></label><button class="sa-full" aria-label="Percurso completo" title="Percurso completo">All</button></div><small hidden>Arrasta os limites no perfil ou seleciona um novo intervalo. Distâncias relativas ao perfil apresentado.</small><div class="sa-stats" aria-live="polite"></div><small class="sa-note" hidden></small></div>';
  document.getElementById("stages").before(panel);
  const q = (x) => panel.querySelector(x),
    enable = panel,
    body = q(".sa-body"),
    start = q(".sa-start"),
    end = q(".sa-end"),
    stats = q(".sa-stats"),
    note = q(".sa-note"),
    range = overlay.firstElementChild,
    handles = overlay.querySelectorAll("button");
  let pieces = [],
    total = 0,
    axis = 0,
    a = 0,
    b = 0,
    selectionLayer = null,
    signature = "",
    drag = null;
  const clamp = (v, l, h) => Math.max(l, Math.min(h, v)),
    number = (v) => Math.round(v * 100000) / 100000;
  css.textContent += `
  .sa-picks{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,290px),1fr));gap:8px;margin-bottom:10px}
  .sa-picks label{display:grid;gap:3px;min-width:0;font-weight:600}
  .sa-picks select{width:100%;min-width:0;font-weight:400;font-size:16px;text-overflow:ellipsis}
  .sa-body .sa-note,.sa-body .method{display:block;line-height:1.45;margin:8px 0}
  .sa-body .climbs{border-top:1px solid var(--line);margin-top:12px}
  .sa-body .climbs summary{padding:12px 0;font-size:15px}
  .climbs button{display:block;width:100%;text-align:left;white-space:normal;margin:5px 0}
  .climbs button[aria-pressed=true]{border:2px solid #17666d;background:#e6f4f3}
  .sa-stats small{font-size:12px}
  `;
  const picks = document.createElement("div");
  picks.className = "sa-picks";
  picks.innerHTML =
    '<label>From<select id="saFrom"></select></label><label>To<select id="saTo"></select></label>';
  body.prepend(picks);
  const [from, to] = picks.querySelectorAll("select");
  note.hidden = false;
  const climbs = document.createElement("details");
  climbs.className = "climbs";
  climbs.innerHTML =
    '<summary></summary><small class="method">Deteção experimental em toda a vista ativa. Mínimo de 500 m, 100 m de ganho líquido e 4% de declive médio. Uma descida de 30 m desde o máximo separa duas subidas. Seleciona uma para a analisar.</small><div></div>';
  body.append(climbs);
  const descents = climbs.cloneNode(true);
  descents.classList.add("descents");
  descents.querySelector(".method").textContent =
    "Deteção experimental em toda a vista ativa. Mínimo de 500 m, 100 m de perda líquida e 4% de declive médio em descida. Uma subida de 30 m desde o mínimo separa duas descidas. Seleciona uma para a analisar.";
  body.append(descents);
  const kmText = (v) =>
    v.toLocaleString("pt-PT", {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    }) + " km";
  const percent = (v) =>
    v.toLocaleString("pt-PT", {
      minimumFractionDigits: 1,
      maximumFractionDigits: 1,
    }) + "%";
  function findSlopes(sign) {
    const result = [];
    for (const { p } of pieces) {
      let foot = null,
        peak = null;
      function finish() {
        if (!foot) return;
        const length = peak[3] - foot[3],
          gain = sign * (peak[2] - foot[2]);
        if (length >= 0.5 && gain >= 100 && gain >= 40 * length)
          result.push({ lo: foot[3], hi: peak[3], length, gain });
        foot = peak = null;
      }
      for (const pt of p) {
        if (!Number.isFinite(pt[2])) {
          finish();
          continue;
        }
        if (peak && sign * (peak[2] - pt[2]) >= 30) finish();
        if (!foot || sign * (pt[2] - foot[2]) <= 0) foot = peak = pt;
        if (sign * (pt[2] - peak[2]) > 0) peak = pt;
      }
      finish();
    }
    return result;
  }
  let detected = [];
  function prepareChoices() {
    const options = current.wps
      .map((w, i) => ({ k: w.k, label: i + 1 + ". " + w.name }))
      .sort((x, y) => x.k - y.k);
    for (const sel of [from, to]) {
      sel.replaceChildren(new Option("Manual", ""));
      sel.options[0].disabled = true;
      const add = (name, k) =>
        sel.add(new Option(name + " · " + kmText(k), String(k)));
      if (sel === from) add("Início", 0);
      for (const w of options)
        if (sel === from ? w.k < total : w.k > 0) add(w.label, w.k);
      if (sel === to) {
        add("Fim", total);
        sel.selectedIndex = sel.options.length - 1;
      }
    }
    prepareSlopes();
  }
  function prepareSlopes() {
    detected = [];
    renderSlopes(climbs, 1, "Subidas");
    renderSlopes(descents, -1, "Descidas");
  }
  function renderSlopes(section, sign, label) {
    const slopes = findSlopes(sign),
      climbList = section.lastElementChild;
    section.firstElementChild.textContent = label + " · " + slopes.length;
    climbList.replaceChildren(
      ...slopes.map(({ lo, hi, length, gain }, i) => {
        const btn = document.createElement("button");
        btn.textContent =
          i +
          1 +
          " · " +
          kmText(lo) +
          " → " +
          kmText(hi) +
          " · " +
          kmText(length) +
          (sign > 0 ? " · Δh +" : " · Δh −") +
          Math.round(gain) +
          " m · " +
          percent((sign * gain) / (10 * length));
        btn.onclick = () => {
          apply(lo, hi);
          frameSelection();
        };
        detected.push({ lo, hi, btn });
        return btn;
      }),
    );
    if (!slopes.length)
      climbList.textContent = current.complete
        ? "Sem " + label.toLowerCase() + " que cumpram os critérios."
        : "Altimetria incompleta. Sem " +
          label.toLowerCase() +
          " identificadas nos dados disponíveis.";
  }
  function frameSelection() {
    const bounds = L.latLngBounds([]);
    selectionLayer?.eachLayer((l) => {
      if (l.getBounds) bounds.extend(l.getBounds());
    });
    if (bounds.isValid())
      map.fitBounds(bounds, { padding: [36, 36], maxZoom: 16 });
  }
  from.onchange = () => {
    const v = Number(from.value);
    apply(v, v >= b ? total : b);
    frameSelection();
  };
  to.onchange = () => {
    const v = Number(to.value);
    apply(v <= a ? 0 : a, v);
    frameSelection();
  };
  function reflect() {
    for (const [sel, v] of [
      [from, a],
      [to, b],
    ]) {
      if (sel.value !== "" && +sel.value === v) continue;
      sel.value =
        Array.from(sel.options).find((o) => o.value !== "" && +o.value === v)
          ?.value ?? "";
    }
    detected.forEach(({ lo, hi, btn }) =>
      btn.setAttribute("aria-pressed", String(lo === a && hi === b)),
    );
  }
  function getData() {
    if (!current) return { pieces: [], total: 0, axis: 0, key: "" };
    return {
      pieces: current.segments.map((s) => ({
        p: s.map((p) => [p.lat, p.lon, p.z, p.k]),
        offset: 0,
      })),
      total: current.k,
      axis: current.k,
      key: activeKey,
    };
  }
  function cut(p, off, lo, hi) {
    const result = [];
    for (let i = 1; i < p.length; i++) {
      const u = p[i - 1],
        v = p[i],
        x = off + u[3],
        y = off + v[3];
      if (y < x || y < lo || x > hi) continue;
      if (y === x) {
        if (x >= lo && x <= hi) {
          if (!result.length) result.push(u.slice());
          result.push(v.slice());
        }
        continue;
      }
      const l = Math.max(x, lo),
        h = Math.min(y, hi);
      if (h <= l) continue;
      const interp = (t) => [
        u[0] + (v[0] - u[0]) * t,
        u[1] + (v[1] - u[1]) * t,
        Number.isFinite(u[2]) && Number.isFinite(v[2])
          ? u[2] + (v[2] - u[2]) * t
          : t === 0
            ? u[2]
            : t === 1
              ? v[2]
              : null,
        x + (y - x) * t,
      ];
      if (!result.length) result.push(interp((l - x) / (y - x)));
      result.push(interp((h - x) / (y - x)));
    }
    return result;
  }
  function clearMap() {
    if (selectionLayer) {
      selectionLayer.remove();
      selectionLayer = null;
    }
  }
  function paint() {
    clearMap();
    if (!enable.open || !total) return;
    const m = map;
    const segs = pieces
      .map((s, i) => {
        const section = cut(s.p, s.offset, a, b);
        if (current.stageIndices || current.stageIndex != null)
          section.color = stageColor(current, i);
        return section;
      })
      .filter((s) => s.length > 1);
    let ascent = 0,
      descent = 0,
      flat = 0,
      rise = 0,
      loss = 0;
    let up = 0,
      down = 0,
      low = Infinity,
      high = -Infinity,
      missing = false;
    for (const seg of segs) {
      for (let i = 0; i < seg.length; i++) {
        const z = seg[i][2];
        if (!Number.isFinite(z)) {
          missing = true;
          continue;
        }
        low = Math.min(low, z);
        high = Math.max(high, z);
        if (i && Number.isFinite(seg[i - 1][2])) {
          const d = z - seg[i - 1][2];
          const length = seg[i][3] - seg[i - 1][3];
          if (length > 0) {
            if (d > 20 * length + 1e-8) {
              ascent += length;
              rise += d;
            } else if (d < -20 * length - 1e-8) {
              descent += length;
              loss += d;
            } else flat += length;
          }
          up += Math.max(0, d);
          down += Math.max(0, -d);
        }
      }
    }
    const first = segs[0]?.[0],
      last = segs.at(-1)?.at(-1);
    const fmt = (x) =>
      Number.isFinite(x) ? Math.round(x).toLocaleString("pt-PT") + " m" : "—";
    const incomplete = missing || !first || !last;
    const delta =
      Number.isFinite(first?.[2]) && Number.isFinite(last?.[2])
        ? Math.round(last[2] - first[2])
        : NaN;
    const values = [
      ["Distância", kmText(b - a)],
      ["D+", incomplete ? "—" : "+" + fmt(up)],
      ["D−", incomplete ? "—" : "−" + fmt(down)],
      ["Alt. máx.", incomplete ? "—" : fmt(high)],
      ["Alt. mín.", incomplete ? "—" : fmt(low)],
      ["Δh", incomplete ? "—" : (delta > 0 ? "+" : "") + fmt(delta)],
      ["Subida", incomplete ? "—" : kmText(ascent)],
      ["Plano", incomplete ? "—" : kmText(flat)],
      ["Descida", incomplete ? "—" : kmText(descent)],
      [
        "Declive ↑",
        incomplete || !ascent ? "—" : "+" + percent(rise / (10 * ascent)),
      ],
      ["% plano", incomplete ? "—" : percent((100 * flat) / (b - a))],
      [
        "Declive ↓",
        incomplete || !descent ? "—" : percent(loss / (10 * descent)),
      ],
    ];
    stats.innerHTML = values
      .map(([k, v]) => "<div><small>" + k + "</small><b>" + v + "</b></div>")
      .join("");
    note.textContent = incomplete
      ? "Altitude incompleta ou intervalo vazio; D+/D− indisponíveis."
      : segs.length > 1
        ? "Segmentos independentes: sem somar saltos de altitude nas ligações."
        : "D+/D− calculados ponto a ponto, com interpolação nos limites.";
    if (!incomplete)
      note.textContent +=
        " Plano de −2% a +2%. Declives médios ponderados pela distância, " +
        ($("smooth").value === "0"
          ? "sem suavização."
          : "suavização de " + $("smooth").value + " m.");
    const l = (a / axis) * 100,
      r = (b / axis) * 100;
    range.style.left = l + "%";
    range.style.width = r - l + "%";
    handles[0].style.left = l + "%";
    handles[1].style.left = r + "%";
    if (m && typeof L !== "undefined" && first && last) {
      selectionLayer = L.layerGroup().addTo(m);
      for (const seg of segs) {
        const xy = seg.map((p) => p.slice(0, 2));
        L.polyline(xy, {
          color: seg.color ? "#ffc055" : "#fff",
          weight: 9,
          opacity: 0.95,
          interactive: false,
        }).addTo(selectionLayer);
        L.polyline(xy, {
          color: seg.color || "#855b16",
          weight: 5,
          opacity: 1,
          interactive: false,
        }).addTo(selectionLayer);
      }
      for (const [p, label] of [
        [first, "Início"],
        [last, "Fim"],
      ])
        L.circleMarker(p.slice(0, 2), {
          radius: 6,
          color: "#fff",
          weight: 2,
          fillColor: "#855b16",
          fillOpacity: 1,
        })
          .bindTooltip(label)
          .addTo(selectionLayer);
    }
  }
  function apply(l, h) {
    a = clamp(l, 0, total);
    b = clamp(h, 0, total);
    if (a > b) [a, b] = [b, a];
    start.value = a.toFixed(2);
    end.value = b.toFixed(2);
    reflect();
    syncSliders();
    paint();
  }
  let lastView = null,
    lastSource = null;
  function sync() {
    // Limit hit testing and handles to the principal trace on the common axis.
    if (plot && current)
      overlay.style.right =
        14 + Math.max(0, plot.w - 58) * (1 - current.k / plot.axis) + "px";
    const updated = current !== lastView;
    lastView = current;
    if (
      !updated &&
      current &&
      activeKey === signature &&
      enable.open === !body.hidden
    ) {
      if (enable.open) syncSliders();
      return;
    }
    const d = getData(),
      source = routes[Number($("route").value)],
      changed = d.key !== signature || source !== lastSource;
    lastSource = source;
    signature = d.key;
    pieces = d.pieces;
    total = d.total;
    axis = d.axis || 1;
    start.max = end.max = Math.ceil(total * 100) / 100;
    enable.disabled = !total;
    body.hidden = overlay.hidden = !enable.open || !total;
    if (changed && current) {
      prepareChoices();
      a = 0;
      b = total;
    } else if (updated && current) prepareSlopes();
    apply(a, b);
  }
  enable.ontoggle = () => {
    sync();
    if (!enable.open) clearMap();
  };
  start.onchange = () =>
    moveThumb(0, start.value === "" ? a : Number(start.value));
  end.onchange = () => moveThumb(1, end.value === "" ? b : Number(end.value));
  q(".sa-full").onclick = () => {
    apply(0, total);
    fit();
  };
  const km = (e) =>
    clamp(
      ((e.clientX - overlay.getBoundingClientRect().left) /
        Math.max(1, overlay.clientWidth)) *
        axis,
      0,
      total,
    );
  overlay.addEventListener("pointerdown", (e) => {
    if (!enable.open || touchMode.matches || e.pointerType === "touch") return;
    e.preventDefault();
    e.stopPropagation();
    const k = km(e),
      i = e.target === handles[0] ? 0 : e.target === handles[1] ? 1 : null;
    drag = { i, anchor: k };
    overlay.setPointerCapture(e.pointerId);
    if (i === null) apply(k, k);
  });
  overlay.addEventListener("pointermove", (e) => {
    if (!drag) return;
    e.preventDefault();
    const k = km(e);
    if (drag.i === 0) apply(Math.min(k, b), b);
    else if (drag.i === 1) apply(a, Math.max(k, a));
    else apply(drag.anchor, k);
  });
  for (const type of ["pointerup", "pointercancel", "lostpointercapture"])
    overlay.addEventListener(type, () => {
      drag = null;
    });
  handles.forEach((h, i) =>
    h.addEventListener("keydown", (e) => {
      if (!["ArrowLeft", "ArrowRight"].includes(e.key)) return;
      e.preventDefault();
      const d = e.key === "ArrowLeft" ? -0.1 : 0.1;
      if (i === 0) apply(Math.min(b, a + d), b);
      else apply(a, Math.max(a, b + d));
    }),
  );

  const touchMode = matchMedia("(pointer: coarse), (hover: none)");
  const sliderStyle = document.createElement("style");
  sliderStyle.textContent =
    ".sa-fields .sa-slider{display:block;width:100%;max-width:none;min-height:44px;padding:0;border:0;background:transparent;accent-color:#17666d;touch-action:pan-y}.sa-fields label{min-width:160px}.sa-touch-selection #profile,.sa-touch-selection#profile{pointer-events:none;touch-action:auto;cursor:default}.sa-touch-selection .sa-overlay{pointer-events:none;touch-action:auto;cursor:default}.sa-touch-selection .sa-handle{display:none}.sa-touch-selection #cursor,.sa-touch-selection #profileCursor,.sa-touch-selection #cross{display:none!important}@media(pointer:coarse),(hover:none){.sa-fields{display:grid;grid-template-columns:1fr;gap:6px}.sa-fields label{min-width:0}.sa-fields input[type=number]{font-size:16px;max-width:100%;width:100%}.sa-full{width:100%}.sa-fields .sa-slider{min-height:44px}}";
  document.head.append(sliderStyle);
  const dualStyle = document.createElement("style");
  dualStyle.textContent =
    '.sa-dual{position:relative;margin:4px 14px 0;height:48px;touch-action:none;user-select:none;cursor:pointer}.sa-dual-track,.sa-dual-fill{position:absolute;height:6px;top:21px;border-radius:4px;pointer-events:none}.sa-dual-track{left:0;right:0;background:#d3dcd9}.sa-dual-fill{background:#17666d}.sa-dual-thumb{position:absolute;top:24px;transform:translate(-50%,-50%);width:44px;height:44px;padding:0;border:0;background:transparent!important;touch-action:none;cursor:ew-resize;z-index:2}.sa-dual-thumb:before{content:"";position:absolute;inset:10px;border-radius:50%;background:#fff;border:3px solid #17666d;box-shadow:0 1px 3px #0003}.sa-dual-thumb:last-child:before{border-color:#855b16}.sa-dual-thumb:focus-visible{outline:2px solid #17383d;outline-offset:0}.sa-selected-distance{font-size:11px;text-align:center}.sa-panel{margin:8px 0}.sa-dual-scale{display:flex;justify-content:space-between;margin:0 14px 8px;color:#52666b;font-size:12px}.sa-fields label{min-width:100px!important}@media(pointer:coarse),(hover:none){.sa-fields{grid-template-columns:repeat(2,minmax(0,1fr))}.sa-full{grid-column:1/-1}}';
  document.head.append(dualStyle);
  const compactStyle = document.createElement("style");
  compactStyle.textContent =
    ".sa-fields{display:grid!important;grid-template-columns:minmax(0,1fr) minmax(0,1fr) 48px!important;gap:6px!important;align-items:end}.sa-fields label{min-width:0!important;margin:0!important}.sa-fields input[type=number]{width:100%;max-width:none;min-width:0;padding:8px 6px;font-size:16px;box-sizing:border-box}.sa-fields .sa-full{grid-column:auto!important;width:100%;min-width:0;padding:8px 4px;line-height:1.15;font-size:14px;min-height:38px}.sa-body>small[hidden]{display:none!important}.sa-fields{margin-top:8px}.sa-dual-scale{margin-bottom:4px}";
  document.head.append(compactStyle);
  const dual = document.createElement("div");
  dual.className = "sa-dual";
  dual.innerHTML =
    '<div class="sa-dual-track"></div><div class="sa-dual-fill"></div><button type="button" class="sa-dual-thumb" role="slider" aria-label="Início do segmento" aria-orientation="horizontal"></button><button type="button" class="sa-dual-thumb" role="slider" aria-label="Fim do segmento" aria-orientation="horizontal"></button>';
  const scale = document.createElement("div");
  scale.className = "sa-dual-scale";
  scale.innerHTML =
    '<span>0 km</span><b class="sa-selected-distance"></b><span></span>';
  panel.querySelector(".sa-fields").after(dual, scale);
  const thumbs = dual.querySelectorAll("button"),
    fill = dual.querySelector(".sa-dual-fill");
  let slideDrag = null;
  const gap = () => Math.min(0.01, total);
  function moveThumb(i, k) {
    if (i === 1 && Math.abs(k - total) < 0.0050001) k = total;
    if (i === 0) apply(clamp(k, 0, Math.max(0, b - gap())), b);
    else apply(a, clamp(k, Math.min(total, a + gap()), total));
  }
  const sliderKm = (e) => {
    const rect = dual.getBoundingClientRect(),
      t = clamp((e.clientX - rect.left) / Math.max(1, rect.width), 0, 1);
    return t === 1 ? total : Math.round(t * total * 100) / 100;
  };
  dual.addEventListener("pointerdown", (e) => {
    if (!total || slideDrag !== null || e.button !== 0) return;
    e.preventDefault();
    const k = sliderKm(e);
    const rect = dual.getBoundingClientRect(),
      x = e.clientX - rect.left,
      da = Math.abs(x - (a / total) * rect.width),
      db = Math.abs(x - (b / total) * rect.width);
    let i = da === db ? (k < a ? 0 : 1) : da < db ? 0 : 1;
    slideDrag = { id: e.pointerId, i };
    thumbs[i].focus({ preventScroll: true });
    dual.setPointerCapture(e.pointerId);
    if (!e.target.closest(".sa-dual-thumb")) moveThumb(i, k);
  });
  dual.addEventListener("pointermove", (e) => {
    if (slideDrag?.id === e.pointerId) {
      e.preventDefault();
      moveThumb(slideDrag.i, sliderKm(e));
    }
  });
  for (const type of ["pointerup", "pointercancel", "lostpointercapture"])
    dual.addEventListener(type, (e) => {
      if (slideDrag?.id === e.pointerId) slideDrag = null;
    });
  thumbs.forEach((thumb, i) =>
    thumb.addEventListener("keydown", (e) => {
      let k = i ? b : a;
      const step = e.shiftKey ? 1 : 0.1;
      if (e.key === "Home") k = i ? a + gap() : 0;
      else if (e.key === "End") k = i ? total : b - gap();
      else if (
        ["ArrowLeft", "ArrowDown", "ArrowRight", "ArrowUp"].includes(e.key)
      )
        k += ["ArrowLeft", "ArrowDown"].includes(e.key) ? -step : step;
      else return;
      e.preventDefault();
      moveThumb(i, k);
    }),
  );
  const hint = panel.querySelector(".sa-body > small");
  function syncSliders() {
    const p = total ? (a / total) * 100 : 0,
      r = total ? (b / total) * 100 : 0;
    fill.style.left = p + "%";
    fill.style.width = r - p + "%";
    thumbs.forEach((thumb, i) => {
      const k = i ? b : a;
      thumb.style.left = (i ? r : p) + "%";
      thumb.setAttribute("aria-valuemin", i ? Math.min(total, a + gap()) : 0);
      thumb.setAttribute("aria-valuemax", i ? total : Math.max(0, b - gap()));
      thumb.setAttribute("aria-valuenow", k);
      thumb.setAttribute("aria-valuetext", k.toFixed(2) + " km");
      thumb.disabled = !total;
    });
    scale.lastElementChild.textContent = total.toFixed(2) + " km";
    scale.querySelector(".sa-selected-distance").textContent =
      "Segmento: " + (b - a).toFixed(2) + " km";
    host.classList.toggle(
      "sa-touch-selection",
      touchMode.matches && enable.open && total > 0,
    );
    hint.textContent = touchMode.matches
      ? "Arrasta os dois marcadores da barra ou escreve os quilómetros. O perfil e o mapa mostram a seleção."
      : "Usa a barra, escreve os quilómetros ou arrasta os limites no perfil.";
    handles.forEach((h) => (h.tabIndex = touchMode.matches ? -1 : 0));
  }
  touchMode.addEventListener?.("change", () => syncSliders());

  const old = drawProfile;
  drawProfile = function (...args) {
    const result = old.apply(this, args);
    sync();
    return result;
  };
  const oldMap = mapDraw;
  mapDraw = function (...args) {
    const result = oldMap.apply(this, args);
    if (selectionLayer)
      selectionLayer.eachLayer((l) => {
        if (l.bringToFront) l.bringToFront();
      });
    return result;
  };
  window.addEventListener("resize", () => {
    if (enable.open) paint();
  });
  sync();
})();
