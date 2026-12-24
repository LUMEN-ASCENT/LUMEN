// Reading progress and private notes. Kept only in this browser; nothing is sent anywhere.
const KEY = "lumen-academy-v1";

export function parseState(raw) {
  const state = { read: [], notes: {} };
  try {
    const saved = JSON.parse(raw);
    if (Array.isArray(saved?.read)) state.read = saved.read.filter((id) => typeof id === "string");
    for (const [id, text] of Object.entries(saved?.notes ?? {})) if (typeof text === "string") state.notes[id] = text;
  } catch {
    // Missing or damaged data means an empty start.
  }
  return state;
}

export const nextUnread = (ids, read) => ids.find((id) => !read.includes(id)) ?? null;

export const exportText = (state, total) =>
  [
    "LUMEN ASCENT: my reading",
    `Parts read: ${state.read.length} of ${total}`,
    ...Object.entries(state.notes)
      .filter(([, text]) => text.trim())
      .sort(([a], [b]) => Number(a) - Number(b))
      .map(([n, text]) => `\nConstellation ${n}\n${text.trim()}`),
  ].join("\n");

if (typeof document !== "undefined") {
  const $ = (id) => document.getElementById(id);
  const say = (message) => ($("status").textContent = message);
  const load = () => {
    try {
      return parseState(localStorage.getItem(KEY));
    } catch {
      return parseState(null);
    }
  };
  const save = (change) => {
    const state = load(); // re-read, so another open tab is not overwritten
    change(state);
    try {
      localStorage.setItem(KEY, JSON.stringify(state));
      return true;
    } catch {
      say("This browser does not allow saving. Copy your notes elsewhere to keep them.");
      return false;
    }
  };

  const note = $("note");
  if (note) {
    const id = note.dataset.constellation;
    note.value = load().notes[id] ?? "";
    note.addEventListener("input", () => {
      if (save((s) => (s.notes[id] = note.value))) say("Saved in this browser.");
    });
  }

  const boxes = [...document.querySelectorAll("input[data-part]")];
  if (boxes.length) {
    const ids = boxes.map((box) => box.dataset.part);
    const show = () => {
      const { read } = load();
      for (const box of boxes) box.checked = read.includes(box.dataset.part);
      const count = ids.filter((id) => read.includes(id)).length;
      $("progress").textContent = `${count} of ${ids.length} parts read.`;
      const next = nextUnread(ids, read);
      $("continue").hidden = !next || count === 0;
      if (next) $("continue").href = document.querySelector(`a[data-link="${next}"]`).href;
    };
    for (const box of boxes)
      box.addEventListener("change", () => {
        const id = box.dataset.part;
        save((s) => (s.read = box.checked ? [...new Set([...s.read, id])] : s.read.filter((x) => x !== id)));
        show();
      });
    $("export").addEventListener("click", () => {
      $("output").value = exportText(load(), ids.length);
      $("output").hidden = false;
      $("output").select();
      say("Select and copy the text to keep it.");
    });
    $("erase").addEventListener("click", () => {
      $("confirm").hidden = false;
    });
    $("confirm").addEventListener("click", () => {
      try {
        localStorage.removeItem(KEY);
      } catch {
        // Nothing was stored.
      }
      $("confirm").hidden = true;
      $("output").hidden = true;
      show();
      say("Your reading progress and notes were erased.");
    });
    show();
  }
}
