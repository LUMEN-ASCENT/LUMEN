import { AGENTS, PRESETS, ask, buildMessages, listModels } from "./providers.js";

const $ = (id) => document.getElementById(id);
const option = (value, text) => Object.assign(document.createElement("option"), { value, textContent: text });
const status = (text) => ($("status").textContent = text);
const preset = () => PRESETS.find((p) => p.id === $("provider").value);
const LIMIT = 24000;

for (const [id, a] of Object.entries(AGENTS)) $("agent").append(option(id, a.label));
$("agent").append(option("custom", "My own agent"));
for (const p of PRESETS) $("provider").append(option(p.id, p.label));

function changeProvider() {
  // A key typed for one provider must never be sent to another.
  $("key").value = "";
  $("models").replaceChildren();
  $("model").value = "";
  $("base").value = preset().base;
  $("key-row").hidden = !preset().key && preset().id !== "custom";
  // Opens the provider's own page in a new tab. Local programs need no key, so they offer the download instead.
  $("get-row").hidden = !preset().get;
  if (preset().get) $("get").href = preset().get;
  $("get").textContent = preset().key ? "Get Key" : "Get the App (no key needed)";
}
$("provider").addEventListener("change", changeProvider);
$("base").addEventListener("input", () => ($("key").value = ""));
$("agent").addEventListener("change", () => ($("custom-row").hidden = $("agent").value !== "custom"));
changeProvider();

fetch("../read/index.html")
  .then((r) => (r.ok ? r.text() : Promise.reject(new Error("no book"))))
  .then((html) => {
    const links = new DOMParser().parseFromString(html, "text/html").querySelectorAll('a[href^="part"]');
    for (const a of links) $("part").append(option(a.getAttribute("href"), a.textContent.trim()));
  })
  .catch(() => ($("part-row").hidden = true));

$("part").addEventListener("change", async () => {
  const file = $("part").value;
  if (!/^part\d+\.html$/.test(file)) return;
  try {
    const response = await fetch(`../read/${file}`);
    if (!response.ok) throw new Error("not found");
    const doc = new DOMParser().parseFromString(await response.text(), "text/html");
    doc.querySelectorAll("nav, details, script, style").forEach((e) => e.remove());
    const text = (doc.querySelector("main") ?? doc.body).textContent.replace(/\n\s*\n+/g, "\n\n").trim();
    $("passage").value = text.slice(0, LIMIT);
    status(
      text.length > LIMIT ? "This part is long, so only its beginning was added. You can edit the passage." : "Passage added.",
    );
  } catch {
    status("The passage could not be loaded. You can paste it instead.");
  }
});

const messages = () => buildMessages($("agent").value, $("question").value, $("passage").value, $("custom").value);
async function run(work) {
  const buttons = document.querySelectorAll("button");
  buttons.forEach((b) => (b.disabled = true));
  try {
    await work();
  } catch (error) {
    status(error.message);
  }
  buttons.forEach((b) => (b.disabled = false));
}

$("copy").addEventListener("click", () =>
  run(async () => {
    const m = messages();
    const text = `${m.system}\n\n${m.user}`;
    $("prompt").value = text;
    $("prompt-row").hidden = false;
    try {
      await navigator.clipboard.writeText(text);
      status("Copied. Open any AI assistant or agent and paste.");
    } catch {
      $("prompt").select();
      status("Select and copy the text below.");
    }
  }),
);
$("list").addEventListener("click", () =>
  run(async () => {
    status("Asking for the model list…");
    const models = await listModels(preset(), $("base").value, $("key").value.trim());
    $("models").replaceChildren(...models.map((m) => option(m, m)));
    status(models.length ? `${models.length} models. Click the Model box to choose.` : "No models were listed.");
  }),
);
$("send").addEventListener("click", () =>
  run(async () => {
    const m = messages();
    status("Waiting for the answer…");
    $("answer").textContent = await ask(preset(), $("base").value, $("key").value.trim(), $("model").value, m);
    status("Done. Check important claims yourself.");
  }),
);

// Some browsers include a model that runs on the device with no key.
if ("LanguageModel" in globalThis) {
  $("builtin-row").hidden = false;
  $("builtin").addEventListener("click", () =>
    run(async () => {
      const m = messages();
      status("Using the browser's own model. The first use may download it…");
      const session = await globalThis.LanguageModel.create({ initialPrompts: [{ role: "system", content: m.system }] });
      try {
        $("answer").textContent = await session.prompt(m.user);
        status("Done. Check important claims yourself.");
      } finally {
        session.destroy();
      }
    }),
  );
}
