// Read aloud: uses the voices already on the visitor's device. No server, no cost.
(() => {
  const synth = window.speechSynthesis, root = document.querySelector("main");
  if (!synth || !root || !window.SpeechSynthesisUtterance) return;
  const lang = (document.documentElement.lang || "en").slice(0, 2);
  const male = [/Andrew|Brian|Christopher|Guy.*Natural|Ryan.*Natural/i, /Daniel|Arthur|Google UK English Male/i, /\bmale\b|David|Mark|George|Alex|Farid/i];
  const make = (tag, text) => Object.assign(document.createElement(tag), { textContent: text });
  const box = make("div", ""), play = make("button", "Read aloud"), stop = make("button", "Stop"),
    pick = make("select", ""), speed = make("select", ""), note = make("span", "");
  box.className = "readaloud"; play.type = stop.type = "button"; stop.hidden = true;
  pick.setAttribute("aria-label", "Voice"); speed.setAttribute("aria-label", "Speed"); note.setAttribute("role", "status");
  for (const [label, rate] of [["Slow", 0.8], ["Calm", 0.9], ["Normal", 1], ["Fast", 1.2]]) speed.add(new Option(label, rate));
  speed.value = "0.9";
  box.append(play, stop, pick, speed, note);
  document.body.append(box);
  const save = (k, v) => { try { localStorage.setItem(k, v); } catch {} };
  const load = (k) => { try { return localStorage.getItem(k); } catch { return null; } };
  speed.value = load("ra-speed") || "0.9";
  let voices = [], blocks = [], parts = [], b = 0, p = 0, run = 0, state = "off", current;
  function listVoices() {
    const score = (v) => { const i = male.findIndex((r) => r.test(v.name)); return i < 0 ? male.length : i; };
    voices = synth.getVoices().filter((v) => v.lang.toLowerCase().startsWith(lang)).sort((a, c) => score(a) - score(c));
    pick.replaceChildren(...voices.map((v) => new Option(v.name, v.name)));
    const saved = load("ra-voice-" + lang);
    if (voices.some((v) => v.name === saved)) pick.value = saved;
  }
  function mark(el) {
    current?.classList.remove("ra-now");
    current = el;
    el?.classList.add("ra-now");
  }
  function show(next, message = "") {
    state = next; note.textContent = message;
    play.textContent = next === "on" ? "Pause" : next === "paused" ? "Resume" : "Read aloud";
    stop.hidden = next === "off";
  }
  function halt(next, message) { run++; synth.cancel(); show(next, message); }
  // Short pieces: some browsers cut off long utterances.
  const split = (text) => text.length <= 220 ? [text] : (text.match(/[^.!?;:؟؛]+[.!?;:؟؛"”’)]*\s*/g) || [text])
    .flatMap((s) => s.match(/[\s\S]{1,220}(\s|$)|[\s\S]{1,220}/g));
  function speak() {
    if (b >= blocks.length) { mark(); show("off", "End of this page."); return; }
    if (p === 0) { parts = split(blocks[b].textContent.trim()); mark(blocks[b]); blocks[b].scrollIntoView({ block: "center" }); }
    const id = ++run, u = new SpeechSynthesisUtterance(parts[p]);
    const voice = voices.find((v) => v.name === pick.value);
    if (voice) u.voice = voice;
    u.lang = voice ? voice.lang : lang; u.rate = Number(speed.value); u.pitch = 0.95;
    u.onend = () => { if (id !== run) return; if (++p >= parts.length) { p = 0; b++; } speak(); };
    u.onerror = () => { if (id === run) halt("paused", "Voice stopped. Press Resume or choose another voice."); };
    synth.speak(u);
  }
  play.onclick = () => {
    if (state === "on") return halt("paused");
    if (state === "off") {
      blocks = [...root.querySelectorAll("h1,h2,h3,h4,h5,h6,p,li,blockquote")].filter((el) =>
        el.textContent.trim() && !el.closest("details,nav,form,[hidden]") && !el.querySelector("p,li") && el.getClientRects().length);
      // Start where the reader is looking.
      b = window.scrollY < 100 ? 0 : Math.max(0, blocks.findIndex((el) => el.getBoundingClientRect().bottom > 120));
      p = 0;
    }
    synth.cancel(); show("on"); speak();
  };
  stop.onclick = () => { halt("off"); mark(); };
  const restart = () => { save("ra-voice-" + lang, pick.value); save("ra-speed", speed.value); if (state === "on") { run++; synth.cancel(); speak(); } };
  pick.onchange = speed.onchange = restart;
  addEventListener("pagehide", () => synth.cancel());
  synth.addEventListener?.("voiceschanged", listVoices);
  listVoices();
})();
