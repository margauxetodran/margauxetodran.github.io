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
  "m+EQ0LVWu/77d8etZEQY6voKClBI0MXLAyejrYJg8u1fzOPN9b8JDoP1oOiHp1YQHeNMZIuyF+yCNjeqANhCbsshyHZslOik4YbwVKFFwSDHbUPUiDZr5XNvqydmI0XVC7T66XX2FwCukv54L51dEVavnp8fOK0uZ3VsrPLa8Bt+DVhOJaBT1MU0tqrC85qVzCFvtHzFQcVJKMt1+WT0/BTQo/8aZUH3v4UOlUfbVrwQyTaIqViADEsQlpyAX+/i4uiJNWsMbLy5gEtcXzrpk93wzAr3y1GePyjrk8R7KSystudTRbD8wtPduKuDd4rjOODO1Yt8l1rCvuGdWb6yy0MOkW3sLGtQpme+Ud0y7xhsU7QduuR48GIzOqtCO6qg3Z9PJI6kpsr9Pk0hG+Idq61vdzFQrwcErAbUhK96/K9Lby9A4ziBWpABbo3bwkV4TunpfLb2i2pTsEYCxaL7oEXr8bOMDZPa2Pl6JDxqAkkf4rCj5owTi8tJGN4K/i5rRiTKPpmxBlpKFgTSfdDSezKBclSESrYuJUDq51wfJsNPYVMtMMBI5Y9Sl99r4XS5LxXVgJa40K66S/grZEMz/Iqiu+VXhjLkw8CSoOUtJzBmiAEJ8RwxxGdbaY/cedESgxFOPzmQr7kqgjp8gvOj596roFI8Lr9bvVw7FV14EfGKe/8N1BYkj8uKUlTx4D5LczchVbK7SxpQz9T7hLp5DWSDe00Du9mDC8EmHj25QqHmybFsCH72JM78KlM+ts4Bh1/I8zWZpd9SmBUz9m3KVIiD5zZr63K4R3hMGDmg0rIKczs9XFuKYs6cX4fW8Xs9mAtRaT52IQM13E1y8mSXdSkhzIG3mhoADz5MVircYnYj9dgPKC5WaQvgcahWy8wr4VFiilQ46UoFAgIPx4HlVlwsrsceFzoP1dNftunvgJ5oXDt6fqvp35I/OVr2Jmoj+J5Y8C57QQaI7zaxW5kzOrjPAQb46vBELmRvMSRMX7Oj9z1e8pFnycBTXoLnRPY8hZ8CZkpO5AqnqENRUyKW0EsF4jPYLjyULskiv3ehf3iL/RI+Qt/mkx1sApfBVbLaQREOosLOKg7M1xUtsIcfWvIYfzWK8A6wggpPfiMGaOys40pmB+Fe+tJV6mIjhTr1u8Iu/50fOmViZBAv40Rw6jIAHpwkVlOVV747BDdlMRhKcJvKCRqgQIQy47ZDLH038B2Pf0IImS+lFLa5m4Ed4SDoU0UcfqDsdtknXyrSBTIXCRhQTB9dK4VovOjVQCSGoobPk4X1eO/XHFAA+VpLUwmfIFrhSaJzBHEy1j4Io5qibHk083JgfLkzlav5dACEfZCIcPFyOigUd4+B4JUaALY3pathykcevQH82cCt27VofNB5pppkOYVvNw8BZ9uj/lBTg0d2/QnI1sIci/BP+XFn1mFRrrexFOgILYoxUaaGDkIYOjfTCUuNictRscJXTItdbIbWwlHMmiDEU5UQM+kjvkIHkbE9Oap3FHFFHhmLtvpIUewbX9lZNxMVmutbtImMRmzmraHxgbZo8k+lIp8JwPZE/KLXfvTyBLm6+KqVFNrB/q6eKuHqPIHppgmlIo3xHXdiJe0D5pjmHLdwOBrUlGcFRZl06bnJFsCtwnmNufx8AcDFvtDJLXYcL++7GbdcZHgsT0f1C89qAhv7te++UFXCHg33YvbPWxvjgsbKdNlqxq3sKYo5dbqdKTGYwoefJf+Vqj0rKzQqUVIqOPZ5AJvqfQJf+WGgsx8/JTMOxFSqfMp5sEAe+gg2H8ApMIpteJfB1HpT0xLJUZCLyrXGXsy2uOp1ZstnxqZo6tWmcUt3mcwQM03j5XV+dwoN9FOIrA1Tla60Q3jQz1yed0oXWvLaeKd4Mpz8y687dchNnpb4DOXAfdvSCticNE9vbtLhX/bfZWc=", // code 1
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
