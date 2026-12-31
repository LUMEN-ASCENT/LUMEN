(() => {
  const synth = window.speechSynthesis;
  const article = document.querySelector("main article") || document.querySelector("main");
  if (!synth || !article || !document.querySelector('a[href^="part"]')) return;

  const chunks = [];
  for (const el of article.querySelectorAll("h1,h2,h3,h4,p,li")) {
    if (el.closest("details,nav") || el.style.position === "absolute" || el.querySelector("p,li")) continue;
    for (const s of el.textContent.match(/[^.!?;]+[.!?;]*["”’)]*\s*/g) || [])
      if (/[\p{L}\p{N}]/u.test(s)) chunks.push({ el, text: s.trim() });
  }
  if (!chunks.length) return;

  const load = (s, k, d) => {
    try {
      return window[s].getItem(k) ?? d;
    } catch {
      return d;
    }
  };
  const save = (s, k, v) => {
    try {
      window[s].setItem(k, v);
    } catch {
      /* storage may be blocked */
    }
  };
  const link = (label) =>
    [...document.querySelectorAll('nav a[href^="part"]')].find((a) => a.textContent === label)?.getAttribute("href");

  const icon = (d) => `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${d}"/></svg>`;
  const PLAY = "M8 5v14l11-7z",
    PAUSE = "M6 5h4v14H6zM14 5h4v14h-4z";
  const button = (id, label, d) =>
    `<button type="button" data-a="${id}" aria-label="${label}" title="${label}">${icon(d)}</button>`;

  const bar = document.createElement("section");
  bar.className = "ra";
  bar.setAttribute("aria-label", "Read aloud");
  bar.innerHTML = `<input class="ra-seek" type="range" min="0" max="${chunks.length - 1}" value="0" aria-label="Position in this part">
<div class="ra-row"><p class="ra-info" aria-live="polite"><strong>Read aloud</strong><span></span></p>
<div class="ra-keys">${button("prevPart", "Previous part", "M5 5h2v14H5zM20 5v14l-10-7z")}${button("back", "Previous sentence", "M11 6v12l-8-6zM21 6v12l-8-6z")}${button("play", "Play", PLAY)}${button("next", "Next sentence", "M3 6l8 6-8 6zM13 6l8 6-8 6z")}${button("nextPart", "Next part", "M4 5l10 7-10 7zM17 5h2v14h-2z")}${button("stop", "Stop", "M6 6h12v12H6z")}</div>
<button type="button" class="ra-more" data-a="more" aria-expanded="false">Sound settings</button></div>
<div class="ra-set" hidden><label>Volume <input type="range" data-s="volume" min="0" max="1" step="0.1"><output></output></label>
<label>Speed <select data-s="rate">${[0.7, 0.85, 1, 1.15, 1.3, 1.5, 1.75].map((r) => `<option value="${r}">${r}×</option>`).join("")}</select></label>
<label>Voice <select data-s="voice"></select></label></div>`;
  document.body.append(bar);
  document.body.classList.add("has-ra");

  const $ = (q) => bar.querySelector(q);
  const set = {
    volume: load("localStorage", "ra-volume", "1"),
    rate: load("localStorage", "ra-rate", "1"),
    voice: load("localStorage", "ra-voice", ""),
  };
  let at = 0,
    playing = false,
    token = 0,
    marked;

  function show() {
    $(".ra-seek").value = at;
    $(".ra-info span").textContent = `Sentence ${at + 1} of ${chunks.length}`;
    const b = $('[data-a="play"]');
    b.innerHTML = icon(playing ? PAUSE : PLAY);
    b.title = playing ? "Pause" : "Play";
    b.setAttribute("aria-label", b.title);
  }
  function mark() {
    marked?.classList.remove("ra-now");
    marked = chunks[at].el;
    marked.classList.add("ra-now");
    marked.scrollIntoView({ block: "center" });
  }
  function halt() {
    token++;
    playing = false;
    synth.cancel();
  }
  function speak() {
    halt();
    playing = true;
    const mine = token;
    const u = new window.SpeechSynthesisUtterance(chunks[at].text);
    u.lang = "en";
    u.rate = +set.rate;
    u.volume = +set.volume;
    const v = synth.getVoices().find((x) => x.voiceURI === set.voice);
    if (v) u.voice = v;
    u.onend = () => {
      if (mine !== token) return;
      if (at < chunks.length - 1) {
        at++;
        speak();
        return;
      }
      playing = false;
      const href = link("Next");
      if (href) {
        save("sessionStorage", "ra-auto", "1");
        location.href = href;
      } else show();
    };
    u.onerror = () => {
      if (mine === token) {
        playing = false;
        show();
      }
    };
    synth.speak(u);
    mark();
    show();
  }
  function go(i) {
    at = Math.max(0, Math.min(chunks.length - 1, i));
    if (playing) speak();
    else {
      mark();
      show();
    }
  }

  const actions = {
    play: () => {
      if (playing) {
        halt();
        show();
      } else speak();
    },
    back: () => go(at - 1),
    next: () => go(at + 1),
    stop: () => {
      halt();
      at = 0;
      marked?.classList.remove("ra-now");
      show();
    },
    prevPart: () => {
      const h = link("Previous");
      if (h) location.href = h;
    },
    nextPart: () => {
      const h = link("Next");
      if (h) location.href = h;
    },
    more: () => {
      const p = $(".ra-set");
      p.hidden = !p.hidden;
      $(".ra-more").setAttribute("aria-expanded", !p.hidden);
    },
  };
  bar.addEventListener("click", (e) => actions[e.target.closest("[data-a]")?.dataset.a]?.());
  $(".ra-seek").addEventListener("change", (e) => go(+e.target.value));
  article.addEventListener("dblclick", (e) => {
    const i = chunks.findIndex((c) => c.el.contains(e.target));
    if (i >= 0) {
      at = i;
      speak();
    }
  });

  function voices() {
    const list = synth.getVoices().filter((v) => v.lang.startsWith("en"));
    $('[data-s="voice"]').replaceChildren(new Option("Default", ""), ...list.map((v) => new Option(v.name, v.voiceURI)));
    $('[data-s="voice"]').value = list.some((v) => v.voiceURI === set.voice) ? set.voice : "";
  }
  synth.addEventListener?.("voiceschanged", voices);
  voices();
  const percent = () => ($("output").textContent = `${Math.round(set.volume * 100)}%`);
  for (const c of bar.querySelectorAll("[data-s]")) {
    if (c.dataset.s !== "voice") c.value = set[c.dataset.s];
    c.addEventListener("change", () => {
      set[c.dataset.s] = c.value;
      save("localStorage", `ra-${c.dataset.s}`, c.value);
      percent();
      if (playing) speak();
    });
  }
  percent();
  show();
  addEventListener("pagehide", halt);
  if (load("sessionStorage", "ra-auto", "") === "1") {
    save("sessionStorage", "ra-auto", "");
    speak();
  }
})();
