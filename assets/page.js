/* Langue (français / arabe), en-tête (bouton doré « Pass Journée » sur les calculateurs, voir pass.js) et pied de page communs, petites fonctions */
const MAJ = "14/12/2026";   // date de la dernière vérification des règles (mise à jour par le robot surveillance.yml)
const ANNEE = 2026;          // année des règles affichée sur le site (changée par le robot en janvier)
// Site « Documents Tunisie » : laisser vide tant qu'il n'est pas en ligne (la carte de l'accueil reste « bientôt »).
// Quand il sera publié : const URL_DOCUMENTS = "https://documents.clicvia.com/";
const URL_DOCUMENTS = "https://documents.clicvia.com/";
// Menu de l'en-tête (toutes les pages) : les 5 calculateurs + notre annuaire des comptables (demande d'Ahmed, 06/10/2026 :
// « améliorer les liens entre site et moteur »). Lien externe = bouton à bordure dorée avec le logo de l'annuaire
// (copie locale assets/logo-comptables.svg : la CSP n'autorise que les images du site). Clic compté : « lien-site/comptables ».
const MENU_SITE = [
  ["https://comptables.clicvia.com/", "Trouver un comptable", "ابحث عن محاسب", "assets/logo-comptables.svg"],  // en premier : visible sur les petits écrans
  ["salaire-net/", "Salaire net", "الأجر الصافي"],
  ["impot-revenu/", "Impôt", "الضريبة"],
  ["credit/", "Crédit", "القرض"],
  ["auto-entrepreneur/", "Auto-entrepreneur", "المبادر الذاتي"],
  ["retenue-source/", "Retenue à la source", "الخصم من المورد"]
];

