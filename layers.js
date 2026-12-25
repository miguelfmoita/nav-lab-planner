"use strict";
(() => {
  const refs = [];
  let main = routes[Number($("route").value)],
    serial = 0;
  const message = $("lyMessage");
  const pane = map.createPane("references");
  pane.style.zIndex = "410";
  pane.style.pointerEvents = "none";
  const colors = ["#bc4700", "#4944b5", "#99245e", "#205b98", "#755306"];
  const dashes = ["11 7", "1 6", "11 5 1 5", "5 5", "14 5 4 5 4 5"];
  const same = (a, b) =>
    a === b || a.xml === b.xml || Boolean(a.savedId && a.savedId === b.savedId);
  const present = (r) => same(r, main) || refs.some((x) => same(x.route, r));
  // Mark the boundaries of tracks, not every recording gap within a track.
  function boundaries(route) {
    const stages = route.parts?.length > 1 ? route.parts : [route];
    const points = [];
    let index = 0;
    for (const stage of stages) {
      const start = route.segments[index][0];
      index += stage.segments.length;
      const end = route.segments[index - 1].at(-1);
      const prev = points.at(-1);
      if (prev && dist(prev.p, start) <= 0.025) {
        prev.kind = "join";
        if (start.z !== null) prev.p=start;
        prev.title += " → " + stage.label;
      } else
        points.push({
          p: start,
          kind: "start",
          title: "Início · " + stage.label,
        });
      points.push({ p: end, kind: "end", title: "Fim · " + stage.label });
    }
    return points;
  }
  function profiles() {
    const metres = Number($("smooth").value);
    const visible = refs.filter((r) => map.hasLayer(r.group));
    for (const r of visible) {
      if (r.metres === metres) continue;
      r.metres = metres;
      r.view = metres ? smoothView(r.route, metres) : r.route;
      r.marks = boundaries(r.view);
    }
    return visible;
  }
  function stageMarkers() {
    for (const r of refs) {
      if ($("ends").checked) r.group.addLayer(r.markers);
      else r.group.removeLayer(r.markers);
    }
  }
  $("ends").addEventListener("change", stageMarkers);
  function create(route, id = serial++) {
    const color = colors[id % colors.length],
      dash = dashes[(id + Math.floor(id / colors.length)) % dashes.length];
    const coords = route.segments.map((seg) => seg.map(xy));
    const group = L.layerGroup();
    for (const [stroke, weight] of [
      ["white", 5],
      [color, 3],
    ]) {
      L.polyline(coords, {
        pane: "references",
        interactive: false,
        color: stroke,
        weight,
        dashArray: dash,
        lineCap: "round",
        opacity: 0.94,
      }).addTo(group);
    }
    const markers = L.layerGroup();
    const marks = boundaries(route);
    const loop = dist(route.pts[0], route.pts.at(-1)) < 0.025;
    for (const [i, m] of marks.entries()) {
      if (loop && i === marks.length - 1) continue;
      const kind = loop && i === 0 ? "join" : m.kind;
      const tip = el(
        "span",
        route.label + " · " + (loop && i === 0 ? "Início / fim" : m.title),
      );
      const icon = L.divIcon({
        className: "refPoint " + kind,
        html: '<span style="--inkRef:' + color + '"></span>',
        iconSize: [16, 16],
        iconAnchor: [8, 8],
      });
      L.marker(xy(m.p), { icon, zIndexOffset: -1500, title: tip.textContent })
        .bindTooltip(tip)
        .addTo(markers);
    }
    if ($("ends").checked) group.addLayer(markers);
    group.addTo(map);
    return { route, group, color, dash, id, markers };
  }
  function fitAll() {
    const bounds = L.latLngBounds(current.pts.map(xy));
    for (const r of refs)
      if (map.hasLayer(r.group))
        bounds.extend(r.group.getLayers()[0].getBounds());
    map.fitBounds(bounds, { padding: [44, 44], maxZoom: 16 });
  }
  function add(items) {
    let count = 0;
    for (const r of items) {
      if (present(r)) continue;
      refs.push(create(r));
      count++;
    }
    if (count) fitAll();
    message.textContent =
      count < items.length ? "Percursos repetidos ignorados." : "";
    refresh();
  }
  function activate(next) {
    const index = refs.findIndex((x) => same(x.route, next));
    if (index >= 0) {
      const old = refs[index];
      old.group.remove();
      if (same(main, next)) refs.splice(index, 1);
      else refs[index] = create(main, old.id);
    }
    main = next;
    message.textContent = "";
    refresh(false);
  }
  function promote(r) {
    let i = routes.findIndex((item) => same(item, r.route));
    if (i < 0) {
      i = routes.length;
      routes.push(r.route);
    }
    options(i);
    fitAll();
  }
  function row(route, ref) {
    const line = el("div", undefined, "lyRow"),
      label = el(ref ? "label" : "div", undefined, "lyName");
    if (ref) {
      const toggle = el("input");
      toggle.type = "checkbox";
      toggle.checked = map.hasLayer(ref.group);
      toggle.onchange = () => {
        if (toggle.checked) ref.group.addTo(map);
        else ref.group.remove();
        count();
        drawProfile();
      };
      label.append(toggle);
    }
    const sample = el("span");
    sample.innerHTML =
      '<svg width="40" height="14" aria-hidden="true"><path d="M2 7H38" stroke="' +
      (ref?.color || stageColor(route)) +
      '" stroke-width="' +
      (ref ? 3 : 4) +
      '" stroke-linecap="round" stroke-dasharray="' +
      (ref?.dash || "none") +
      '"/></svg>';
    if (!ref && route.stageIndices) {
      const colors = route.parts.map(part => stageColor(part));
      sample.innerHTML = '<svg width="40" height="14" aria-hidden="true">' +
        colors.map((c, i) => `<rect x="${40*i/colors.length}" y="5" width="${40/colors.length}" height="4" fill="${c}"/>`).join("") + "</svg>";
    }
    const title = el("strong", route.label);
    title.append(
      el(
        "small",
        (ref ? "Referência" : "Principal") + " · " + fmt(route.k) + " km",
      ),
    );
    label.append(sample, title);
    line.append(label);
    if (ref) {
      const use = el("button", "Tornar principal"),
        remove = el("button", "Retirar");
      use.onclick = () => promote(ref);
      remove.onclick = () => {
        ref.group.remove();
        refs.splice(refs.indexOf(ref), 1);
        message.textContent = "";
        refresh();
      };
      line.append(use, remove);
    }
    return line;
  }
  function count() {
    $("layerCount").textContent =
      "· " +
      (1 + refs.filter((r) => map.hasLayer(r.group)).length) +
      " / " +
      (1 + refs.length);
  }
  function refresh(redraw = true) {
    $("lyMain").replaceChildren(row(current));
    $("lyRefs").replaceChildren(...refs.map((r) => row(r.route, r)));
    const select = $("lySession");
    select.replaceChildren(new Option("+ Percurso da sessão", ""));
    routes.forEach((route, i) => {
      if (!present(route) && i !== 0)
        select.add(new Option(route.label, String(i)));
    });
    select.hidden = select.options.length < 2;
    $("lyTools").hidden = !refs.length;
    count();
    if (redraw) drawProfile();
  }
  $("lySession").onchange = (e) => {
    if (e.target.value !== "") add([routes[Number(e.target.value)]]);
  };
  $("lyFit").onclick = fitAll;
  $("lyReset").onclick = () => {
    for (const r of refs) r.group.remove();
    refs.length = 0;
    message.textContent = "";
    refresh();
    fit();
  };
  $("lyImport").onclick = () => $("lyFile").click();
  $("lyFile").onchange = async (e) => {
    const files = Array.from(e.target.files),
      items = [],
      errors = [];
    e.target.value = "";
    for (const file of files)
      try {
        const xml = await file.text();
        items.push({
          ...parseGPX(xml, file.name.replace(/\.gpx$/i, "")),
          xml,
          filename: file.name,
        });
      } catch (err) {
        errors.push(file.name + " · " + err.message);
      }
    add(items);
    if (errors.length) message.textContent = errors.join(" · ");
  };
  function forget(id) {
    for (const ref of [...refs])
      if (ref.route.savedId === id) {
        ref.group.remove();
        refs.splice(refs.indexOf(ref), 1);
      }
    refresh();
  }
  window.plannerLayers = { activate, add, refresh, forget, profiles };
  refresh();
})();
