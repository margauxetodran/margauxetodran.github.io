/* ==========================================================
   Margaux & Odran — 18 septembre 2027
   Navigation, compte à rebours, lien actif, formulaire RSVP
   ========================================================== */

/* ---------- Réglages ----------
   RSVP_ENDPOINT : adresse qui reçoit les réponses des invités. Deux options :
   - Google Sheets (recommandé, gratuit et sans limite) : collez l'adresse du
     « web app » Google Apps Script (elle finit par /exec).
   - Formspree : collez l'adresse du formulaire (ex : "https://formspree.io/f/abcdwxyz").
   Tant que c'est vide, le formulaire reste grisé avec le message « pas encore ouvert ».

   WEDDING_DATE : date et heure du mariage (heure de Paris, +02:00 en septembre).
   Quand vous connaîtrez l'horaire de la cérémonie, remplacez 00:00:00 (ex : 15:00:00). */
const RSVP_ENDPOINT = "https://script.google.com/macros/s/AKfycbxY1XCFaU7C7c-t2KVR9bOL0fj_iCUhOxMS-E7_FOKDTg-agiXJFHvvghsLBP5K81rv/exec";
const WEDDING_DATE = "2027-09-18T00:00:00+02:00";

const $ = (id) => document.getElementById(id);

/* ---------- Navigation ---------- */
const nav = $("nav");
const burger = $("burger");
const menu = $("menu");

function onScroll() {
  nav.classList.toggle("solid", window.scrollY > 40);
}
onScroll();
window.addEventListener("scroll", onScroll, { passive: true });

function closeMenu() {
  menu.classList.remove("open");
  burger.setAttribute("aria-expanded", "false");
}

burger.addEventListener("click", () => {
  const open = menu.classList.toggle("open");
  burger.setAttribute("aria-expanded", String(open));
});

menu.addEventListener("click", (e) => {
  if (e.target.closest("a")) closeMenu();
});

document.addEventListener("keydown", (e) => {
  if (e.key === "Escape") closeMenu();
});

/* ---------- Lien actif dans le menu ---------- */
const links = [...menu.querySelectorAll('a[href^="#"]:not(.cta)')];
const sections = links
  .map((a) => document.querySelector(a.getAttribute("href")))
  .filter(Boolean);

if ("IntersectionObserver" in window) {
  const spy = new IntersectionObserver(
    (entries) => {
      entries.forEach((entry) => {
        if (!entry.isIntersecting) return;
        links.forEach((a) =>
          a.toggleAttribute("aria-current", a.getAttribute("href") === "#" + entry.target.id)
        );
      });
    },
    { rootMargin: "-45% 0px -50% 0px" }
  );
  sections.forEach((s) => spy.observe(s));
}

/* ---------- Compte à rebours ---------- */
const target = new Date(WEDDING_DATE).getTime();
let timer;

function tick() {
  const diff = target - Date.now();

  if (diff <= 0) {
    clearInterval(timer);
    const clock = $("clock");
    if (clock) {
      clock.outerHTML =
        '<p class="count-done">C\'est le grand jour. Merci d\'être là.</p>';
    }
    return;
  }

  const s = Math.floor(diff / 1000);
  $("d").textContent = Math.floor(s / 86400);
  $("h").textContent = Math.floor((s % 86400) / 3600);
  $("m").textContent = Math.floor((s % 3600) / 60);
  $("s").textContent = s % 60;
}

timer = setInterval(tick, 1000);
tick();

/* ---------- Formulaire RSVP ---------- */
const form = $("rsvp-form");
const fields = $("rsvp-fields");
const status = $("status");
const send = $("send");

function say(message, type) {
  status.textContent = message;
  status.className = "status" + (type ? " " + type : "");
}

if (!RSVP_ENDPOINT) {
  fields.disabled = true;
  $("notice").hidden = false;
}

/* Affiche ou masque une question (et la retire de l'envoi quand elle est masquée) */
function toggle(el, show) {
  el.hidden = !show;
  el.querySelectorAll("input").forEach((i) => (i.disabled = !show));
}

/* Les questions « accompagné(e) » et « enfants » n'apparaissent que si la personne vient */
function refresh() {
  const present = form.presence.value === "Oui";
  toggle($("row-accompagne"), present);
  toggle($("row-enfants"), present);
  toggle($("acc-detail"), present && form.accompagne.value === "Oui");
  toggle($("kids-detail"), present && form.enfants.value === "Oui");
}
form.addEventListener("change", refresh);
form.addEventListener("reset", () => setTimeout(refresh));
refresh();

