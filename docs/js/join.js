export function requestText({ name, email, interest, message, consent }) {
  const line = (v) =>
    String(v ?? "")
      .replace(/\s+/g, " ")
      .trim();
  if (!line(name)) throw new Error("Please write your name.");
  if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(line(email))) throw new Error("Please write a valid email address.");
  if (!consent) throw new Error("Please tick the consent box.");
  return [
    "LUMEN-REQUEST v1",
    `name: ${line(name).slice(0, 100)}`,
    `email: ${line(email).slice(0, 254)}`,
    `interest: ${line(interest).slice(0, 100)}`,
    `message: ${line(message).slice(0, 600)}`,
    "consent: yes",
  ].join("\n");
}

if (typeof document !== "undefined") {
  const $ = (id) => document.getElementById(id);
  const build = () =>
    requestText({
      name: $("name").value,
      email: $("email").value,
      interest: $("interest").value,
      message: $("message").value,
      consent: $("consent").checked,
    });
  const run = (work) => async () => {
    try {
      await work(build());
    } catch (error) {
      $("status").textContent = error.message;
    }
  };
  $("mail").addEventListener(
    "click",
    run((text) => {
      location.href = `mailto:the.lumen.ascent@gmail.com?subject=${encodeURIComponent("LUMEN request")}&body=${encodeURIComponent(text)}`;
      $("status").textContent = "Your email program should open. Press send there. If nothing opens, use Copy.";
    }),
  );
  $("copy").addEventListener(
    "click",
    run(async (text) => {
      $("prompt").value = text;
      $("prompt").hidden = false;
      await navigator.clipboard.writeText(text);
      $("status").textContent = "Copied. Email it to the.lumen.ascent@gmail.com.";
    }),
  );
}
