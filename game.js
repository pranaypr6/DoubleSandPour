// Double Sand Pour in the browser. Every packet holds two halves; they fall into two neighbouring tubes. No tracking: only solved boards are kept, in this browser.
(function () {
  "use strict";
  const $ = id => document.getElementById(id), T = JSON.parse($("t").textContent), MODE = document.body.dataset.mode;
  const say = (k, ...v) => v.reduce((s, x) => s.replace(/%[ds]/, x), T[k] || k);
  const SHAPE = ['<circle cx="12" cy="12" r="8"/>', '<path d="M12 3l9 9-9 9-9-9z"/>', '<path d="M12 3.5l9 16H3z"/>', '<path d="M9 3h6v6h6v6h-6v6H9v-6H3V9h6z"/>'];
  const col = c => c.charCodeAt(0) - 65, mark = c => `<svg viewBox="0 0 24 24" aria-hidden="true">${SHAPE[col(c)]}</svg>`, name = c => T["col_" + c.toLowerCase()];
  const calm = matchMedia("(prefers-reduced-motion:reduce)").matches;
  const keep = { get(k, d) { try { return JSON.parse(localStorage.getItem("dsp." + k)) || d; } catch (e) { return d; } }, set(k, v) { try { localStorage.setItem("dsp." + k, JSON.stringify(v)); } catch (e) { } } };

  { // sand grain, made here so that no picture has to load
    const c = document.createElement("canvas"); c.width = c.height = 72; const g = c.getContext("2d");
    for (let i = 0; i < 2600; i++) { g.fillStyle = Math.random() < .5 ? "rgba(0,0,0,.13)" : "rgba(255,255,255,.2)"; g.fillRect(Math.random() * 72 | 0, Math.random() * 72 | 0, 1, 1); }
    document.documentElement.style.setProperty("--grain", `url(${c.toDataURL()})`);
  }

  // --- rules
  let level, h, past, busy = false, helped = 0;
  const fits = (hs, i, a) => i < level.bags.length && a >= 0 && a + 1 < level.columns.length && [0, 1].every(j => level.columns[a + j][hs[a + j]] === level.bags[i][j]);
  const after = (hs, a) => hs.map((x, i) => x + (i === a || i === a + 1 ? 1 : 0));
  function route(hs, i, dead = new Set()) { // the first good place, or null when the board is lost
    if (i === level.bags.length) return [];
    const key = hs.join() + "/" + i;
    if (dead.has(key)) return null;
    for (let a = 0; a + 1 < level.columns.length; a++) if (fits(hs, i, a)) { const r = route(after(hs, a), i + 1, dead); if (r) return [a].concat(r); }
    dead.add(key); return null;
  }
  const step = () => past.length, won = () => step() === level.bags.length;

  // --- drawing
  const tubes = $("tubes"), queue = $("queue"), tip = $("tip");
  const half = c => `<i class="c${col(c)}">${mark(c)}</i>`;
  function fit() {
    const n = level.columns.length, tall = Math.max(...level.columns.map(c => c.length)), w = tubes.clientWidth;
    const cell = Math.min(w / n - 6, 74, Math.max(34, (innerHeight * .5) / tall));
    tubes.style.setProperty("--c", Math.floor(cell) + "px"); tubes.style.setProperty("--n", n); tubes.style.setProperty("--t", tall);
  }
  function draw() {
    const i = step();
    queue.innerHTML = i < level.bags.length ? `<div id="front" class="pack">${half(level.bags[i][0])}${half(level.bags[i][1])}</div><div class="rest${level.bags.length - i > 10 ? " many" : ""}">${level.bags.slice(i + 1).map(b => `<div class="pack">${half(b[0])}${half(b[1])}</div>`).join("")}</div>` : "";
    tubes.innerHTML = level.columns.map((c, x) => `<div class="tube" data-x="${x}">${[...c].map((s, y) => `<b class="c${col(s)}${y < h[x] ? " full" : ""}"><u></u>${mark(s)}</b>`).join("")}</div>`).join("")
      + level.columns.slice(1).map((_, a) => `<button class="gap" data-a="${a}" style="--a:${a}"></button>`).join("");
    if (i < level.bags.length) tubes.querySelectorAll(".gap").forEach((g, a) => g.setAttribute("aria-label", say(fits(h, i, a) ? "pour_say" : "pour_say_no", name(level.bags[i][0]), a + 1, name(level.bags[i][1]), a + 2)));
    $("undo").disabled = $("again").disabled = !i || won(); $("hint").disabled = won();
    fit();
  }
  const lit = a => { tubes.querySelectorAll(".tube").forEach((t, x) => t.classList.toggle("lit", a !== null && (x === a || x === a + 1))); };
  function rest() {
    const i = step(), left = level.bags.length - i;
    if (won()) return "";
    if (!level.columns.some((_, a) => fits(h, i, a))) return say("stuck", name(level.bags[i][0]), name(level.bags[i][1]));
    return i ? (left === 1 ? T.left1 : say("left", left)) : T.drag_tip;
  }

  // --- pouring
  const wait = ms => new Promise(r => setTimeout(r, calm ? 0 : ms));
  async function pour(a, from) {
    if (busy || won()) return;
    const i = step(), bag = level.bags[i], front = $("front");
    lit(null);
    if (!fits(h, i, a)) {
      const j = [0, 1].find(k => level.columns[a + k][h[a + k]] !== bag[k]), x = a + j, want = level.columns[x][h[x]];
      tip.textContent = want ? say("tube_wants", x + 1, name(want), name(bag[j])) : say("tube_full", x + 1);
      front.style.transform = ""; front.classList.remove("held"); void front.offsetWidth; front.classList.add("no");
      setTimeout(() => front.classList.remove("no"), 400); return;
    }
    busy = true; tip.textContent = "";
    const T1 = tubes.children[a].getBoundingClientRect(), T2 = tubes.children[a + 1].getBoundingClientRect();
    front.classList.remove("held"); front.style.transform = "";
    const f = front.getBoundingClientRect(), x = (T1.left + T2.right) / 2 - (f.left + f.right) / 2, y = Math.min(T1.top, T2.top) - 14 - f.bottom;
    front.classList.add("fly"); front.style.transform = `translate(${x}px,${y}px)`;
    await wait(from ? 120 : 240);
    [0, 1].forEach(j => {
      const tube = tubes.children[a + j], cell = tube.children[h[a + j]], r = tube.getBoundingClientRect(), c = cell.getBoundingClientRect(), s = document.createElement("s");
      s.className = "c" + col(bag[j]); s.style.cssText = `top:${f.bottom + y - r.top}px;height:${c.bottom - f.bottom - y}px`;
      tube.append(s); cell.classList.add("full", "pouring");
    });
    front.classList.add("empty");
    await wait(430);
    past.push(h); h = after(h, a); busy = false;
    draw();
    tubes.querySelectorAll(".tube").forEach((t, k) => { if ((k === a || k === a + 1) && h[k] === level.columns[k].length) t.classList.add("done"); });
    won() ? finish() : tip.textContent = rest();
  }

  // The packet follows the finger, the way it does in the app. A click between two tubes works too.
  function gapAt(px) { const r = tubes.children[0].getBoundingClientRect(), n = level.columns.length, w = tubes.children[1].getBoundingClientRect().left - r.left; return Math.max(0, Math.min(n - 2, Math.round((px - r.left - w) / w))); }
  let drag = null;
  queue.addEventListener("pointerdown", e => {
    const f = e.target.closest("#front"); if (!f || busy) return;
    e.preventDefault(); f.setPointerCapture(e.pointerId); f.classList.add("held"); drag = { f, x: e.clientX, y: e.clientY, a: null };
  });
  queue.addEventListener("pointermove", e => {
    if (!drag) return;
    drag.f.style.transform = `translate(${e.clientX - drag.x}px,${e.clientY - drag.y}px) scale(1.06)`;
    const down = drag.f.getBoundingClientRect().bottom > tubes.getBoundingClientRect().top - 30;
    drag.a = down ? gapAt(e.clientX) : null; lit(drag.a);
  });
  const drop = e => { if (!drag) return; const { f, a } = drag; drag = null; lit(null); if (a === null || e.type === "pointercancel") { f.classList.remove("held"); f.style.transform = ""; } else pour(a, true); };
  queue.addEventListener("pointerup", drop); queue.addEventListener("pointercancel", drop);
  tubes.addEventListener("click", e => { const g = e.target.closest(".gap"); if (g) pour(+g.dataset.a); });
  tubes.addEventListener("pointerover", e => { const g = e.target.closest(".gap"); if (g && e.pointerType === "mouse" && !busy) lit(+g.dataset.a); });
  tubes.addEventListener("pointerleave", () => lit(null));
  tubes.addEventListener("focusin", e => { if (e.target.matches(".gap:focus-visible")) lit(+e.target.dataset.a); });
  tubes.addEventListener("focusout", () => lit(null));

  $("undo").onclick = () => { if (busy || !past.length) return; h = past.pop(); helped++; draw(); tip.textContent = rest(); };
  $("again").onclick = () => { if (!busy) open(at); };
  $("hint").onclick = () => {
    if (busy || won()) return; helped++;
    const r = route(h, step());
    if (r) { lit(r[0]); tip.textContent = say("hint_at", r[0] + 1, r[0] + 2); return; }
    let n = 1; while (!route(past[past.length - n], past.length - n)) n++;
    tip.textContent = n === 1 ? T.hint_back1 : say("hint_back", n);
  };

  // --- boards, days, winning
  let at = 0, list = [], today = 0;
  const DAY1 = Date.UTC(2026, 11, 21), dayOf = d => Math.round((Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) - DAY1) / 864e5);
  function row() { const d = keep.get("days", {}); let n = 0, k = d[today] ? today : today - 1; while (d[k]) { n++; k--; } return n; }
  function finish() {
    const word = helped ? (helped < 4 ? T.cheer2 : T.cheer1) : T.cheer3;
    if (MODE === "daily") { const d = keep.get("days", {}); d[today] = 1; keep.set("days", d); }
    else { const d = keep.get("done", {}); d[level.id] = 1; keep.set("done", d); buttons(); }
    tubes.classList.add("won");
    setTimeout(() => {
      $("word").textContent = word; const n = MODE === "daily" ? row() : 0;
      $("line").textContent = MODE === "daily" ? (n === 1 ? T.row1 : say("row", n)) : (at + 1 >= list.length && list.every(l => keep.get("done", {})[l.id])) ? T.all_solved : helped ? T.solved : T.clean;
      $("next").hidden = MODE === "daily" || at + 1 >= list.length; $("won").hidden = false; ($("next").hidden ? $("share") : $("next")).focus({ preventScroll: true });
    }, calm ? 0 : 500);
  }
  function buttons() {
    const d = keep.get("done", {});
    $("levels").innerHTML = list.map((l, i) => `<button class="${d[l.id] ? "ok" : ""}${i === at ? " now" : ""}" aria-label="${say("board_say", i + 1, T.names[i]).replace(/"/g, "")}"${i === at ? ' aria-current="true"' : ""}>${i + 1}</button>`).join("");
    [...$("levels").children].forEach((b, i) => b.onclick = () => { if (!busy) open(i); });
  }
  function open(i) {
    at = i; level = list[i]; h = level.columns.map(() => 0); past = []; helped = 0;
    $("won").hidden = true; tubes.classList.remove("won");
    if (MODE !== "daily") { $("which").textContent = say("board_say", i + 1, T.names[i]); buttons(); keep.set("at", i); }
    draw(); tip.textContent = rest();
  }
  $("next").onclick = () => open(at + 1);
  $("share").onclick = async () => {
    const url = document.querySelector("link[rel=canonical]").href, n = MODE === "daily" ? row() : 0;
    const text = MODE === "daily" && n ? (n > 1 ? say("share_row", "Double Sand Pour", $("which").dataset.date, n) : say("share_text", "Double Sand Pour", $("which").dataset.date)) : MODE !== "daily" && (won() || keep.get("done", {})[level.id]) ? say("share_board", at + 1) : T.share_page;
    try { if (navigator.share) await navigator.share({ text, url }); else { await navigator.clipboard.writeText(text + " " + url); $("share").textContent = T.copied; } } catch (e) { }
  };

  if (MODE === "daily") {
    const now = new Date(); today = Math.max(0, dayOf(now)); list = [DAILY[today % DAILY.length]];
    const date = T.date.replace("{mon}", T.months.split(" ")[now.getMonth()]).replace("{m}", now.getMonth() + 1).replace("{d}", now.getDate());
    $("which").textContent = `${date} · ${T[["easy", "easy", "medium", "medium", "hard", "hard", "very_hard"][today % 7]]}`; $("which").dataset.date = date;
    open(0);
  } else { list = BOARDS; const k = +location.hash.slice(1); open(k >= 1 && k <= list.length ? k - 1 : Math.min(keep.get("at", 0), list.length - 1)); }
  addEventListener("resize", fit);
  if (/[?&]test/.test(location.search)) window.dsp = { route: () => route(h, step()), pour, open, state: () => ({ h, step: step(), won: won(), at }) };
})();