form.addEventListener("submit", async (e) => {
  e.preventDefault();
  if (!RSVP_ENDPOINT) return;

  if (!form.nom.value.trim()) {
    say("Indiquez votre prénom et votre nom.", "err");
    form.nom.focus();
    return;
  }
  if (!form.presence.value) {
    say("Choisissez si vous serez présent(e) ou non.", "err");
    return;
  }
  if (form.presence.value === "Oui") {
    if (form.accompagne.value === "Oui" && !form.nom_accompagnant.value.trim()) {
      say("Indiquez le nom de la personne qui vous accompagne.", "err");
      form.nom_accompagnant.focus();
      return;
    }
    if (form.enfants.value === "Oui" && !(parseInt(form.nombre_enfants.value, 10) >= 1)) {
      say("Indiquez le nombre d'enfants.", "err");
      form.nombre_enfants.focus();
      return;
    }
  }

  send.disabled = true;
  say("Envoi en cours…");

  try {
    const data = new FormData(form);
    data.set("invite_mairie", document.getElementById("mairie-on") ? "Oui" : "Non");
    const isGoogle = /script\.google\.com/.test(RSVP_ENDPOINT);

    if (isGoogle) {
      /* Google Apps Script : la réponse n'est pas lisible depuis le site (mode no-cors),
         une absence d'erreur signifie que l'envoi est parti. */
      await fetch(RSVP_ENDPOINT, { method: "POST", mode: "no-cors", body: new URLSearchParams(data) });
    } else {
      const res = await fetch(RSVP_ENDPOINT, {
        method: "POST",
        body: data,
        headers: { Accept: "application/json" },
      });
      if (!res.ok) throw new Error("HTTP " + res.status);
    }

    form.reset();
    { const im = $("invite-mairie"); if (im) im.value = document.getElementById("mairie-on") ? "Oui" : "Non"; }
    say("Merci, votre réponse est bien enregistrée.", "ok");
  } catch (err) {
    say("Votre réponse n'a pas pu être envoyée. Vérifiez votre connexion et réessayez.", "err");
  } finally {
    send.disabled = false;
  }
});


/* ============ Accès au site par code ============
   Le code ouvre le site ET déchiffre l'IBAN (AES-256-GCM). L'IBAN n'est donc
   écrit en clair nulle part dans les fichiers. Le code n'est pas écrit non plus. */
const IBAN_BLOBS = [
  "ZMijWmmlfmslxIHfgYVx137EbwW6a/XFBeWft/qBPnWkmqAL8k8+1sZO+rmQ+k23iwhsnu5AJABxrNWz/ByQZRbvx0eV3apIb0eaPXsORI89YeTLo25Abv5fZ/N1wHD9uljoBI+x86+Cf5Hdld4TvHCKkGXKnntEwRr8IuEpZJLz9kf2mdyNuA1Oztka5NuZZ63SugckyHzHYr/26NlPrPN2tCrMP+JZAQeSX+YJ5MgpgUaC2laOVWxkvONP2AqKwLolBdy7m5o3uq15jPh+5UK+XU5UlI0eS32vMUMGSUFQEudJpCLPZUoVUanPuWs3M5mG3FQo3mx94SkfBplPo9rvPOx2OWqbrrU/A6fI31rJu6TLL8sC3HSFG38pikhLL6w/oV8pCCuBRcPbvhoMXDRCN1pOByZH9YTM8cZCRu3mK6yFUaV/fxB4aATzUWpTWiqBk9QTeaEjbm1V8+NVqEgIwk63NUTBD15RObz1qlVnG+6zSyhqyawMQQpdEC5yxw08OLyQ0ucdfyCHS95+itVEpdi4k14R7r5vAEQp/uYiriD3cvBZamZFyHnxoKlxLRWsGAG2yxgc6VXpkEYarBjzIv1hcsgyL5KqCR5ipa+qgVmDg1KzAyi/G955cyMEdilvvVvGQKNxWrEralKvBu3+coybOqRiSgcDMVLSfeC8sTCFgi7ORZU3gbJkbMqb7b32coEnC6urkKnyNb/A7qI4EJHcceiCx5FnhWIuaGC6KKrLGLBIfvJSFX6aHgx3cURY5nhlEbTMqXguqNhbKBme8bvxEIw06ysWUkfTaOfHVDWKm0cGor9Foj7HLQIIMiMVtKGel+u4MMZH8mcj6JPvEUUNw3H/OdJjdR07jW66XNyWLApJT0fTVStnLIw4g4UwEG3qlJ/59v6aGeTKbZyy87gZCsbXPYeqM0TDO8Ex76/RJd2Zg8fbuiAkIjLpwJXVJxCVgyCfptWGN1g/ummcc95+ndZbuqG4jfNawVEwqR4o8VS6NRtLKs+YxUdQoKQ5AlwSLFg6Uxt1IlF/kosKLeqCanmbZlhJKm+00QKw/Qs2GGeNxoHZ7So4un0fGrvOO/P9Nc/A9DMH238CsvgYWVF1+irdYAVlMRdc78MyNagvcZDIH1U0XzKtwZvnA8I7rkN0", // code 1
  "viQ4WynoExkZf25rH2coOhVGE5UJ9eM2ZJBMoU1CEgakV+XZznGMQh3FdG/Z7b1rcIhPYe4KpHVBYewEXImR4eBFwLbL466U93YfrRfIEWv/06A2X2mUEXIqEFbv7sjUPgnwQ24R5Q=="  // code 2
];

