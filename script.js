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
const WEDDING_DATE = "2027-09-18T15:30:00+02:00";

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
  toggle($("row-brunch"), present);
  if ($("row-mairie")) toggle($("row-mairie"), present);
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
    if ($("row-mairie") && !form.mairie.value) {
      say("Indiquez si vous serez présent(e) à la cérémonie en mairie.", "err");
      return;
    }
    if (!form.brunch.value) {
      say("Indiquez si vous serez là pour le brunch du lendemain.", "err");
      return;
    }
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
  "cRB+8ReYiiro28UPMoIdo89S+PRnXRLwse5vz8RVwu6BL9zlM3b8bL8OyYjx+UWe2PXGYzSExjFZDUYRfnS6/0DjZyNPtMZfsimH3tFynkrxfCNXg3qHjxhYRYujD8yiRII4E/RZ/5ZQA3ZBDMF59EehVF/uwFAshHlgFaNVb1ZivjSeHtLlM5/LnpSX8blXJ4anDcHAoijTEKdG2WJHTQceaaWL8iXrnH7IH0X4J5uh8AWyYuccImUqbwvacN0n4rIRJQdphhXnDn1F9VCmMU8hPIL/erHXzuorZ6S9q+fiSZUYJ68j87Z23fWXcXfajLJQwmTiaqVgYSnNvwBeqVsuF7R0trfrzd/p29ldaNg8fjxvqnPXAsxSo591Dq+XmEEeDViBJ9Vl/5eTsbrRPrCFEodZb2zKTtvzx1q8iP+NI1q4mVumQgMgnUtEknyA5Hbnk6Gx/ZjmjQtmAkd858yzdAH24YQiEzXpImyhPQ03FWoaZVKR2NHyjam37hdhi8BeAXDlxfxjZda/3DLmH/aKrHrdCMFYfK8B1hCRLv2jlA4cNid1FSysVdU93kR9OgiK3MmHFpPuPoG+EAmpVm2ib7c4ZjpJB5AMEN1g03gfBw+oAiG4wln8y/zE20HqdyCaYB3oaoqFIXLy4N9pQtuW8IAw6kmsFxJXw0DE+yFIwGdF/GpukJIcIjymT92JH3sa65IVgm5+ysYfzOqkzXhxqenD7zsLHT/PbdK4hTda2m6lp6Fx1aT6W8vmy+TgG1ZvX5IHBvXOZgahy29kqaMvQ8jDIvS8BteL41DMZWRkqlViV/pCcO0gZHsRLW6XuKDcU3WbxLzLzBOsMXbHpI20iThxkQ/4slAE5yVO2NkZoJR0AyKchInI4byAQKXcs0Geop9vxjH8TCQzXEidoWXOdAiwPy2jrjq3oW5X3FBNPmR/u2E5P4Vr5OwRQyCHiJoWDzGHCOLmKERvWoUluAYfA4kubNDFxqIYaIOset6cchCvQYtmDVVytgtUOswyDV7EzQOiAXETJWUqb351abUjrple0DzbYF9j/uPVGTTuHGVJQj1i2NdIW4hAGAQ7dX52jXEgb/0h3h6X/NwCkIuXLqykPHnuHHvlHgAsFvSuVGUSX1DU5YHhttt9LOYW5cCtq6DlqSBRAtCVOBVz+ZMxXrWqn96IklgiswH0VhGldmxTdr6YxIW+mvk01BptldAxVjLKEJYYi2j1YYwkzXEDxj8Yks0V4gt4QGqdt5pyHDBeJHkDftck34uU140wKkNDVMs61eVSY0Y91IPwTNp8+eEGzBfmgTQQepc5yJ16Eu43932xD5qY9SwcuICfrGsFZI28/jWwPHZD3bp1cszGRnVH/fU13lFaLlCoH5va01mZ08xtsgsouOoy9GO5uusvtZGRhQN5lbDMC8Jirinma0VYq2ZL4CEsXzh/iwWM3DuG7wx7bfHS8obMI3DwmJ3kRbfum6irSjAjWrXW/RrMUl9cceE9OuUSIflwgYe3/MN5ikYgRL8/4VEML3GnKzbnYQsuMIn72Xp4MqW3/mXNYEmzAIXnbBT0L15rvhcGw+bUE3sY8Tp50mnNsDivTyWkpo5XV9Nf/3lcaBjpAiIc55pYBEzrJcpoQgTs4PbS/9LRW+tf0rGO0ptgMtjyIWt0upbaQKKP4XKsch+nOq/MxuukaNoaV63wOP43WyqASnFJ7sZX+5lluAY2fB8bYi7SAvbKFEbw93R5nuqSBkBijpbGXMXYAWEjO9VUBYHcG2M9bbcndhnySqTMz+uz+JPGE0GVwSkdxnZsf2jeBHmwY6BBQCDCM3FcgVQovZaFBNkOuX5ZsiFXTKlm9BfltV5yXNoIm+0f5HCg/LFB5zwY7GoIV8tUwNqqeduvXUT/juhx7WFJ12EaaNtc", // code 1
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
      const br = document.getElementById("row-brunch");
      if (br && d.rsvp) { br.insertAdjacentHTML("beforebegin", d.rsvp); if (typeof refresh === "function") refresh(); }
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
