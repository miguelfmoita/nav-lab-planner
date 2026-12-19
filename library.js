"use strict";
(() => {
  const dialog = $("library"),
    list = $("libList"),
    search = $("libSearch"),
    file = $("libFile");
  let pickingLayer = false;
  let rows = [],
    target = null;
  const norm = (s) => s.trim().normalize("NFC").toLocaleLowerCase("pt-PT");
  const date = (t) => new Date(t).toLocaleDateString("pt-PT");
  function database() {
    return new Promise((ok, fail) => {
      const req = indexedDB.open("nav-lab-planner-local", 1);
      req.onupgradeneeded = () => {
        const store = req.result.createObjectStore("routes", {
          keyPath: "id",
          autoIncrement: true,
        });
        store.createIndex("byName", "key", { unique: true });
      };
      req.onerror = () => fail(req.error);
      req.onsuccess = () => ok(req.result);
    });
  }
  // Resolve only after the transaction commits. Avoid overwriting changes in another tab.
  async function transact(mode, run) {
    const db = await database();
    try {
      return await new Promise((ok, fail) => {
        const tx = db.transaction("routes", mode);
        let result, reason;
        tx.oncomplete = () => ok(result?.result);
        tx.onabort = () =>
          fail(reason || tx.error || new Error("Operação cancelada."));
        run(
          tx.objectStore("routes"),
          (req) => (result = req),
          (msg) => {
            reason = new Error(msg);
            tx.abort();
          },
        );
      });
    } finally {
      db.close();
    }
  }
  async function load() {
    rows = await transact("readonly", (s, set) => set(s.getAll()));
    rows.sort((a, b) => b.modified - a.modified);
    $("openLib").textContent = "Biblioteca · " + rows.length;
    render();
  }
  function write(data, prev) {
    return transact("readwrite", (s, set, abort) => {
      if (!prev) {
        set(s.add(data));
        return;
      }
      const check = s.get(prev.id);
      check.onsuccess = () => {
        if (check.result?.rev !== prev.rev)
          return abort("O percurso mudou. Reabre a biblioteca.");
        set(data ? s.put(data) : s.delete(prev.id));
      };
    });
  }
  function report(err) {
    const msg =
      err.name === "ConstraintError"
        ? "O nome já existe. Escolhe outro ou usa Atualizar na biblioteca."
        : err.name === "QuotaExceededError"
          ? "Espaço local insuficiente."
          : err.name === "Error"
            ? err.message
            : "Não foi possível aceder à biblioteca. Verifica o armazenamento deste navegador.";
    if (dialog.open) $("libError").textContent = msg;
    else status(msg, true);
  }
  function action(fn) {
    return async () => {
      try {
        $("libError").textContent = "";
        await fn();
      } catch (err) {
        report(err);
      }
    };
  }
  function record(r, name, prev) {
    return {
      ...(prev ? { id: prev.id } : {}),
      name,
      key: norm(name),
      modified: Date.now(),
      rev: (prev?.rev || 0) + 1,
      xml: r.xml,
      filename: r.filename,
      km: r.k,
      stages: r.parts.length || 1,
      wps: r.wps.length,
    };
  }
  function openRoute(row, r = parseGPX(row.xml, row.name)) {
    const route = {
      ...r,
      label: row.name,
      xml: row.xml,
      filename: row.filename,
      savedId: row.id,
    };
    let i = routes.findIndex((x) => x.savedId === row.id);
    if (i === -1) i = routes.length;
    routes[i] = route;
    // Same selector position can now represent a different GPX.
    activeKey = "";
    filtered = null;
    options(i);
    dialog.close();
    status("Biblioteca local · " + row.name);
  }
  function render() {
    list.replaceChildren();
    const q = norm(search.value);
    const matches = rows.filter((r) =>
      norm(r.name + " " + r.filename).includes(q),
    );
    if (!matches.length)
      list.append(
        el(
          "p",
          rows.length
            ? "Nenhum percurso encontrado."
            : "Importa um GPX e toca em Guardar para o manter aqui.",
        ),
      );
    for (const row of matches) {
      const card = el("article"),
        buttons = el("div", undefined, "libactions");
      card.append(
        el("h3", row.name),
        el(
          "p",
          fmt(row.km) +
            " km · " +
            row.stages +
            (row.stages === 1 ? " etapa" : " etapas") +
            " · " +
            row.wps +
            " WP",
        ),
        el("p", row.filename + " · " + date(row.modified), "muted"),
        buttons,
      );
      function button(label, fn, cls) {
        const b = el("button", label, cls);
        b.onclick = action(fn);
        buttons.append(b);
      }
      if (pickingLayer) {
        button(
          "Adicionar camada",
          () => {
            const route = {
              ...parseGPX(row.xml, row.name),
              xml: row.xml,
              filename: row.filename,
              savedId: row.id,
            };
            dialog.close();
            window.plannerLayers.add([route]);
          },
          "primary",
        );
        list.append(card);
        continue;
      }
      button("Abrir", () => openRoute(row), "primary");
      button("Atualizar", () => {
        target = row;
        file.value = "";
        file.click();
      });
      button("Exportar", () => {
        const url = URL.createObjectURL(
          new Blob([row.xml], { type: "application/gpx+xml" }),
        );
        const a = el("a");
        a.href = url;
        a.download = row.filename;
        document.body.append(a);
        a.click();
        a.remove();
        setTimeout(() => URL.revokeObjectURL(url), 30000);
      });
      button(
        "Eliminar",
        async () => {
          if (
            !confirm(
              "Eliminar «" +
                row.name +
                "» da biblioteca local? O ficheiro original fica intacto.",
            )
          )
            return;
          await write(null, row);
          window.plannerLayers?.forget(row.id);
          const i = routes.findIndex((r) => r.savedId === row.id);
          if (i >= 0) {
            const selectedIndex = Number($("route").value);
            if (i === 0) {
              delete routes[0].savedId;
              $("saveRoute").textContent = "Guardar";
            } else {
              routes.splice(i, 1);
              if (i === selectedIndex) options(0);
              else {
                $("route").options[i].remove();
                Array.from($("route").options).forEach((o, j) => (o.value = j));
                if (i < selectedIndex)
                  activeKey = selectedIndex - 1 + "/" + activeKey.split("/")[1];
              }
            }
          }
          status("Cópia local eliminada.");
          await load();
        },
        "danger",
      );
      list.append(card);
    }
  }
  $("saveRoute").onclick = action(async () => {
    const r = routes[Number($("route").value)];
    const name = prompt(
      "Nome do percurso completo na biblioteca",
      r.label + (r.savedId ? " · cópia" : ""),
    )?.trim();
    if (!name) return;
    const data = record(r, name);
    const id = await write(data);
    if (!r.savedId && r !== routes[0]) {
      r.savedId = id;
      r.label = name;
      const i = routes.indexOf(r);
      if (i >= 0)
        $("route").options[i].textContent = name + " · " + fmt(r.k) + " km";
      if (routes[Number($("route").value)] === r) {
        $("saveRoute").textContent = "Guardar cópia";
        if (activeKey.endsWith("/0")) $("title").textContent = name;
      }
    }
    window.plannerLayers?.refresh();
    status("Guardado neste dispositivo · " + name);
    await load();
  });
  $("lyLibrary").onclick = action(() => showLibrary(true));
  $("openLib").onclick = action(() => showLibrary(false));
  async function showLibrary(pick) {
    pickingLayer = pick;
    $("libTitle").textContent = pick ? "Escolher referência" : "Biblioteca local";
    list.replaceChildren();
    search.value = "";
    dialog.showModal();
    await load();
  }
  $("libClose").onclick = () => dialog.close();
  search.oninput = render;
  file.onchange = action(async () => {
    const f = file.files[0],
      prev = target;
    if (!f || !prev) return;
    const xml = await f.text(),
      r = { ...parseGPX(xml, prev.name), xml, filename: f.name };
    if (
      !confirm(
        "Substituir «" +
          prev.name +
          "» (" +
          fmt(prev.km) +
          " km) por " +
          f.name +
          " (" +
          fmt(r.k) +
          " km)? A versão local anterior será substituída.",
      )
    )
      return;
    const data = record(r, prev.name, prev);
    await write(data, prev);
    openRoute(data, r);
    await load();
  });
  load().catch(() => {});
})();