// La mémoire du navigateur est PARTAGÉE par tous les sites d'ah6259.github.io : n'accepter que « fr » ou « ar »
// (le site des conférences gardait « en » → textes tous cachés)
(function () {
  const html = document.documentElement;
  const racine = html.dataset.racine || "";                      // dossier des fichiers (style, scripts, images)
  // UNE ADRESSE PAR LANGUE (21/11/2026, tools/construire.py) : la page française est à son adresse, la page arabe dans ar/.
  // Sur ces pages (data-langue-fixe), la langue est celle de l'ADRESSE : le bouton de langue ouvre l'autre adresse
  // (data-autre-langue, mêmes paramètres, même ancre) ; un ancien lien « ?lang=ar », ou un visiteur venu d'une page du site
  // qui avait choisi l'autre langue, est renvoyé vers la bonne adresse. Jamais pour un robot (Google, visiteur simulé) ni dans un cadre.
  // video/ garde une seule adresse (?lang=ar) et l'ancien bouton qui change la page sur place.
  const FIXE = html.dataset.langueFixe === "fr" || html.dataset.langueFixe === "ar" ? html.dataset.langueFixe : "";
  const site = html.dataset.site !== undefined ? html.dataset.site : racine;   // dossier des PAGES (ar/… sur une page arabe)
  window.racinePages = () => site;
  let langue = "fr", gardee = "";
  try { gardee = /^(fr|ar)$/.test(localStorage.getItem("langue") || "") ? localStorage.getItem("langue") : ""; } catch (e) {}
  langue = gardee || ((navigator.language || "").startsWith("ar") ? "ar" : "fr");
  const demande = new URLSearchParams(location.search).get("lang");
  if (demande === "ar" || demande === "fr") langue = demande;
  // janvier 2027 : le choix de langue est GARDÉ avant d'ouvrir l'autre adresse (bouton du haut ET lien « Cette page en arabe » du bas) ; sinon la page
  // arabe lisait l'ancien choix et renvoyait le visiteur au français. Une page que l'on quitte (« partie ») ne réécrit plus jamais ce choix.
  let partie = false;
  ["click", "auxclick"].forEach(ev => document.addEventListener(ev, e => {
    const a = e.target && e.target.closest ? e.target.closest("a[hreflang]") : null;
    if (a && a.host === location.host && /^(fr|ar)$/.test(a.hreflang)) { partie = a.hreflang !== html.lang; try { localStorage.setItem("langue", a.hreflang); } catch (x) {} }
  }, true));
  const aller = () => {                                           // autre adresse de la même page, mêmes paramètres, même ancre
    const q = new URLSearchParams(location.search); q.delete("lang");
    const u = html.dataset.autreLangue + (q.toString() ? "?" + q : "") + location.hash;
    partie = true;
    if (window.allerVers) return window.allerVers(u);            // pour les tests
    try { location.replace(u); } catch (e) {}
  };
  if (FIXE) {
    let robot = false;
    try { robot = navigator.webdriver === true || window.top !== window.self; } catch (e) { robot = true; }
    const duSite = (document.referrer || "").indexOf(location.origin + "/") === 0;
    const voulue = (demande === "ar" || demande === "fr") ? demande : (duSite ? gardee : "");
    langue = FIXE;
    if (voulue && voulue !== FIXE && !robot) aller();
  }

  window.T = (fr, ar) => html.lang === "ar" ? ar : fr;

  // sélecteur de langue commun clicvia-ds (§ 91, 17/12/2026) : « Fr | ع » ; la langue de la page est marquée (aria-current), l'AUTRE
  // (class="langue", vrai lien vers l'autre adresse) change de langue ; au téléphone, seule l'autre langue reste visible (44 px)
  function langues() {
    const esc = s => String(s).replace(/&/g, "&amp;").replace(/"/g, "&quot;").replace(/</g, "&lt;");
    const autre = FIXE ? (html.dataset.autreLangue || "") : "?lang=" + (html.lang === "ar" ? "fr" : "ar");
    const lien = (l, court, long) => html.lang === l
      ? `<a aria-current="true" href="${esc(location.pathname)}" hreflang="${l}" lang="${l}" title="${long}">${court}</a>`
      : `<a class="langue" href="${esc(autre)}" hreflang="${l}" lang="${l}" title="${long}">${court}</a>`;
    return `<nav class="ds-langues" aria-label="${T("Langue", "اللغة")}">${lien("fr", "Fr", "Français")}${lien("ar", "ع", "العربية")}</nav>`;
  }
  function cadre() {
    // bouton doré « Pass Journée » : SEULEMENT sur les calculateurs et les pages du Pass (<body data-pass>),
    // jamais sur l'accueil (décision d'Ahmed, 06/10/2026 : le visiteur partirait). Voir assets/pass.js.
    const passIci = !!document.body && document.body.hasAttribute("data-pass");
    const e = document.getElementById("entete");
    if (e) e.innerHTML = `
      <div class="wrap">
        <a class="logo" href="${site || "./"}">
          <img class="logo-mark" src="${racine}assets/logo.svg" alt="" width="34" height="34">
          <span class="logo-nom">${T("Outils pratiques Tunisie", "أدوات عملية تونس")}
            <small>${T("1 calcul gratuit par jour · règles 2026", "حساب مجاني كل يوم · قواعد 2026")}</small></span>
        </a>
        <div class="entete-boutons">
          ${passIci ? `<a class="entete-pass${typeof passActif === "function" && passActif() ? " actif" : ""}" href="${site}pass/"><span class="long">${T("Pass Journée", "باقة اليوم")}</span><span class="court">${T("Pass", "الباقة")}</span></a>` : ""}
          <button class="partager" type="button" aria-label="${T("Partager cette page", "شارك هذه الصفحة")}" title="${T("Partager", "شارك")}"><svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="18" cy="5" r="3"/><circle cx="6" cy="12" r="3"/><circle cx="18" cy="19" r="3"/><path d="M8.6 13.5l6.8 4M15.4 6.5l-6.8 4"/></svg></button>
          ${langues()}
        </div>
      </div>
      <nav class="menu" aria-label="${T("Calculateurs", "الحاسبات")}"><div class="wrap">${MENU_SITE.map(([h, fr, ar, ico]) => /^https:/.test(h)
        ? `<a class="menu-annuaire" href="${T(h, h + "ar/")}" target="_blank" rel="noopener" data-compteur="lien-site/comptables">${ico ? `<img src="${racine}${ico}" alt="" width="20" height="20">` : ""}${T(fr, ar)}</a>`
        : `<a href="${site}${h}"${location.pathname.endsWith("/" + h) ? ' aria-current="page"' : ""}>${T(fr, ar)}</a>`).join("")}</div></nav>`;
    const p = document.getElementById("pied");
    if (p) p.innerHTML = `
      <div class="wrap">
        <a class="ds-signature" href="${T("https://clicvia.com/", "https://clicvia.com/ar/")}" rel="noopener">Clicvia</a>
        <div class="pied-logo"><img src="${racine}assets/logo.svg" alt="" width="24" height="24"> ${T("Outils pratiques Tunisie", "أدوات عملية تونس")}</div>
        <nav>
          <a href="${site}salaire-net/">${T("Salaire brut ⇄ net", "الأجر الخام ⇄ الصافي")}</a>
          <a href="${site}impot-revenu/">${T("Impôt sur le revenu", "الضريبة على الدخل")}</a>
          <a href="${site}credit/">${T("Crédit immobilier et auto", "القرض العقاري والسيارة")}</a>
          <a href="${site}auto-entrepreneur/">${T("Auto-entrepreneur", "المبادر الذاتي")}</a>
          <a href="${site}retenue-source/">${T("Retenue à la source", "الخصم من المورد")}</a>
          <a href="${site}a-propos/">${T("Comment fonctionne le site ?", "كيف يعمل الموقع؟")}</a>
          ${site ? `<a href="${site}pass/">${T("Pass Journée", "باقة اليوم")}</a>` : ""}
          <a href="${site}#avis">${T("Votre avis", "رأيك")}</a>
        <a href="${T("https://clicvia.com/", "https://clicvia.com/ar/")}" rel="noopener" target="_blank">${T("Tous nos services", "كل خدماتنا")}</a>
        <a href="${T("https://clicvia.com/confidentialite/", "https://clicvia.com/ar/confidentialite/")}" rel="noopener" target="_blank">${T("Confidentialité", "الخصوصية")}</a>
        <a href="${T("https://clicvia.com/conditions/", "https://clicvia.com/ar/conditions/")}" rel="noopener" target="_blank">${T("Conditions d'utilisation", "شروط الاستعمال")}</a>
        </nav>
        <p>${T(`Règles vérifiées le ${MAJ} : loi de finances 2025 (barème de l'impôt), taux de la CNSS 2026.`,
               `قواعد تم التثبت منها في ${MAJ}: قانون المالية 2025 (جدول الضريبة)، نسب الضمان الاجتماعي 2026.`)}</p>
        <p>${T("Résultats indicatifs : ce site n'est pas un service officiel. Les calculs se font dans votre téléphone, aucune donnée n'est envoyée.",
               "نتائج تقريبية: هذا الموقع ليس خدمة رسمية. الحساب يتم في هاتفك، لا تُرسل أي معطيات.")}</p>
        <p>${T("Photos : Wikimedia Commons, licences libres —", "الصور: ويكيميديا كومنز، رخص حرة —")} <a href="${site}a-propos/#photos">${T("auteurs et licences", "المؤلفون والرخص")}</a>.</p>
        <p>© 2026 Outils pratiques Tunisie — ${T("tous droits réservés.", "جميع الحقوق محفوظة.")}</p>
      </div>`;
    document.querySelectorAll(".langue").forEach(b =>
      b.addEventListener("click", ev => {
        if (ev && ev.preventDefault) ev.preventDefault();
        const l = html.lang === "ar" ? "fr" : "ar";
        if (!FIXE) return appliquer(l);
        try { localStorage.setItem("langue", l); } catch (e) {}
        aller();
      }));
    // bouton Partager (demande d'Ahmed) : menu de partage du téléphone, sinon WhatsApp avec le lien de la page
    document.querySelectorAll(".partager").forEach(b => b.addEventListener("click", async () => {
      const url = location.href.split("#")[0].replace(/[?&]lang=(fr|ar)/, ""), titre = document.title.split(" | ")[0];
      try { if (window.goatcounter && window.goatcounter.count) window.goatcounter.count({ path: "partage" + location.pathname.replace(/^\/outils-pratiques-tunisie\//, "/"), title: "Partage", event: true }); } catch (e) {}
      return window.partagerLien();
    }));
    document.querySelectorAll("[data-maj]").forEach(x => x.textContent = MAJ);
    // texte de remplacement des photos dans la langue choisie
    document.querySelectorAll("img[data-alt-ar]").forEach(i => {
      if (!i.dataset.altFr) i.dataset.altFr = i.alt;
      i.alt = html.lang === "ar" ? i.dataset.altAr : i.dataset.altFr;
    });
  }

  function appliquer(l) {
    html.lang = l; html.dir = l === "ar" ? "rtl" : "ltr";
    if (!partie) try { localStorage.setItem("langue", l); } catch (e) {}
    cadre();
    document.dispatchEvent(new Event("langue"));
  }
  // carte « Documents prêts à remplir » de l'accueil : devient un lien quand URL_DOCUMENTS est rempli
  function carteDocuments() {
    const c = document.getElementById("carte-documents");
    if (!URL_DOCUMENTS || !c || c.tagName === "A") return;
    const a = document.createElement("a");
    a.className = "carte outil"; a.id = c.id; a.href = T(URL_DOCUMENTS + "fr/", URL_DOCUMENTS);   // § 73 : Documents = arabe à la racine, français sous fr/
    a.target = "_blank"; a.rel = "noopener";
    a.innerHTML = c.innerHTML;
    const badge = a.querySelector(".badge"); if (badge) badge.remove();
    a.insertAdjacentHTML("beforeend", '<span class="fleche">→</span>');
    c.replaceWith(a);
  }
  document.addEventListener("DOMContentLoaded", () => { carteDocuments(); appliquer(langue); });
})();

/* Boutons de choix (un seul actif) : <div class="choix" data-nom="x"><button data-v="..."> */
function choixValeur(nom) {
  const b = document.querySelector(`.choix[data-nom="${nom}"] button.on`);
  return b ? b.dataset.v : null;
}
document.addEventListener("click", e => {
  const b = e.target.closest(".choix button");
  if (!b) return;
  b.parentNode.querySelectorAll("button").forEach(x => { x.classList.toggle("on", x === b); x.setAttribute("aria-pressed", x === b ? "true" : "false"); });
  document.dispatchEvent(new Event("recalcul"));
});
/* le choix actif est annoncé aux lecteurs d'écran (aria-pressed) ; le recliquer ne change rien, c'est normal (cliquer_tout, 14/12/2026) */
function marquerChoix() { document.querySelectorAll(".choix button").forEach(x => x.setAttribute("aria-pressed", x.classList.contains("on") ? "true" : "false")); }
if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", marquerChoix); else marquerChoix();

function lienWhatsApp(texte) {
  return "https://wa.me/?text=" + encodeURIComponent(texte + " " + location.href.split("?")[0]);
}
const ICONE_WHATSAPP = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2a10 10 0 0 0-8.6 15.1L2 22l5-1.3A10 10 0 1 0 12 2zm5.4 14.1c-.2.6-1.3 1.2-1.8 1.2-.5.1-1 .2-3.3-.7-2.8-1.1-4.6-4-4.7-4.2-.1-.2-1.1-1.5-1.1-2.9s.7-2 1-2.3c.2-.3.5-.3.7-.3h.5c.2 0 .4 0 .6.5l.8 2c.1.2.1.3 0 .5l-.4.6-.4.4c-.1.1-.3.3-.1.6.2.3.8 1.3 1.7 2.1 1.2 1 2.1 1.3 2.4 1.5.3.1.5.1.6-.1l.9-1c.2-.3.4-.2.6-.1l1.9.9c.3.1.5.2.5.3.1.1.1.6-.1 1.2z"/></svg>';

/* ---- Protection légère contre la copie (consigne d'Ahmed, 05/10/2026) ----
   Photos : pas de clic droit ni de glisser. Textes de valeur (.protege) : non sélectionnables (CSS) et,
   si on les copie quand même, la source est ajoutée. Restent copiables : montants calculés (.resultat),
   champs de formulaire et liens. Ce qu'on voit peut toujours être capturé : la vraie protection = licence + ©. */
const ZONE_COPIABLE = ".resultat, input, select, textarea, a";
const ZONE_PROTEGEE = ".hero, main .carte";
document.addEventListener("contextmenu", e => { if (e.target.closest("img, .illus")) e.preventDefault(); });
document.addEventListener("dragstart", e => { if (e.target.closest("img")) e.preventDefault(); });
document.addEventListener("copy", e => {
  const sel = window.getSelection();
  if (!sel || sel.isCollapsed || !e.clipboardData) return;
  const n = sel.anchorNode && (sel.anchorNode.nodeType === 1 ? sel.anchorNode : sel.anchorNode.parentElement);
  if (!n || n.closest(ZONE_COPIABLE) || !n.closest(ZONE_PROTEGEE)) return;
  e.clipboardData.setData("text/plain", sel.toString() + "\n\nSource : " + location.href.split("?")[0] + " — © tous droits réservés");
  e.preventDefault();
});
/* Pas d'affichage dans le cadre (iframe) d'un autre site */
(function () {
  if (window.top === window.self || location.protocol === "file:") return;
  let memeSite = false;
  try { memeSite = window.top.location.hostname === location.hostname; } catch (e) { memeSite = false; }
  if (!memeSite) { try { window.top.location.href = location.href; } catch (e) { document.documentElement.style.display = "none"; } }
})();

/* Clics comptés (25 novembre 2026, demande d'Ahmed, modèle Alerte Concours ; pas de gratuité) : ÉVÉNEMENTS GoatCounter
   « /outils-pratiques-tunisie/clic/<nom> » (préfixe du site dans le compteur commun), seulement si GoatCounter est là ; le lien s'ouvre toujours.
   - tout lien vers la page pass/ (FR ou ar/, jamais depuis pass/) : nom = data-clic (pass-resultat : ligne sous « Calculs qui vont ensemble »)
     sinon l'endroit (pass-entete, pass-blocage, pass-note, pass-renouveler, pass-pied, pass-a-propos, pass-autre) ;
   - « Calculs qui vont ensemble » (data-clic="calcul-lie") : clic/calcul-lie (titre : de quel calcul vers lequel).
   Avec un Pass actif, la ligne « Tous les calculs pendant 24 h : Pass Journée 7 DT » est cachée (inutile de le proposer). */
(function () {
  var ZONES = [["#pass-bloque", "pass-blocage"], ["#pass-note", "pass-note"], [".rappel-pass", "pass-renouveler"], ["a.entete-pass", "pass-entete"],
    ["#pied", "pass-pied"], ["#fonctionnement, #gratuit-pass", "pass-a-propos"]];
  var TITRES = { "pass-resultat": "Clic vers le Pass (sous le résultat, calculs liés)", "pass-entete": "Clic vers le Pass (en-tête)",
    "pass-blocage": "Clic vers le Pass (calcul gratuit du jour déjà utilisé)", "pass-note": "Clic vers le Pass (petite ligne du résultat)",
    "pass-renouveler": "Clic « Renouveler mon Pass »", "pass-pied": "Clic vers le Pass (pied de page)", "pass-a-propos": "Clic vers le Pass (Comment fonctionne le site ?)" };
  function dossier(p) { var m = String(p).match(/([a-z-]+)\/$/); return m ? m[1] : "accueil"; }
  window.nomClic = function (a) {
    var u; try { u = new URL(a.getAttribute("href") || "", location.href); } catch (x) { return ""; }
    var dc = (a.getAttribute("data-clic") || "").replace(/[^a-z-]/g, "");
    if (dc === "calcul-lie") return dc;
    if (!/\/pass\/$/.test(u.pathname) || /\/pass\/$/.test(location.pathname)) return "";      // seulement vers pass/, jamais depuis pass/
    var nom = dc;
    for (var i = 0; !nom && i < ZONES.length; i++) if (a.closest(ZONES[i][0])) nom = ZONES[i][1];
    return nom || "pass-autre";
  };
  document.addEventListener("click", function (e) {
    var a = e.target && e.target.closest && e.target.closest("a[href]");
    var nom = a ? window.nomClic(a) : "";
    if (!nom) return;
    var titre = TITRES[nom] || "Clic vers le Pass";
    if (nom === "calcul-lie") { var u = new URL(a.getAttribute("href"), location.href); titre = "Calcul lié : " + dossier(location.pathname) + " -> " + dossier(u.pathname); }
    try { if (window.goatcounter && typeof window.goatcounter.count === "function")
      window.goatcounter.count({ path: "/outils-pratiques-tunisie/clic/" + nom, title: titre, event: true }); } catch (x) {}
  });
  function cacherSiPass() {
    if (typeof passActif === "function" && passActif()) document.querySelectorAll(".lies-pass").forEach(function (x) { x.hidden = true; });
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", cacherSiPass); else cacherSiPass();
})();

/* Installation sur le téléphone : service worker PRUDENT (sw.js : réseau d'abord pour les pages et les données).
   Seulement en https (jamais en file: pendant les tests locaux). */
if ("serviceWorker" in navigator && location.protocol === "https:") {
  window.addEventListener("load", () => {
    try { navigator.serviceWorker.register(BASE_SITE + "sw.js", { scope: BASE_SITE }).catch(() => {}); } catch (e) { /* rien : le site marche sans */ }
  });
}

/* Lien discret vers l'annuaire gratuit des comptables, sous chaque résultat (décision d'Ahmed, 05/10/2026).
   Le cadre (#lien-pro) est caché dans la page (attribut hidden) ; chaque calculateur appelle lienPro(true)
   seulement quand un résultat est calculé. Clic compté (anonyme) dans GoatCounter : événement « lien-comptables/<calculateur> ». */
function lienPro(visible) {
  const b = document.getElementById("lien-pro");
  if (b) b.hidden = !visible;
}
document.addEventListener("click", e => {
  const a = e.target.closest && e.target.closest("a[data-compteur]");
  if (!a) return;
  try { if (window.goatcounter && window.goatcounter.count) window.goatcounter.count({ path: a.dataset.compteur, title: a.dataset.compteur.startsWith("lien-site/") ? "Bouton Trouver un comptable" : "Clic vers l'annuaire des comptables", event: true }); } catch (x) { /* rien : le lien marche sans */ }
});

/* DESIGN.1 (§ 77, décembre 2026) : rangée qui défile (menu du haut) -> classe « deborde-fin » tant qu'il reste à voir au bout */
(function () {
  var SEL = ".menu .wrap";
  function maj() {
    document.querySelectorAll(SEL).forEach(function (el) {
      var reste = el.scrollWidth - el.clientWidth - Math.abs(el.scrollLeft);
      el.classList.toggle("deborde-fin", reste > 4);
    });
  }
  window.majDebordement = maj;                                    // crochet des tests
  document.addEventListener("scroll", maj, true);
  window.addEventListener("resize", maj);
  window.addEventListener("load", maj);
  function debut() { maj(); setTimeout(maj, 800); setTimeout(maj, 2500); }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", debut); else debut();
})();

/* >>> vidéo de présentation : page video/ partagée par le bouton « Partager » (outil vidéos d'Ahmed) */
/* Adresse du site (11 octobre 2026) : outils.clicvia.com (racine « / ») ; l'ancienne adresse ah6259.github.io/outils-pratiques-tunisie/ redirige
   vers elle. BASE_SITE = dossier du site selon l'adresse ; GoatCounter garde le préfixe /outils-pratiques-tunisie (compteur commun). */
var BASE_SITE = /\.github\.io$/.test(location.hostname) ? "/outils-pratiques-tunisie/" : "/";
window.goatcounter = window.goatcounter || {};
window.goatcounter.path = function (p) { return BASE_SITE === "/" ? "/outils-pratiques-tunisie" + p : p; };
window.VIDEO_SITE = {"base": BASE_SITE, "defaut": "fr", "nom": {"fr": "Outils pratiques Tunisie", "ar": "أدوات عملية تونس"}};
/* Bouton « Partager » (demande d'Ahmed, octobre 2026) : partage un LIEN vers la page vidéo du site (qui montre la vidéo
   de présentation, avec un gros bouton « Ouvrir le site ») + l'adresse du site dans le texte. WhatsApp et Facebook
   affichent l'aperçu de la page vidéo (grande image, vidéo lisible sur Facebook). Menu de partage du téléphone, sinon WhatsApp.
   Espace professionnels des annuaires : page « video-pro/ ». Réglages : window.VIDEO_SITE (juste au-dessus). */
(function () {
  var S = window.VIDEO_SITE, ORIGINE = S.base === "/" ? "https://outils.clicvia.com" : "https://ah6259.github.io";
  function langue() { return document.documentElement.lang || S.defaut; }
  function M(o) { return o[langue()] || o[S.defaut] || o.fr; }
  // page vidéo à partager (et page du site correspondante) selon la page où l'on est
  window.pageVideo = function () {
    var chemin = location.pathname, pro = false;
    for (var i = 0; i < (S.pro || []).length; i++) if (chemin.indexOf(S.base + S.pro[i]) === 0) pro = true;
    var l = langue(), q = l !== S.defaut ? "?lang=" + l : "";
    // une adresse par langue (21/11/2026) : le site en arabe est à ar/ (la page vidéo garde ?lang=ar)
    return { page: ORIGINE + S.base + (pro ? "video-pro/" : "video/") + q, site: ORIGINE + S.base + (pro ? S.site_pro + q + (S.ancre_pro || "") : (l === "ar" ? "ar/" : "")),
             titre: M(pro ? S.titre_pro : S.nom) };
  };
  window.partagerLien = function (titre, site) {
    var v = window.pageVideo(), t = titre || v.titre;
    if (site) v.site = site;
    var texte = t + "\n" + M({ fr: "Le site : ", ar: "الموقع: ", en: "The website: " }) + v.site + "\n" + M({ fr: "Regardez la vidéo :", ar: "شاهد الفيديو:", en: "Watch the video:" });
    function whatsapp() { window.open("https://wa.me/?text=" + encodeURIComponent(texte + " " + v.page), "_blank", "noopener"); return "whatsapp"; }
    if (navigator.share) {
      return navigator.share({ title: t, text: texte, url: v.page }).then(function () { return "lien"; }, function (e) {
        return e && e.name === "AbortError" ? "annule" : whatsapp();
      });
    }
    return Promise.resolve(whatsapp());
  };
  // page vidéo : textes dans la langue de la page (data-vfr / data-var / data-ven), vidéo de la langue (data-src-fr…)
  function traduire() {
    var l = langue();
    var el = document.querySelectorAll("[data-vfr]");
    for (var i = 0; i < el.length; i++) { var t = el[i].getAttribute("data-v" + l) || el[i].getAttribute("data-v" + S.defaut); if (t && el[i].textContent !== t) el[i].textContent = t; }
    var v = document.querySelector(".video-lecteur");
    if (v) {
      var s = v.getAttribute("data-src-" + l) || v.getAttribute("data-src-defaut") || v.getAttribute("src");
      if (!v.getAttribute("data-src-defaut")) v.setAttribute("data-src-defaut", v.getAttribute("src"));
      if (v.getAttribute("src") !== s) v.setAttribute("src", s);
      if (!v.getAttribute("data-poster-defaut")) v.setAttribute("data-poster-defaut", v.getAttribute("poster"));
      var po = v.getAttribute("data-poster-" + l) || v.getAttribute("data-poster-defaut");
      if (v.getAttribute("poster") !== po) v.setAttribute("poster", po);
    }
    // lien discret « Vidéo de présentation » en bas de l'accueil et de À propos -> la page vidéo
    var p = location.pathname.replace(/index\.html$/, "");
    if ((p === S.base || p === S.base + "a-propos/" || p === S.base + "ar/" || p === S.base + "ar/a-propos/") && document.body) {   // body absent (langue posée dans <head>) : fait au DOMContentLoaded
      var b = document.getElementById("lien-video");
      if (!b) {
        b = document.createElement("p"); b.id = "lien-video"; b.className = "lien-video"; b.appendChild(document.createElement("a"));
        var m = document.querySelector("main"); if (m) m.insertAdjacentElement("afterend", b); else document.body.appendChild(b);
      }
      b.firstChild.href = S.base + "video/" + (l !== S.defaut ? "?lang=" + l : "");
      b.firstChild.textContent = M({ fr: "Vidéo de présentation", ar: "الفيديو التقديمي", en: "Presentation video" });
    }
  }
  document.addEventListener("click", function (e) {
    var b = e.target && e.target.closest && e.target.closest("[data-partager-video]");
    if (!b) return;
    e.preventDefault();
    try { if (window.goatcounter && window.goatcounter.count) window.goatcounter.count({ path: "partage" + location.pathname.replace(S.base, "/"), title: "Partage", event: true }); } catch (x) {}
    window.partagerLien();
  });
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", function () { setTimeout(traduire, 0); }); else setTimeout(traduire, 0);
  document.addEventListener("langue", function () { setTimeout(traduire, 0); });
  try { new MutationObserver(function () { setTimeout(traduire, 0); }).observe(document.documentElement, { attributes: true, attributeFilter: ["lang"] }); } catch (x) {}
})();
/* <<< vidéo de présentation */