(() => {
  const html = document.documentElement;
  const form = document.getElementById("gate-form");
  if (!form) { html.classList.remove("locked"); return; }
  const pwd = document.getElementById("gate-pwd");
  const msg = document.getElementById("gate-msg");
  const go = document.getElementById("gate-go");
  const STORE = "mo_code";

  const b64 = (s) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0));
  const norm = (s) => s.trim().toLowerCase();

  async function decryptOne(blob, code) {
    const raw = b64(blob);
    const salt = raw.slice(0, 16), iv = raw.slice(16, 28), data = raw.slice(28);
    const base = await crypto.subtle.importKey("raw", new TextEncoder().encode(norm(code)), "PBKDF2", false, ["deriveKey"]);
    const key = await crypto.subtle.deriveKey(
      { name: "PBKDF2", salt, iterations: 250000, hash: "SHA-256" },
      base, { name: "AES-GCM", length: 256 }, false, ["decrypt"]
    );
    const plain = await crypto.subtle.decrypt({ name: "AES-GCM", iv }, key, data);
    return JSON.parse(new TextDecoder().decode(plain));
  }
  async function decrypt(code) {
    for (const blob of IBAN_BLOBS) {
      try { return await decryptOne(blob, code); } catch (e) {}
    }
    throw new Error("code");
  }

  function unlock(d) {
    const el = document.getElementById("iban-iban");
    if (el) el.textContent = d.iban;
    if (d.mairie && !document.getElementById("mairie-on")) {
      const steps = document.getElementById("steps"), arcade = document.getElementById("arcade");
      if (steps) steps.insertAdjacentHTML("afterbegin", d.prog);
      if (arcade) { arcade.insertAdjacentHTML("afterbegin", d.bay); arcade.classList.add("three"); }
      const t = document.getElementById("t-lieux"); if (t) t.textContent = "Trois lieux, une belle journée.";
      const flag = document.createElement("i"); flag.id = "mairie-on"; flag.hidden = true; document.body.appendChild(flag);
    }
    const im = document.getElementById("invite-mairie");
    if (im) im.value = d.mairie ? "Oui" : "Non";
    html.classList.remove("locked");
    const target = location.hash && document.querySelector(location.hash);
    if (target) target.scrollIntoView(); else window.scrollTo(0, 0);
  }

  const hasCrypto = !!(window.crypto && crypto.subtle);

  // Déjà entré pendant cette visite ? On rouvre directement.
  try {
    const saved = sessionStorage.getItem(STORE);
    if (saved && hasCrypto) {
      decrypt(saved).then(unlock).catch(() => { try { sessionStorage.removeItem(STORE); } catch (e) {} });
    }
  } catch (e) {}

  form.addEventListener("submit", async (e) => {
    e.preventDefault();
    msg.textContent = "";
    if (!hasCrypto) {
      msg.textContent = "Votre navigateur ne permet pas d'ouvrir le site. Essayez avec un autre navigateur.";
      return;
    }
    go.disabled = true;
    try {
      const d = await decrypt(pwd.value);
      try { sessionStorage.setItem(STORE, pwd.value); } catch (err) {}
      unlock(d);
    } catch (err) {
      msg.textContent = "Code incorrect, merci de réessayer.";
      pwd.select();
    } finally {
      go.disabled = false;
    }
  });

  const copy = document.getElementById("iban-copy");
  if (copy) copy.addEventListener("click", async () => {
    const text = document.getElementById("iban-iban").textContent;
    try { await navigator.clipboard.writeText(text); copy.textContent = "Copié"; }
    catch (e) { copy.textContent = "Sélectionnez"; }
    setTimeout(() => (copy.textContent = "Copier"), 1800);
  });
})();
