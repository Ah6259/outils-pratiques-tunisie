// Test automatique d'Outils pratiques Tunisie — à lancer après chaque modification :
//   node tools/test_site.mjs
// jsdom s'installe une fois par PC :  npm install --no-save --no-package-lock jsdom
import { JSDOM, VirtualConsole } from "jsdom";
import { readFileSync, existsSync, readdirSync, statSync } from "fs";
import { execSync } from "child_process";
import { fileURLToPath } from "url";
import { dirname, join } from "path";
import { createRequire } from "module";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const lire = f => readFileSync(join(root, f), "utf8");
// UNE ADRESSE PAR LANGUE (21/11/2026) : les pages sont fabriquées depuis tools/sources/ (bilingues) par tools/construire.py ;
// <chemin> = page française seule, ar/<chemin> = page arabe seule. lireSource = la page bilingue écrite à la main.
const lireSource = f => existsSync(join(root, "tools/sources", f)) ? readFileSync(join(root, "tools/sources", f), "utf8") : lire(f);
const versionAr = (chemin, lang) => lang === "ar" && existsSync(join(root, "ar", chemin)) ? "ar/" + chemin : chemin;
let erreurs = 0;
const check = (desc, cond) => { console.log((cond ? "OK   " : "FAIL ") + desc); if (!cond) erreurs++; };
{ // 30/11/2026 (Ahmed : « tous les sites ont la même chose ») : textes communs du parcours d'achat = ceux du module (bloc PARCOURS de
  // assets/pass-commun.js), écrits dans des éléments data-pc ; aucun message WhatsApp ni texte commun écrit à la main (pages et scripts)
  const { verifierSite } = await import((await import("node:url")).pathToFileURL(join(root, "tools/pass_commun_textes.mjs")).href);
  const pb = verifierSite(root);
  check("textes communs du parcours d'achat = module commun (data-pc), aucun écrit à la main" + (pb.length ? " : " + pb.slice(0, 3).join(" | ") : ""), !pb.length); }
{ // 06/12/2026 (étude « Pass sans achat », « plus de confiance ») : formulaire d'achat JUSTE sous le prix (offre), avant « Comment ça marche ? »,
  // § 87 (14/12/2026) : « J'ai un code » APRÈS le formulaire ; vendeur nommé (Clicvia, clicvia.com) dans l'étape de paiement ; FR et AR
  for (const f of ["pass/index.html", "ar/pass/index.html"]) {
    const h = lire(f), iForm = h.indexOf('id="pass-form"'), iOffre = h.search(/<section class="offre-pro" id="offre"/);
    check(`${f} : formulaire d'achat juste sous l'offre (avant « Comment ça marche ? »), « J'ai un code » après le formulaire (§ 87)`,
      iOffre > 0 && iForm > iOffre && h.indexOf('id="code-acces"') > iForm && h.indexOf('class="etapes"') > iForm
      && !/<section\b/.test(h.slice(h.indexOf("</section>", iOffre), h.lastIndexOf("<section", iForm))));
    check(`${f} : « Comment ça marche ? » compact (§ 66) : replié au départ, titre + nombre d'étapes, détails dedans`,
      /<section class="carte comment-pass" id="comment-pass">\s*<details class="comment-pli"><summary><h2>[\s\S]{0,120}?(?:Comment ça marche|كيف يعمل)[\s\S]{0,80}?<\/h2><span class="comment-n">[\s\S]{0,80}?(?:étapes|خطوات)[\s\S]{0,40}?<\/summary>[\s\S]*?class="etapes"[\s\S]*?<\/details>\s*<\/section>/.test(h));
    check(`${f} : vendeur nommé (Clicvia, clicvia.com) dans l'étape de paiement`, /<p class="paie-vendeur"><span[^>]*data-pc="paieVendeur">[^<]*Clicvia[^<]*clicvia\.com/.test(h));
  }
}

const proche = (a, b) => Math.abs(a - b) < 0.0015;   // au millime près

// ---- 1. Calculs comparés à des résultats de référence -----------------------
const c = createRequire(import.meta.url)(join(root, "assets/calcul.js"));
// Exemple publié (guide de paie 2026) : 2 500 DT brut, célibataire
let r = c.brutVersNet(2500, {});
check("2 500 brut : CNSS 242,000", proche(r.cnss, 242));
check("2 500 brut : IRPP 398,233 / mois", proche(r.irpp, 398.233));
check("2 500 brut : CSS 10,457 / mois", proche(r.css, 10.457));
check("2 500 brut : net 1 849,310 (référence publiée)", proche(r.net, 1849.31));
// Barème calculé à la main
check("IRPP 5 000 DT/an = 0", c.irppAnnuel(5000).total === 0);
check("IRPP 10 000 DT/an = 750", proche(c.irppAnnuel(10000).total, 750));
check("IRPP 20 000 DT/an = 3 250", proche(c.irppAnnuel(20000).total, 3250));
check("IRPP 100 000 DT/an = 32 750", proche(c.irppAnnuel(100000).total, 32750));
check("IRPP de 0 et d'un revenu négatif = 0", c.irppAnnuel(0).total === 0 && c.irppAnnuel(-50).total === 0);
check("8 tranches dans le barème", c.REGLES.bareme.length === 8);
check("CSS nulle sous 5 000 DT", c.cssAnnuelle(4999) === 0 && proche(c.cssAnnuelle(20000), 100));
// Plafond des frais professionnels : 2 000 DT/an
check("frais professionnels plafonnés à 2 000", c.imposableAnnuel(100000, {}).fraisPro === 2000);
check("frais professionnels à 10 % sous le plafond", proche(c.imposableAnnuel(15000, {}).fraisPro, 1500));
// Famille : chef 300 + 100 par enfant, 4 enfants au maximum
check("déductions : chef + 2 enfants = 500", c.imposableAnnuel(20000, { chef: true, enfants: 2 }).deductions === 500);
check("déductions : 6 enfants comptés comme 4", c.imposableAnnuel(20000, { chef: true, enfants: 6 }).deductions === 700);
check("la famille augmente le net", c.brutVersNet(1500, { chef: true, enfants: 2 }).net > c.brutVersNet(1500, {}).net);
// Calcul inverse net -> brut
check("net 1 849,310 -> brut 2 500 (montant rond)", c.netVersBrut(1849.31, {}).brut === 2500);
// Références du simulateur de référence (relevées le 05/10/2026) : chaque ligne arrondie au millime
for (const [brut, famille, net] of [[2500, {}, 1849.310], [1500, {}, 1189.706], [1500, { chef: true, enfants: 2 }, 1200.332],
                                    [800, {}, 684.262], [5000, { chef: true, enfants: 3 }, 3348.256]])
  check(`simulateur de référence : ${brut} brut ${JSON.stringify(famille)} -> ${net}`, c.brutVersNet(brut, famille).net.toFixed(3) === net.toFixed(3));
check("net -> brut cohérent pour 900 DT", proche(c.brutVersNet(c.netVersBrut(900, {}).brut, {}).net, 900));
check("le net augmente avec le brut", [500, 1000, 2000, 4000, 8000].every((b, i, t) => !i || c.brutVersNet(b, {}).net > c.brutVersNet(t[i - 1], {}).net));
check("format tunisien : 1 849,310 DT", c.dt(1849.31).replace(/[⁦⁩  ]/g, "") === "1849,310DT");

// ---- 2. Pages (simulées sans navigateur) -------------------------------------
async function page(chemin, lang = "fr", modifier = js => js) {
  // comme un navigateur : chaque <script src> est remplacé par son contenu, puis tout s'exécute dans l'ordre
  // (modifier : permet de tester une variante d'un script, ex. URL_DOCUMENTS remplie)
  // lang = "ar" : la page arabe ar/<chemin> (une adresse par langue) ; video/ garde ?lang=ar
  const ar = versionAr(chemin, lang); const q = ar === chemin ? `?lang=${lang}` : ""; chemin = ar;
  const dossier = dirname(join(root, chemin));
  const html = lire(chemin).replace(/<script([^>]*) src="(?!https?:)([^"?]+)(\?[^"]*)?"([^>]*)><\/script>/g,
    (_, a, src) => `<script>${modifier(readFileSync(join(dossier, src), "utf8"), src)}</script>`);
  const dom = new JSDOM(html, { url: `https://outils.clicvia.com/${chemin.replace("index.html", "")}${q}`,
                               runScripts: "dangerously", pretendToBeVisual: true });
  await new Promise(ok => dom.window.addEventListener("load", ok));
  return dom.window;
}
const texte = el => el.textContent.replace(/[⁦⁩  ]/g, " ").replace(/\s+/g, " ");

let w = await page("salaire-net/index.html");
let d = w.document;
check("salaire : résultat affiché au chargement (1 500 DT -> 1 189,706)", texte(d.getElementById("grand")).includes("1 189,706"));
check("salaire : tableau CNSS / impôt / CSS / net", d.querySelectorAll("#tableau tr").length === 5);
check("salaire : barre de répartition en 4 parts", d.querySelectorAll("#barre span").length === 4);
d.getElementById("montant").value = "2500";
d.getElementById("montant").dispatchEvent(new w.Event("input"));
check("salaire : 2 500 -> 1 849,310 à l'écran", texte(d.getElementById("grand")).includes("1 849,310"));
d.getElementById("chef").checked = true; d.getElementById("chef").dispatchEvent(new w.Event("input"));
check("salaire : cocher chef de famille change le net", !texte(d.getElementById("grand")).includes("1 849,310"));
d.getElementById("chef").checked = false; d.getElementById("chef").dispatchEvent(new w.Event("input"));
d.querySelector('.choix[data-nom="sens"] button[data-v="net"]').dispatchEvent(new w.MouseEvent("click", { bubbles: true }));
d.getElementById("montant").value = "1849.31"; d.getElementById("montant").dispatchEvent(new w.Event("input"));
check("salaire : mode « je connais le net » -> brut 2 500", texte(d.getElementById("grand")).includes("2 500,000"));
check("salaire : détail des tranches", d.querySelectorAll("#detail tr").length >= 8);
check("salaire : lien WhatsApp", d.getElementById("partage").href.startsWith("https://wa.me/?text="));
check("salaire : français par défaut", d.documentElement.lang === "fr" && d.documentElement.dir === "ltr");

w = await page("salaire-net/index.html", "ar");
d = w.document;
check("salaire en arabe : lang=ar et dir=rtl", d.documentElement.lang === "ar" && d.documentElement.dir === "rtl");
check("salaire en arabe : titre du résultat en arabe", /[؀-ۿ]/.test(d.getElementById("titre-res").textContent));
check("salaire en arabe : montants isolés (ordre lisible)", d.getElementById("grand").textContent.startsWith("⁦"));
check("salaire en arabe : bouton court « Fr » (titre « Français »)", d.querySelector(".langue").textContent === "Fr" && d.querySelector(".langue").title === "Français");

w = await page("impot-revenu/index.html");
d = w.document;
check("impôt : 20 000 DT -> 3 250,000", texte(d.getElementById("grand")).includes("3 250,000"));
check("impôt : 3 tranches + total", d.querySelectorAll("#tableau tr").length === 4);
d.getElementById("revenu").value = "0"; d.getElementById("revenu").dispatchEvent(new w.Event("input"));
check("impôt : revenu 0 -> 0,000", texte(d.getElementById("grand")).includes("0,000"));

// ---- 3. Règles communes : référencement, aperçu, licence, cache ----------------
const TOUTES = ["index.html", "salaire-net/index.html", "impot-revenu/index.html", "a-propos/index.html",
                "credit/index.html", "auto-entrepreneur/index.html", "retenue-source/index.html",
                "pass/index.html", "pass/conditions/index.html"];
// LANGUES.LIENS (10/12/2026, même réparation que Documents) : Bing montrait la page arabe aux recherches françaises (aucun lien <a> lisible
// sans script vers l'autre langue). Chaque page à deux langues doit avoir, dans le HTML SERVI : un <a href hreflang rel="alternate"> vers
// CHAQUE autre version du <head>, <meta http-equiv="content-language"> = <html lang>, titre <= 60 (<= 70 en arabe) sans « … »,
// description 40-155 ; plan du site avec xmlns:xhtml et les mêmes xhtml:link que le <head>.
{
  const LL_BASE = "https://outils.clicvia.com/";
  const plan = lire("sitemap.xml");
  const blocs = new Map([...plan.matchAll(/<url><loc>([^<]+)<\/loc>([\s\S]*?)<\/url>/g)].map(m => [m[1], m[2]]));
  const attrsDe = tag => Object.fromEntries([...tag.matchAll(/([\w:-]+)="([^"]*)"/g)].map(m => [m[1].toLowerCase(), m[2]]));
  const pb = [];
  let vues = 0;
  for (const f of [...TOUTES, ...TOUTES.map(p => "ar/" + p)]) {
    const h = lire(f), url = new URL(f.replace(/index\.html$/, ""), LL_BASE).href;
    const tete = h.slice(0, h.indexOf("</head>"));
    const alt = {};
    for (const t of tete.match(/<link\b[^>]*>/g) || []) { const a = attrsDe(t); if (a.rel === "alternate" && a.hreflang && a.href) alt[a.hreflang] = a.href; }
    const autres = Object.entries(alt).filter(([l, u]) => l !== "x-default" && u !== url);
    if (!autres.length) continue;
    vues++;
    const lang = (h.match(/<html\b[^>]*\slang="([^"]+)"/) || [])[1] || "";
    const corps = h.replace(/<script\b[\s\S]*?<\/script>/g, "");
    const liens = [...corps.matchAll(/<a\b[^>]*>/g)].map(m => attrsDe(m[0])).filter(a => a.href);
    for (const [l, u] of autres)
      if (!liens.some(a => a.hreflang === l && new URL(a.href, url).href === u)) pb.push(`${f} : pas de lien <a hreflang="${l}"> vers ${u}`);
    if ((tete.match(/<meta http-equiv="content-language" content="([^"]*)">/) || [])[1] !== lang) pb.push(`${f} : content-language absent ou différent de lang="${lang}"`);
    const titre = ((tete.match(/<title>([\s\S]*?)<\/title>/) || [])[1] || "").replace(/&amp;/g, "&").replace(/&#x27;|&#39;/g, "'").replace(/&quot;/g, '"');
    if (titre.length > (lang === "ar" ? 70 : 60) || /…|\.\.\./.test(titre)) pb.push(`${f} : titre ${titre.length} car. ou coupé « … »`);
    const desc = ((tete.match(/<meta name="description" content="([^"]*)">/) || [])[1] || "").replace(/&amp;/g, "&").replace(/&#x27;|&#39;/g, "'").replace(/&quot;/g, '"');
    if (desc.length < 40 || desc.length > 155) pb.push(`${f} : description ${desc.length} car. (40-155)`);
    const b = blocs.get(url);
    if (b !== undefined) {
      const dans = new Set([...b.matchAll(/<xhtml:link\b[^>]*>/g)].map(m => attrsDe(m[0])).map(a => a.hreflang + " " + a.href));
      for (const [l, u] of Object.entries(alt)) if (!dans.has(l + " " + u)) pb.push(`sitemap.xml ${url} : xhtml:link ${l} ${u} manquant`);
    }
  }
  check(`LANGUES.LIENS : ${vues} pages à deux langues (lien <a hreflang> sans script, content-language, titre, description, xhtml:link)` + (pb.length ? " : " + pb.slice(0, 4).join(" | ") + (pb.length > 4 ? ` (+${pb.length - 4})` : "") : ""),
    vues >= 18 && !pb.length && /xmlns:xhtml="http:\/\/www\.w3\.org\/1999\/xhtml"/.test(plan));
}
// ---- SEO (plan d'Ahmed, 08/11/2026) : titre de 10 à 70 caractères et description de 40 à 170, titres uniques ----
{
  const titres = new Map(), mal = [];
  for (const p of [...TOUTES, "video/index.html"]) {
    const h = lire(p), t = (h.match(/<title>([^<]*)<\/title>/) || [])[1] || "", d = (h.match(/name="description" content="([^"]*)"/) || [])[1] || "";
    if (t.length < 10 || t.length > 70) mal.push(`${p} titre ${t.length}`);
    if (d.length < 40 || d.length > 170) mal.push(`${p} description ${d.length}`);
    if (titres.has(t)) mal.push(`${p} même titre que ${titres.get(t)}`); titres.set(t, p);
  }
  check(`SEO : titre de 10 à 70 caractères et description de 40 à 170 sur chaque page, titres uniques ${mal.join(" | ")}`, mal.length === 0);
}

const AVEC_PHOTO = TOUTES.filter(p => p !== "a-propos/index.html" && !p.startsWith("pass/"));
for (const p of TOUTES) {
  const s = lire(p);
  check(`${p} : titre, description, canonical`, /<title>.+<\/title>/.test(s) && s.includes('name="description"') && s.includes('rel="canonical"'));
  check(`${p} : image d'aperçu et icône`, s.includes("og-image-v6.jpg") && s.includes("logo.svg"));
  check(`${p} : même version ?v= pour tous les fichiers`, new Set(s.match(/\?v=\d+\w/g)).size === 1);
  const w2 = await page(p);
  const pied = w2.document.getElementById("pied")?.textContent || "";
  check(`${p} : en-tête avec logo`, !!w2.document.querySelector("#entete .logo-mark"));
  check(`${p} : pied de page ©, non officiel, date de vérification`, pied.includes("©") && pied.includes("pas un service officiel") && /\d{2}\/\d{2}\/\d{4}/.test(pied));
  check(`${p} : date « à jour au » remplie`, [...w2.document.querySelectorAll("[data-maj]")].every(x => /\d{2}\/\d{2}\/\d{4}/.test(x.textContent)));
  // 17/11/2026 : liens vers les pages communes « Confidentialité » et « Conditions d'utilisation » de clicvia.com, dans la langue de la page
  const lien = (dd, u, t) => [...dd.querySelectorAll("#pied nav a")].some(a => a.getAttribute("href") === u && a.textContent.trim() === t);
  const wa = await page(p, "ar");
  check(`${p} : pied : liens « Confidentialité » et « Conditions d'utilisation » (français et arabe, adresse dans la langue)`,
    lien(w2.document, "https://clicvia.com/confidentialite/", "Confidentialité") && lien(w2.document, "https://clicvia.com/conditions/", "Conditions d'utilisation")
    && wa.document.documentElement.lang === "ar" && lien(wa.document, "https://clicvia.com/ar/confidentialite/", "الخصوصية") && lien(wa.document, "https://clicvia.com/ar/conditions/", "شروط الاستعمال"));
}
// Page 404 commune (17/11/2026, règle commune § 58 point 14 ; modèle : outils communs/page-404 de projets-ahmed) : sinon GitHub montre sa page anglaise
check("page 404 commune à la racine publiée : 404.html (nom du site, couleur) + 404.js qui cherche la page (« Recherche de la page »)",
  existsSync(join(root, "404.html")) && existsSync(join(root, "404.js")) && lire("404.html").includes("<title>Page introuvable — Outils pratiques Tunisie</title>")
  && lire("404.html").includes('<script src="/404.js"></script>') && lire("404.js").includes("Recherche de la page"));
check("À propos : la page introuvable et les liens Confidentialité / Conditions sont expliqués (FR + AR)", lire("a-propos/index.html").includes("Page introuvable, confidentialité, conditions") && lire("ar/a-propos/index.html").includes("صفحة غير موجودة، الخصوصية، الشروط"));
check("FAQ Google sur les 2 calculateurs", ["salaire-net/index.html", "impot-revenu/index.html"].every(p => lire(p).includes("FAQPage")));
check("image d'aperçu présente", existsSync(join(root, "assets/og-image-v6.jpg")));
// manifeste : id UNIQUE = chemin du site (sinon Chrome croit le site « déjà installé » : tous les sites partagent ah6259.github.io)
let man = {}; try { man = JSON.parse(lire("manifest.webmanifest")); } catch (e) {}
check("manifeste présent, id unique = chemin du site, start_url/scope ./, icônes 192, 512 et maskable existantes",
  man.id === "/" && man.start_url === "./" && man.scope === "./" && man.display === "standalone" && !!man.name && !!man.short_name
  && ["192x192", "512x512"].every(t => man.icons?.some(i => i.sizes === t)) && man.icons?.some(i => i.purpose === "maskable")
  && man.icons.every(i => existsSync(join(root, i.src))) && existsSync(join(root, "assets/icons/apple-touch-icon.png")));
check("toutes les pages : lien vers le manifeste, icône iPhone et theme-color", TOUTES.every(p => { const s = lire(p), r = "../".repeat(p.split("/").length - 1);
  return s.includes(`<link rel="manifest" href="${r}manifest.webmanifest">`) && s.includes(`<link rel="apple-touch-icon" href="${r}assets/icons/apple-touch-icon.png">`) && s.includes('<meta name="theme-color"'); }));
check("image d'aperçu JPEG < 250 Ko (sinon WhatsApp n'affiche qu'une petite vignette)", existsSync(join(root, "assets/og-image-v6.jpg")) && statSync(join(root, "assets/og-image-v6.jpg")).size < 250000 && TOUTES.every(p => lire(p).includes('<meta property="og:image:type" content="image/jpeg">')));
const locs = [...lire("sitemap.xml").matchAll(/<loc>https:\/\/outils\.clicvia\.com\/([^<]*)<\/loc>/g)].map(m => m[1]);
check("plan du site : au moins 9 pages (accueil, 5 calculateurs, à propos, Pass Journée, page vidéo)", (lire("sitemap.xml").match(/<loc>/g) || []).length === locs.length && locs.length >= 9 && locs.includes("pass/") && locs.includes("video/"));
check("plan du site : chaque adresse mène à une page existante", locs.every(l => existsSync(join(root, l, "index.html"))));
check("toutes les pages : même version ?v= partout (cache des téléphones)", new Set(TOUTES.flatMap(p => lire(p).match(/\?v=\w+/g) || [])).size === 1);

// chaque lien de l'accueil (cartes) et du pied de page (sur chaque page) mène à une page existante
const cible = (p, href) => { const u = new URL(href, `https://outils.clicvia.com/${p.replace("index.html", "")}`);
  if (u.host !== "outils.clicvia.com") return null;
  const chemin = decodeURIComponent(u.pathname.replace(/^\//, ""));
  return join(root, chemin.endsWith("/") || chemin === "" ? join(chemin, "index.html") : chemin); };
w = await page("index.html"); d = w.document;
const cartes = [...d.querySelectorAll("main .outils a[href]")];
check("accueil : 5 calculateurs en vrais liens (salaire, impôt, crédit, auto-entrepreneur, retenue)",
  ["salaire-net/", "impot-revenu/", "credit/", "auto-entrepreneur/", "retenue-source/"].every(h => cartes.some(a => a.getAttribute("href") === h)));
// Documents Tunisie est en ligne depuis le 05/10/2026 : plus aucune carte « bientôt »
check("accueil : plus aucune carte « bientôt »", d.querySelectorAll(".outil.bientot").length === 0);
check("accueil : carte Documents = lien vers notre site Documents Tunisie", texte(d.getElementById("carte-documents")).includes("Sur notre site Documents Tunisie")
  && d.getElementById("carte-documents").tagName === "A");
// 21/11/2026 (« plus de vues ») : l'accueil d'Outils est enregistré par Google ; carte vers l'Immobilier (vrai lien, nouvel onglet)
check("accueil : carte Immobilier = lien vers notre site Immobilier Tunisie", (c => c && c.tagName === "A" && c.href === "https://immobilier.clicvia.com/"
  && c.target === "_blank" && c.rel.includes("noopener") && texte(c).includes("Sur notre site Immobilier Tunisie"))(d.getElementById("carte-immobilier")));
for (const p of TOUTES) {
  const w2 = p === "index.html" ? w : await page(p);
  const liens = [...w2.document.querySelectorAll(p === "index.html" ? "main a[href], #pied a[href], #entete a[href]" : "#pied a[href], #entete a[href], .fil a[href]")]
    .map(a => a.getAttribute("href")).filter(h => !/^(https?:|mailto:|#)/.test(h));
  const casses = liens.filter(h => { const f = cible(p, h); return !f || !existsSync(f.split("#")[0]); });
  check(`${p} : ${liens.length} liens internes (accueil, pied, en-tête) vers des pages existantes${casses.length ? " — cassés : " + casses.join(", ") : ""}`, liens.length >= 7 && casses.length === 0);
}
check("pied de page : liens vers les 5 calculateurs et À propos", ["salaire-net/", "impot-revenu/", "credit/", "auto-entrepreneur/", "retenue-source/", "a-propos/"]
  .every(h => [...w.document.querySelectorAll("#pied nav a")].some(a => a.getAttribute("href") === h)));
// URL_DOCUMENTS (assets/page.js) : remplie depuis la mise en ligne de Documents Tunisie (05/10/2026)
check("URL_DOCUMENTS : constante unique dans page.js, adresse du site Documents Tunisie", (pageJsSrc => (pageJsSrc.match(/^const URL_DOCUMENTS = /gm) || []).length === 1
  && /^const URL_DOCUMENTS = "https:\/\/documents\.clicvia\.com\/";/m.test(pageJsSrc))(lire("assets/page.js")));
const wDoc = w;
const carteDoc = wDoc.document.getElementById("carte-documents");
check("URL_DOCUMENTS remplie : la carte devient un lien (nouvel onglet), sans badge « bientôt »", carteDoc.tagName === "A"
  && carteDoc.href === "https://documents.clicvia.com/fr/" /* § 73 : page française -> Documents en français */ && carteDoc.target === "_blank" && carteDoc.rel.includes("noopener")
  && !carteDoc.querySelector(".badge") && !carteDoc.classList.contains("bientot"));
check("robots.txt indique le plan du site", lire("robots.txt").includes("sitemap.xml"));
check("LICENSE tous droits réservés", lire("LICENSE").includes("Tous droits réservés"));


// une seule année partout : celle de ANNEE (assets/page.js), mise à jour par le robot en janvier
const ANNEE = lire("assets/page.js").match(/const ANNEE = (\d{4})/)[1];
const anneesIsolees = f => [...lire(f).matchAll(/(?<![\d\/\-])(202\d)(?![\d\/\-])/g)].map(m => m[1])
  .filter(a => a !== "2024" && a !== "2025");   // 2024-2025 = numéro et année de la loi de finances
check(`toutes les pages affichent l'année ${ANNEE}`,
  ["index.html", "salaire-net/index.html", "impot-revenu/index.html", "a-propos/index.html"].every(f => anneesIsolees(f).every(a => a === ANNEE)));


// une VRAIE PHOTO libre de droits dans le bandeau de chaque calculateur (règle commune) :
// fichier présent, crédit + licence affichés sous la photo, crédit dans « À propos », preuve de licence sauvegardée
const LICENCE = /CC BY-SA \d\.\d|CC BY \d\.\d|CC0|domaine public/;
const aPropos = lireSource("a-propos/index.html");   // page bilingue écrite à la main (les pages FR et ar/ en sont tirées)
// 25/10/2026 (RÈGLE d'Ahmed, règle commune § 44 : « la page Comment fonctionne le site doit être mise à jour chaque fois qu'on modifie le site ») :
// chaque fonction visible du site (repère dans le code ou les pages) doit être expliquée dans a-propos/ ; nouvelle fonction = une ligne ici + son explication FR + AR
{ const ap = aPropos.replace(/<[^>]+>/g, " ").replace(/&nbsp;/g, " ").replace(/[\u00a0\u2068\u2069]/g, " ").replace(/\s+/g, " ");
  const acc = lireSource("index.html"), js = ["page.js", "pass.js", "impot.js", "credit.js"].map(f => lire("assets/" + f)).join("\n");
  const FONCTIONS = [
    ["compteur d'appareils du Pass (COMPTEUR.TOUS)", /PassCommun\.compteur/.test(lire("assets/pass.js")), /Un Pass, 2 appareils : un code du Pass Journée s'ouvre sur 2 appareils au plus/],
    ["salaire brut ⇄ net", existsSync(join(root, "salaire-net/index.html")), /Salaire brut ⇄ net : passer du salaire brut au salaire net/],
    ["impôt sur le revenu + TUNIMPOT", existsSync(join(root, "impot-revenu/index.html")) && /tunimpot/.test(lire("impot-revenu/index.html")), /Impôt sur le revenu : l'impôt annuel calculé tranche par tranche, avec un lien vers TUNIMPOT/],
    ["crédit et tableau d'amortissement", existsSync(join(root, "credit/index.html")), /Crédit immobilier et auto : la mensualité[^.]*tableau d'amortissement/],
    ["auto-entrepreneur", existsSync(join(root, "auto-entrepreneur/index.html")), /Auto-entrepreneur : savoir si vous êtes éligible/],
    ["retenue à la source", existsSync(join(root, "retenue-source/index.html")), /Retenue à la source : le montant retenu/],
    ["exemple gratuit à l'ouverture", true, /Un exemple à l'ouverture : chaque calculateur s'ouvre avec un exemple/],
    ["Trouver un comptable", /comptables/.test(js) && /Trouver un comptable/.test(acc), /Trouver un comptable : bouton doré du menu et encart sous le résultat/],
    ["Documents prêts à remplir", /Documents prêts à remplir/.test(acc), /Documents prêts à remplir : lien vers notre site Documents Tunisie/],
    ["date « Règles à jour au »", /data-maj/.test(lire("salaire-net/index.html")), /Règles à jour au… : la date de la dernière vérification/],
    ["langue FR / AR", /\.langue/.test(js), /Français \/ arabe : le bouton de langue/],
    ["une adresse par langue (ar/)", existsSync(join(root, "ar/index.html")) && /autreLangue/.test(js), /Une adresse par langue : chaque page existe en français [\s\S]{0,60}et en arabe \(outils\.clicvia\.com\/ar\//],
    ["bouton Partager", /\.partager/.test(js), /Partager : le bouton rond/],
    ["Votre avis", /id="avis"/.test(acc), /Votre avis : un formulaire/],
    ["installation et hors connexion", existsSync(join(root, "sw.js")), /Installer sur le téléphone/],
    ["vidéo de présentation", existsSync(join(root, "video/index.html")), /Vidéo de présentation : courte vidéo/],
    ["1 calcul gratuit par jour et Pass Journée (prix, code)", existsSync(join(root, "pass/index.html")), /1 calcul personnel par jour[\s\S]*Pass Journée \(payant, 7 DT\)[\s\S]*code/],
    ["rappel de fin du Pass", /afficherRappel/.test(js), /Peu avant la fin du Pass, un bandeau vous prévient/],
    ["code de commande créé au formulaire (motif du paiement, essayé tout seul)", /pass-commande/.test(js) && /nouveauCode\(/.test(lire("assets/pass-commun.js")), /code de commande[\s\S]{0,80}motif du paiement = votre code de commande[\s\S]{0,200}essaie toute seule[\s\S]{0,120}Code oublié dans le motif/],
    // 25/11/2026 (décision d'Ahmed, pas de gratuité) : « Calculs qui vont ensemble » + ligne du Pass sous chaque résultat ; clics comptés
    ["calculs qui vont ensemble + ligne « Pass Journée 7 DT » sous le résultat", /id="calculs-lies"/.test(lire("salaire-net/index.html")), /Calculs qui vont ensemble : sous chaque résultat[\s\S]{0,200}Tous les calculs pendant 24 h : Pass Journée 7 DT[\s\S]{0,40}cachée si votre Pass est actif/],
    ["clics vers le Pass et entre les calculs comptés (GoatCounter, sans savoir qui)", /\/outils-pratiques-tunisie\/clic\//.test(js), /sans savoir qui vous êtes, les clics sur les liens vers le Pass Journée et entre les calculs/],
    ["vie privée", true, /Les calculs se font dans votre téléphone/],
    ["mises à jour automatiques (calculs de référence, TMM)", existsSync(join(root, "tools/verifier_regles.py")), /Chaque mois, un robot refait nos calculs de référence[^.]*TMM/],
    ["site indépendant", true, /Ce site est indépendant/],
    ["e-mail de confirmation automatique (A.17, 25/11/2026)", /emailAuto: true,/.test(lire("assets/pass-reglages.js")), /E-mail de confirmation : dans la minute qui suit, vous recevez aussi tout cela par e-mail/],
    ["e-mail de confirmation : service d'envoi (Vos données)", /emailAuto: true,/.test(lire("assets/pass-reglages.js")), /l'e-mail de confirmation part par notre service d'envoi \(Resend\) ; rien n'est gardé/]];
  const manque = FONCTIONS.filter(([, sur, re]) => sur && !re.test(ap)).map(([n]) => n);
  check(`page « Comment fonctionne le site ? » à jour : titre et chaque fonction du site expliquée (${FONCTIONS.length} fonctions)` + (manque.length ? " — manque : " + manque.join(", ") : ""),
    manque.length === 0 && /<h1>[^]*?Comment fonctionne le site \?[^]*?كيف يعمل الموقع؟[^]*?<\/h1>/.test(aPropos)
    && /a-propos\/">\$\{T\("Comment fonctionne le site \?"/.test(lire("assets/page.js")) && /id="lien-fonctionnement"/.test(acc)); }
// preuves hors du dépôt (dossier parent) : vérifiées sur le PC d'Ahmed, absentes sur GitHub
const dossierPreuves = join(root, "..", "preuves conditions d'utilisation");
const lisezMoi = existsSync(dossierPreuves) ? readdirSync(dossierPreuves).map(d => join(dossierPreuves, d, "photos", "LISEZ-MOI.md"))
  .filter(existsSync).map(f => readFileSync(f, "utf8")).join("\n") : null;
for (const p of AVEC_PHOTO) {
  const d2 = new JSDOM(lire(p)).window.document;
  const fig = d2.querySelector("figure.illus");
  const img = fig?.querySelector("img");
  const src = img?.getAttribute("src") || "";
  const cap = fig?.querySelector("figcaption")?.textContent || "";
  const fichierPhoto = join(root, dirname(p), src);
  check(`${p} : photo du bandeau présente (${src})`, !!img && /\.(jpe?g|webp)$/.test(src) && existsSync(fichierPhoto));
  check(`${p} : photo légère (≤ 150 Ko)`, !!img && existsSync(fichierPhoto) && statSync(fichierPhoto).size <= 150_000);
  check(`${p} : crédit et licence affichés sous la photo`, /Photo/.test(cap) && LICENCE.test(cap) && cap.includes("Wikimedia Commons")
        && !!fig.querySelector('a[rel~="license"]'));
  const fichier = src.split("/").pop();
  check(`${p} : crédit de ${fichier} dans « À propos »`, !!fichier && new RegExp(`data-photo="${fichier}"[^]*?(${LICENCE.source})`).test(aPropos));
  const source = fig?.dataset.source || "";
  if (lisezMoi === null) console.log(`SAUTÉ preuve de licence de ${fichier} (dossier des preuves absent, normal sur GitHub)`);
  else check(`${p} : preuve de licence sauvegardée pour ${fichier}`, !!source && lisezMoi.includes(source));
}
check("plus aucun dessin SVG dans les bandeaux", !AVEC_PHOTO.some(p => /illus-[\w-]+\.svg/.test(lire(p))));
check("dessins provisoires supprimés (illus-credit, illus-auto, illus-retenue)", ["credit", "auto", "retenue"].every(n => !existsSync(join(root, `assets/illus-${n}.svg`))));

// ---- 4. Sécurité, robots d'IA et anti-copie (consigne d'Ahmed du 05/10/2026) ------------------------
const robots = lire("robots.txt");
const blocs = robots.split(/\n\s*\n/).filter(b => /User-agent/i.test(b));
const regle = ua => { const b = blocs.find(b => new RegExp(`^User-agent: ${ua}\\s*$`, "mi").test(b));
  return b ? (/^Disallow: \/\s*$/m.test(b) ? "interdit" : "permis") : "absent"; };
for (const ua of ["GPTBot", "ClaudeBot", "Claude-Web", "anthropic-ai", "CCBot", "Google-Extended",
  "Applebot-Extended", "Bytespider", "Amazonbot", "Meta-ExternalAgent", "FacebookBot", "Diffbot", "Omgilibot",
  "cohere-ai", "ImagesiftBot", "HTTrack", "WebCopier", "WebZIP", "Offline Explorer", "wget", "SiteSnagger"])
  check(`robots.txt interdit ${ua}`, regle(ua) === "interdit");
check("robots.txt laisse passer Googlebot, Bingbot et les autres", regle("Googlebot") === "permis" && regle("Bingbot") === "permis" && regle("\\*") === "permis");
const pageJs = lire("assets/page.js"), css = lire("assets/style.css");
for (const p of TOUTES) {
  const s = lire(p);
  check(`${p} : meta noai, noimageai`, /<meta name="robots" content="noai, noimageai">/.test(s));
  check(`${p} : CSP stricte (scripts du site + GoatCounter seulement)`, /http-equiv="Content-Security-Policy" content="[^"]*script-src 'self' https:\/\/gc\.zgo\.at;/.test(s)
        && !/script-src[^;]*unsafe/.test(s));
  check(`${p} : statistiques GoatCounter (sans cookies) chargées, CSP compatible`,
        s.includes('<script data-goatcounter="https://prix-eaux-tunisie.goatcounter.com/count" async src="https://gc.zgo.at/count.js"></script>')
        && /connect-src[^;]*https:\/\/prix-eaux-tunisie\.goatcounter\.com/.test(s) && /img-src[^;]*https:\/\/prix-eaux-tunisie\.goatcounter\.com/.test(s));
  check(`${p} : aucun script dans la page (sinon bloqué par la CSP)`, (s.match(/<script(?![^>]*\bsrc=)(?![^>]*ld\+json)[^>]*>/g) || []).length === 0);
  check(`${p} : referrer strict-origin-when-cross-origin`, s.includes('<meta name="referrer" content="strict-origin-when-cross-origin">'));
  check(`${p} : script anti-copie chargé (page.js)`, /<script src="(\.\.\/)*assets\/page\.js\?v=/.test(s));
  check(`${p} : liens externes en rel="noopener"`, [...s.matchAll(/<a [^>]*href="https?:\/\/[^"]+"[^>]*>/g)].every(m => /rel="[^"]*noopener/.test(m[0])));
}
check("anti-copie : clic droit et glisser bloqués sur les images", pageJs.includes('"contextmenu"') && pageJs.includes('"dragstart"') && /img\{[^}]*-webkit-touch-callout:none/.test(css));
check("anti-copie : source ajoutée au texte copié", pageJs.includes('"copy"') && pageJs.includes("© tous droits réservés"));
check("anti-copie : anti-iframe d'un autre site", pageJs.includes("window.top === window.self"));
for (const p of AVEC_PHOTO.filter(p => p !== "index.html"))
  check(`${p} : le montant calculé (#grand) est dans une zone copiable (.resultat)`, !!new JSDOM(lire(p)).window.document.querySelector(".resultat #grand"));
check("montants calculés, champs et liens restent copiables", /\.resultat,\.resultat \*,input,select,textarea,a\{user-select:text/.test(css)
      && pageJs.includes('".resultat, input, select, textarea, a"'));
// le calculateur reste utilisable avec la protection
w = await page("salaire-net/index.html"); d = w.document;
d.getElementById("montant").value = "800"; d.getElementById("montant").dispatchEvent(new w.Event("input"));
check("formulaire utilisable avec la protection : 800 -> 684,262", texte(d.getElementById("grand")).includes("684,262"));
// aucun secret dans les fichiers suivis par git
const suivis = execSync("git ls-files", { cwd: root, encoding: "utf8" }).split("\n").filter(f => /\.(html|js|mjs|py|yml|md|txt|json|css)$/.test(f));
const fuite = suivis.filter(f => /(api[_-]?key|secret|token|password)\s*[:=]\s*["'][A-Za-z0-9_\-]{12,}|ghp_[A-Za-z0-9]{20,}|AIza[0-9A-Za-z_\-]{30,}|\b\d{8,10}:[A-Za-z0-9_\-]{30,}|[A-Za-z0-9._%+-]+@(gmail|yahoo|hotmail|outlook)\.[a-z]+/i.test(lire(f)));
check(`aucun secret ni e-mail privé dans le dépôt${fuite.length ? " : " + fuite.join(", ") : ""}`, fuite.length === 0);

// pas de traduction automatique du navigateur (pages bilingues : Chrome se trompait de langue et traduisait en anglais)
for (const p of ["index.html","salaire-net/index.html","impot-revenu/index.html","a-propos/index.html","credit/index.html","auto-entrepreneur/index.html","retenue-source/index.html"])
  check(`${p} : traduction automatique désactivée (notranslate)`, lire(p).includes('content="notranslate"') && /<html[^>]*translate="no"/.test(lire(p)));

// ---- Lien discret vers l'annuaire gratuit des comptables, sous chaque résultat (05/10/2026) ----------
// caché dans la page (hidden : rien avant le calcul, rien sans JavaScript), affiché par le calcul, clic compté dans GoatCounter
const COMPTABLES = "https://comptables.clicvia.com/";
for (const [calc, champ, mot] of [["salaire-net", "montant", "fiches de paie"], ["impot-revenu", "revenu", "conseiller fiscal"],
    ["credit", "prix", "expert-comptable"], ["auto-entrepreneur", null, "s'inscrire et déclarer"], ["retenue-source", "montant", "expert-comptable"]]) {
  const p = `${calc}/index.html`;
  const brut = new JSDOM(lire(p)).window.document.getElementById("lien-pro");
  check(`${p} : cadre vers l'annuaire des comptables présent dans la zone résultat, caché avant le calcul`,
        !!brut && !!brut.closest(".resultat") && brut.hidden === true);
  for (const lang of ["fr", "ar"]) {
    w = await page(p, lang); d = w.document;
    const b = d.getElementById("lien-pro"), a = b?.querySelector("a");
    check(`${p} (${lang}) : cadre affiché après le calcul, lien vers l'annuaire (nouvel onglet, noopener)`, !!a && !b.hidden
          && a.href === (lang === "ar" ? COMPTABLES + "ar/" : COMPTABLES) /* § 73 */ && a.target === "_blank" && a.rel.includes("noopener") && a.dataset.compteur === `lien-comptables/${calc}`);
    const src = new JSDOM(lireSource(p)).window.document.getElementById("lien-pro");   // la page bilingue (source) a les deux textes
    const fr = src?.querySelector('[data-l="fr"]')?.textContent || "", ar = src?.querySelector('[data-l="ar"]')?.textContent || "";
    check(`${p} (${lang}) : texte français et arabe, sobre (jamais « meilleur »)`, fr.includes(mot) && fr.includes("près de chez vous")
          && /[؀-ۿ]/.test(ar) && ar.includes("قريب منك") && !/meilleur|أفضل/i.test(fr + ar));
  }
  if (champ) {
    d.getElementById(champ).value = "0"; d.getElementById(champ).dispatchEvent(new w.Event("input"));
    check(`${p} : sans résultat (montant 0), le cadre est caché`, d.getElementById("lien-pro").hidden === true);
    d.getElementById(champ).value = champ === "revenu" ? "20000" : "50000"; d.getElementById(champ).dispatchEvent(new w.Event("input"));
    check(`${p} : nouveau résultat, le cadre revient`, d.getElementById("lien-pro").hidden === false);
  }
  const comptes = [];
  w.goatcounter = { count: o => comptes.push(o) };
  w.addEventListener("click", e => e.preventDefault());   // pas de vraie navigation dans le test
  d.querySelector("#lien-pro a span").dispatchEvent(new w.MouseEvent("click", { bubbles: true, cancelable: true }));
  check(`${p} : clic compté dans GoatCounter (événement lien-comptables/${calc})`, comptes.length === 1
        && comptes[0].path === `lien-comptables/${calc}` && comptes[0].event === true);
  delete w.goatcounter;
  let plante = false;
  try { d.querySelector("#lien-pro a").dispatchEvent(new w.MouseEvent("click", { bubbles: true, cancelable: true })); } catch (e) { plante = true; }
  check(`${p} : sans GoatCounter (bloqué), le clic ne plante pas`, !plante);
}
check("lien vers l'annuaire : aucun nouveau domaine dans la CSP", !TOUTES.some(p => /Content-Security-Policy[^>]*comptables-tunisie/.test(lire(p))));

// ---- Affichage : éléments cachés et faux boutons (06/10/2026) ----
check("style : [hidden]{display:none!important} (l'encart des comptables et tout élément caché par le JS restent cachés malgré un display:flex/grid)",
      /\[hidden\]\{display:none!important\}/.test(lire("assets/style.css").replace(/\s+/g, "")));
// clicvia-ds (§ 91, lot 3 du 17/12/2026) : design system commun chargé AVANT style.css (même ?v=), <html class="ds">, police hébergée dans
// le site (aucun Google Fonts : pages + CSP font-src 'self'), police de la langue préchargée, couleur d'identité --p, langue et pied communs
{ const ds = [], pagesDs = [];
  const tour = d => { for (const n of readdirSync(join(root, d))) { const r = d ? d + "/" + n : n;
    if (/^(node_modules|tools|assets|donnees|captures|\.git)$/.test(n)) continue;
    if (statSync(join(root, r)).isDirectory()) tour(r); else if (n === "index.html") pagesDs.push(r); } };
  tour("");
  for (const p of pagesDs) { const h = readFileSync(join(root, p), "utf8");
    if (/fonts\.(googleapis|gstatic)\.com/.test(h)) ds.push(p + " : Google Fonts");
    if (!/<link rel="stylesheet" href="[^"]*assets\/style\.css/.test(h)) continue;
    const m = h.match(/<link rel="stylesheet" href="[^"]*assets\/clicvia-ds\/clicvia-ds\.css(\?v=\w+)?">\n<link rel="stylesheet" href="[^"]*assets\/style\.css(\?v=\w+)?">/);
    if (!m || m[1] !== m[2]) ds.push(p + " : module pas juste avant style.css (même ?v=)");
    if (/Content-Security-Policy/.test(h) && !/font-src 'self'/.test(h)) ds.push(p + " : CSP sans font-src 'self'");
    if (p.startsWith("video/")) continue;
    if (!/<html [^>]*class="ds"/.test(h)) ds.push(p + " : <html class=\"ds\"> absent");
    if (!new RegExp(`clicvia-ds/fonts/${/<html [^>]*lang="ar"/.test(h) ? "noto-kufi-arabic" : "figtree-latin"}\\.woff2" as="font"`).test(h)) ds.push(p + " : police de la langue non préchargée"); }
  check(`clicvia-ds (§ 91) : ${pagesDs.length} pages branchées (module avant style.css, class="ds", police hébergée, CSP font-src 'self') ${ds.slice(0, 4).join(" | ")}`, pagesDs.length > 0 && !ds.length);
  const cssDs = readFileSync(join(root, "assets/style.css"), "utf8").replace(/\/\*[\s\S]*?\*\//g, ""), jsDs = readFileSync(join(root, "assets/page.js"), "utf8");
  check("clicvia-ds (§ 91) : fichiers du module présents, couleur --p du site, polices du module (plus de pile Figtree / Noto Kufi dans style.css)",
    ["clicvia-ds.css", "fonts/figtree-latin.woff2", "fonts/noto-kufi-arabic.woff2"].every(f => existsSync(join(root, "assets/clicvia-ds", f)))
    && /--p:/.test(cssDs) && !/Figtree,|"Noto Kufi Arabic",/.test(cssDs));
  check("clicvia-ds (§ 91) : pied signé Clicvia (.ds-signature)" + (true ? " et sélecteur de langue commun (.ds-langues « Fr | ع »)" : ""),
    /class="ds-signature"/.test(jsDs) && (!true || /class="ds-langues"/.test(jsDs))); }
// Tuiles « icône + petit texte » qui ont l'air de boutons mais ne mènent nulle part (supprimées le 06/10/2026, demande d'Ahmed)
// (une étiquette en gras dans un encadré qui donne une vraie information, ex. « Coût : 50 DT », n'est pas une tuile)
const tuilesSansLien = doc => [...doc.body.querySelectorAll("*")].filter(el => {
  if (/^(a|button|label|summary|svg|h[1-6]|b|strong|em|small|i|option|select|input|textarea|form|header|footer|nav|main|figure|img|section|article)$/i.test(el.tagName)) return false;
  if (el.closest("a,button,label,summary,header,footer,nav,form,svg,[hidden],template")) return false;
  const f = el.firstElementChild;
  if (!f || f.tagName.toLowerCase() !== "svg" || el.querySelector("a,button,input,select,textarea")) return false;
  const t = el.textContent.replace(/\s+/g, " ").trim();
  return t.length > 0 && t.length < 90;
}).map(el => el.textContent.replace(/\s+/g, " ").trim().slice(0, 40));
for (const p of TOUTES) {
  const morts = tuilesSansLien(new JSDOM(lire(p)).window.document);
  check(`${p} : aucune carte avec une icône sans lien (pas de faux bouton)${morts.length ? " → " + morts.join(" | ") : ""}`, !morts.length);
}
check("accueil : « 1 calcul gratuit par jour » dans l'intro courte (FR + AR, TITRES.COURTS § 93 du 16/12/2026), titre en 2 lignes, sans badge", /<p class="intro">[^<]*(<span[^>]*>)?Calculés selon les règles officielles de 2026\. 1 calcul gratuit par jour\./.test(lire("index.html")) && /حساب مجاني كل يوم\./.test(lire("ar/index.html")) && /<h1>[^]*?<br>[^]*?<\/h1>/.test(lire("index.html") + lire("ar/index.html")) && !/badge-c|class="paie-confiance"/.test(lire("index.html") + lire("ar/index.html")));
await passJournee();
await boutonComptables();
await boutonPartager();
await calculsLies();

// ---- Pass Journée (partie payante, 06/10/2026, accord écrit d'Ahmed) -----------------------------------------
// exemple gratuit, 1 calcul personnel gratuit par jour (tous calculateurs), 2e bloqué, lendemain, code valide / expiré / faux,
// page pass/ (prix, paiement, formulaire), conditions, bouton doré seulement sur les calculateurs et les pages du Pass.
async function passJournee() {
  const { webcrypto, pbkdf2Sync } = await import("crypto");
  const pause = ms => new Promise(r => setTimeout(r, ms));
  const t = el => el ? el.textContent.replace(/[⁦-⁩  ]/g, " ").replace(/\s+/g, " ").trim() : "";
  const CALCS = { "salaire-net": "montant", "impot-revenu": "revenu", "credit": "prix", "auto-entrepreneur": "ca", "retenue-source": "montant" };
  const JOUR = (d => d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0"));
  const AUJ = JOUR(new Date()), HIER = JOUR(new Date(Date.now() - 86400000 * 1.5));
  const futur = new Date(Date.now() + 20 * 3600000).toISOString(), passe = new Date(Date.now() - 3600000).toISOString();
  // fenêtre comme un navigateur ; avant = réglages du stockage avant le chargement (calcul gratuit déjà utilisé, code gardé…)
  async function ouvrir(chemin, { lang = "fr", avant = null, modifier = js => js } = {}) {
    const ar = versionAr(chemin, lang); const q = ar === chemin ? `?lang=${lang}` : ""; chemin = ar;
    const dossier = dirname(join(root, chemin));
    const html = lire(chemin).replace(/<script([^>]*) src="(?!https?:)([^"?]+)(\?[^"]*)?"([^>]*)><\/script>/g,
      (_, a, src) => `<script>${modifier(readFileSync(join(dossier, src), "utf8"), src)}</script>`);
    const fautes = [], vc = new VirtualConsole();
    vc.on("jsdomError", e => { if (!/Not implemented/.test(e.message)) fautes.push(e.message); });
    const dom = new JSDOM(html, { url: `https://outils.clicvia.com/${chemin.replace("index.html", "")}${q}`,
      runScripts: "dangerously", pretendToBeVisual: true, virtualConsole: vc, beforeParse(w) { if (avant) avant(w); } });
    await new Promise(ok => dom.window.addEventListener("load", ok));
    dom.window.fautes = fautes;
    return dom.window;
  }
  const saisir = (w, id, v) => { const e = w.document.getElementById(id); e.value = v; e.dispatchEvent(new w.Event("input")); e.dispatchEvent(new w.Event("change")); };
  const bloque = w => w.document.body.hasAttribute("data-verrou") && !!w.document.getElementById("pass-bloque") && !w.document.getElementById("pass-bloque").hidden;
  const gratuitUtilise = (calc, debut = Date.now() - 3600000, jour = AUJ) => w => w.localStorage.setItem("opt-calcul-gratuit-v1", JSON.stringify({ jour, calc, debut }));

  // -- dépôt public : aucune donnée personnelle
  let pj = {}; try { pj = JSON.parse(lire("donnees/pass.json")); } catch (e) {}
  check("donnees/pass.json : seulement sel, tours, date et liste {empreinte, heure de fin} (aucun nom, aucun téléphone)",
    Object.keys(pj).every(k => ["_lisez_moi", "maj", "sel", "tours", "codes"].includes(k)) && typeof pj.sel === "string" && pj.sel.length >= 16 &&
    pj.tours >= 100000 && Array.isArray(pj.codes) && pj.codes.every(c => Object.keys(c).join() === "h,fin" && /^[0-9a-f]{64}$/.test(c.h) && /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}Z$/.test(c.fin)) &&
    !/\b[2-9]\d{7}\b|nom|telephone|téléphone/i.test(JSON.stringify(pj.codes)));
  check("dépôt public : aucun fichier de clients (clients.json) ni dossier « pass (prive) »",
    !["clients.json", "donnees/clients.json", "pass (prive)"].some(f => existsSync(join(root, f))));

  // -- 1. l'exemple à l'ouverture : toujours visible et gratuit, même si le calcul gratuit du jour est déjà utilisé
  for (const [calc, champ] of Object.entries(CALCS)) {
    let w = await ouvrir(`${calc}/index.html`, { avant: gratuitUtilise("autre") }), d = w.document;
    check(`${calc} : aucune erreur JavaScript`, w.fautes.length === 0);
    check(`${calc} : EXEMPLE affiché à l'ouverture, gratuit même après le calcul gratuit du jour (note « Exemple », bouton Pass près du résultat)`,
      !bloque(w) && /\d/.test(t(d.getElementById("grand"))) && t(d.getElementById("pass-note")).includes("Exemple") &&
      d.querySelector("#pass-note a.btn-pass-petit")?.getAttribute("href") === "../pass/" && !!d.querySelector(".resultat #pass-note"));
    // 2e calcul personnel du même jour (le gratuit a servi sur un autre calculateur) : bloqué
    const comptes = []; w.goatcounter = { count: o => comptes.push(o) };
    saisir(w, champ, "12345");
    const b = d.getElementById("pass-bloque");
    check(`${calc} : 2e calcul personnel du jour -> résultat masqué, « Vous avez utilisé votre calcul gratuit du jour »`, bloque(w) &&
      t(b).includes("Vous avez utilisé votre calcul gratuit du jour") && !!b.closest(".resultat"));
    check(`${calc} : écran bloqué -> Pass Journée 7 DT (24 heures) vers pass/, « Revenez demain », « J'ai déjà un code »`,
      !!b && b.querySelector("a.btn-pass-grand")?.getAttribute("href") === "../pass/" && /7 DT/.test(t(b)) && t(b).includes("24 heures") &&
      t(b).includes("revenez demain : un nouveau calcul gratuit vous attend") && b.querySelector('a[href="../pass/#code-acces"]') && t(b).includes("J'ai déjà un code"));
    check(`${calc} : écran bloqué compté anonymement (GoatCounter « pass-bloque/${calc} », une fois)`, comptes.length === 1 && comptes[0].path === `pass-bloque/${calc}` && comptes[0].event === true);
    saisir(w, champ, "23456");
    check(`${calc} : toujours bloqué, compté une seule fois par page`, bloque(w) && comptes.length === 1);
    d.getElementById("revoir-exemple")?.dispatchEvent(new w.MouseEvent("click", { bubbles: true }));
    check(`${calc} : « Revoir l'exemple » -> chiffres d'origine, résultat de l'exemple de nouveau visible`, !bloque(w) && t(d.getElementById("pass-note")).includes("Exemple"));
  }
  const css = lire("assets/style.css").replace(/\s+/g, "");
  check("style : résultat masqué quand c'est bloqué (body[data-verrou] .resultat > :not(.pass-bloque), [data-resultat])",
    css.includes("body[data-verrou].resultat>:not(.pass-bloque){display:none!important}") && css.includes("body[data-verrou][data-resultat]{display:none!important}"));
  check("détail de l'impôt (salaire), tableau d'amortissement (crédit), verdict (auto-entrepreneur) masqués eux aussi (data-resultat)",
    /<section class="carte" data-resultat>\s*<details>\s*<summary><span data-l="fr">Détail du calcul/.test(lire("salaire-net/index.html")) &&
    /<section class="carte" data-resultat>\s*<details>\s*<summary><span data-l="fr">Tableau d'amortissement/.test(lire("credit/index.html")) &&
    lire("auto-entrepreneur/index.html").includes('id="verdict" data-resultat'));

  // -- 2. 1er calcul personnel du jour : autorisé (résultat + encart des comptables), corrections pendant 10 minutes
  let w = await ouvrir("salaire-net/index.html"), d = w.document;
  saisir(w, "montant", "2500");
  check("1er calcul personnel du jour : autorisé, résultat affiché (2 500 -> 1 849,310) avec l'encart vers les comptables",
    !bloque(w) && t(d.getElementById("grand")).includes("1 849,310") && !d.getElementById("lien-pro").hidden);
  const g = JSON.parse(w.localStorage.getItem("opt-calcul-gratuit-v1") || "{}");
  check("calcul gratuit noté sur l'appareil : jour, calculateur, heure", g.jour === AUJ && g.calc === "salaire-net" && g.debut > 0);
  check("calcul gratuit : note « vous pouvez corriger vos chiffres pendant 10 minutes »", t(d.getElementById("pass-note")).includes("corriger vos chiffres pendant 10 minutes"));
  saisir(w, "montant", "800");
  check("calcul gratuit : correction des chiffres dans les 10 minutes -> toujours autorisé (800 -> 684,262)", !bloque(w) && t(d.getElementById("grand")).includes("684,262"));
  w = await ouvrir("salaire-net/index.html", { avant: gratuitUtilise("salaire-net", Date.now() - 11 * 60000) }); d = w.document;
  saisir(w, "montant", "3000");
  check("même calculateur après 10 minutes : nouveau calcul -> bloqué", bloque(w));
  w = await ouvrir("credit/index.html", { avant: gratuitUtilise("salaire-net", Date.now() - 60000) }); d = w.document;
  saisir(w, "prix", "50000");
  check("autre calculateur le même jour (tous calculateurs confondus) -> bloqué", bloque(w));
  // -- 3. le lendemain : de nouveau autorisé
  w = await ouvrir("impot-revenu/index.html", { avant: gratuitUtilise("salaire-net", Date.now() - 86400000 * 1.5, HIER) }); d = w.document;
  saisir(w, "revenu", "25000");
  check("le lendemain : nouveau calcul gratuit autorisé (25 000 -> 4 750,000)", !bloque(w) && t(d.getElementById("grand")).includes("4 750,000") &&
    JSON.parse(w.localStorage.getItem("opt-calcul-gratuit-v1")).jour === AUJ);
  // stockage impossible (navigation privée stricte…) : on laisse calculer
  w = await ouvrir("impot-revenu/index.html"); d = w.document;
  Object.defineProperty(w, "localStorage", { get() { throw new Error("bloqué"); }, configurable: true });
  saisir(w, "revenu", "30000");
  check("stockage du navigateur impossible : le calcul marche quand même", !bloque(w) && t(d.getElementById("grand")).includes("6 250,000"));

  // -- 4. avec un code valide : tout est permis ; code expiré : bloqué
  const avecPass = fin => w => { gratuitUtilise("autre")(w); w.localStorage.setItem("opt-pass-v1", JSON.stringify({ code: "ABCD2345", fin, verifie: Date.now() })); };
  for (const calc of Object.keys(CALCS)) {
    w = await ouvrir(`${calc}/index.html`, { avant: avecPass(futur) }); d = w.document;
    saisir(w, CALCS[calc], "45678"); saisir(w, CALCS[calc], "56789");
    check(`${calc} : Pass Journée actif -> calculs autorisés après le gratuit du jour, note « Pass Journée actif jusqu'au … », en-tête coché`,
      !bloque(w) && t(d.getElementById("pass-note")).includes("Pass Journée actif") && !!d.querySelector("#entete .entete-pass.actif"));
  }
  w = await ouvrir("credit/index.html", { avant: avecPass(passe) }); d = w.document;
  w.fetch = () => Promise.reject(new TypeError("Failed to fetch"));
  saisir(w, "prix", "70000");
  check("code expiré gardé sur l'appareil -> calcul bloqué", bloque(w) && !d.querySelector("#entete .entete-pass.actif"));

  // -- 5. vérification d'un code dans le navigateur (empreinte PBKDF2-SHA-256 salée, comme le robot du dépôt privé)
  const SEL = "sel-de-test", TOURS = 1000;
  const h = c => pbkdf2Sync(c, SEL, TOURS, 32, "sha256").toString("hex");
  const LISTE = { maj: "2026-10-06T10:00:00Z", sel: SEL, tours: TOURS, codes: [{ h: h("ABCD2345"), fin: futur }, { h: h("EFGH6789"), fin: passe }] };
  const reseau = (wx, liste, panne) => { Object.defineProperty(wx, "crypto", { value: webcrypto, configurable: true });
    wx.n = 0; wx.fetch = () => { wx.n++; return panne ? Promise.reject(new TypeError("Failed to fetch")) : Promise.resolve({ ok: true, status: 200, json: async () => JSON.parse(JSON.stringify(liste)) }); }; };
  w = await ouvrir("pass/index.html"); d = w.document; reseau(w, LISTE);
  check("empreinte JS = empreinte Python du robot (même vecteur de test, 100 000 tours)",
    await w.eval('empreinteCode("ABCD2345", "sel-de-test", 100000)') === "517bf9a9ea3ad38b3adcbeef5808d4efe420fbf10a2b7bd9179640f4d1c7c2dd");
  check("code valide (minuscules, tiret) : accepté avec son heure de fin", (r => r.etat === "ok" && r.fin === futur)(await w.eval('verifierCode("abcd-2345")')));
  check("code expiré : refusé « expire »", (await w.eval('verifierCode("EFGH6789")')).etat === "expire");
  check("code faux : refusé « inconnu »", (await w.eval('verifierCode("ZZZZ2222")')).etat === "inconnu");
  check("code mal formé (O, 0, I, 1 ou longueur) : refusé « forme »", (await w.eval('verifierCode("ABCD0O1I")')).etat === "forme" && (await w.eval('verifierCode("ABC")')).etat === "forme");
  const cf = d.getElementById("code-form");
  cf.querySelector("input[name=code]").value = "ZZZZ2222";
  cf.dispatchEvent(new w.Event("submit", { bubbles: true, cancelable: true })); await pause(200);
  check("page pass/ : code faux -> « Code non reconnu », rien gardé", d.getElementById("code-status").className === "err" && /non reconnu/.test(t(d.getElementById("code-status"))) && !w.localStorage.getItem("opt-pass-v1"));
  cf.querySelector("input[name=code]").value = "EFGH 6789";
  cf.dispatchEvent(new w.Event("submit", { bubbles: true, cancelable: true })); await pause(200);
  check("page pass/ : code expiré -> « Ce code a expiré », rien gardé", /a expiré/.test(t(d.getElementById("code-status"))) && !w.localStorage.getItem("opt-pass-v1"));
  cf.querySelector("input[name=code]").value = "abcd 2345";
  cf.dispatchEvent(new w.Event("submit", { bubbles: true, cancelable: true })); await pause(200);
  check("page pass/ : code valide -> accepté, gardé sur l'appareil, « actif jusqu'au … à …h… », carte d'état et en-tête cochés",
    d.getElementById("code-status").className === "ok" && /jusqu'au \d{2}\/\d{2}\/\d{4} à \d{2}h\d{2}/.test(t(d.getElementById("code-status"))) &&
    JSON.parse(w.localStorage.getItem("opt-pass-v1")).fin === futur && w.eval("passActif()") && !d.getElementById("pass-etat").hidden && !!d.querySelector(".entete-pass.actif"));
  reseau(w, LISTE, true);
  check("pas de connexion : « reseau », le Pass gardé n'est pas effacé", (await w.eval('verifierCode("ABCD2345")')).etat === "reseau" && w.eval("passActif()"));
  w.localStorage.setItem("opt-pass-v1", JSON.stringify({ code: "ABCD2345", fin: futur, verifie: 0 }));
  reseau(w, { ...LISTE, codes: [] }); await w.eval("reverifierPass()");
  check("revérification : code arrêté (absent de pass.json) -> effacé, retour au calcul gratuit", !w.localStorage.getItem("opt-pass-v1") && !w.eval("passActif()"));
  // COMPTEUR.TOUS (15 décembre 2026) : 2 appareils au plus par code (compteur pass-compteur.clicvia.com, module commun) ; panne = ouvert
  { const essai = async reponse => {
      const wc = await ouvrir("pass/index.html"), dc = wc.document; wc.envoisCompteur = [];
      Object.defineProperty(wc, "crypto", { value: webcrypto, configurable: true });
      wc.fetch = (u, o) => {
        if (/pass-compteur\.clicvia\.com/.test(u)) { wc.envoisCompteur.push(JSON.parse(o.body)); return reponse ? Promise.resolve({ ok: true, json: async () => reponse }) : Promise.reject(new Error("panne")); }
        return Promise.resolve({ ok: true, status: 200, json: async () => JSON.parse(JSON.stringify(LISTE)) });
      };
      const f = dc.getElementById("code-form"); f.querySelector("input[name=code]").value = "abcd-2345";
      f.dispatchEvent(new wc.Event("submit", { bubbles: true, cancelable: true })); await pause(300);
      return { wc, st: dc.getElementById("code-status"), garde: JSON.parse(wc.localStorage.getItem("opt-pass-v1") || "null") };
    };
    let x = await essai({ etat: "ok", limite: 2 }); const b = x.wc.envoisCompteur[0] || {};
    check("compteur : seulement site + début de l'empreinte du code + appareil au hasard + formule (jamais le code) : " + JSON.stringify(b),
      x.wc.envoisCompteur.length === 1 && b.site === "outils" && b.id === h("ABCD2345").slice(0, 32) && /^[0-9a-f]{32}$/.test(b.appareil) && b.formule === "Pass Journée"
      && !/ABCD|2345/.test(JSON.stringify(b)) && x.wc.localStorage.getItem("pass-appareil") === b.appareil && x.garde && x.garde.code === "ABCD2345");
    x = await essai({ etat: "refuse", limite: 2 });
    check("compteur : 3e appareil refusé = Pass NON ouvert, message « déjà utilisé sur 2 appareils »", !x.garde && x.st.className === "err" && /déjà utilisé sur 2 appareils/.test(t(x.st)));
    x = await essai({ etat: "bloque", limite: 2 });
    check("compteur : code bloqué = Pass NON ouvert, message « bloqué pour 7 jours »", !x.garde && /bloqué pour 7 jours/.test(t(x.st)));
    x = await essai(null);
    check("compteur en panne : le Pass s'ouvre quand même", x.garde && x.garde.code === "ABCD2345");
    const wr = await ouvrir("pass/index.html"); reseau(wr, LISTE);
    const R = wr.PassCommun.reglage.compteur, id = R && await R.id("ABCD-2345");
    check("Pass de 24 h (§ 87.2) compté aussi : réglage « compteur » (empreinte du code, formule Pass Journée)", R && R.formule === "Pass Journée" && id === h("ABCD2345"));
    const wv = await ouvrir("credit/index.html", { avant: z => z.localStorage.setItem("opt-pass-v1", JSON.stringify({ code: "ABCD2345", fin: futur, verifie: 0 })) });
    reseau(wv, LISTE); wv.PassCommun = { compteur: () => Promise.resolve({ etat: "refuse", limite: 2 }) };
    await wv.eval("reverifierPass()"); await pause(100);
    check("revérification sur un calculateur : appareil en trop = code effacé de cet appareil", !wv.localStorage.getItem("opt-pass-v1") && !wv.eval("passActif()"));
    const sans = [];
    for (const p of readdirSync(root, { recursive: true }).map(z => String(z).replace(/\\/g, "/")).filter(z => z.endsWith(".html") && !/^(node_modules|tools)\//.test(z))) {
      const tx = lire(p); if (/assets\/pass\.js/.test(tx) && !/connect-src[^;"]*https:\/\/pass-compteur\.clicvia\.com/.test(tx)) sans.push(p); }
    check("CSP : chaque page qui charge pass.js autorise https://pass-compteur.clicvia.com (connect-src) " + sans.slice(0, 5), sans.length === 0); }
  // § 87.2 (14/12/2026) : Pass ouvert « en confiance » 24 h dès « J'ai payé » (mémoire « pass-provisoire » du module commun) ;
  // fermé tout seul à la fin, jamais plus de 24 h, jamais pour un autre site
  { const tp = Date.now(), prov = (debut, fin, site = "outils") => x => x.localStorage.setItem("pass-provisoire", JSON.stringify({ site, code: "ABCD-2345", debut, fin }));
    const wp = await ouvrir("pass/index.html", { avant: prov(tp - 6e4, tp + 864e5 - 6e4) });
    check("§ 87 : « pass-provisoire » valide (moins de 24 h) -> Pass ouvert (carte d'état et en-tête cochés)", wp.eval("passActif()") && !wp.document.getElementById("pass-etat").hidden && !!wp.document.querySelector(".entete-pass.actif") && wp.fautes.length === 0);
    const wa = await ouvrir("auto-entrepreneur/index.html"); await pause(100);
    const bc = [...wa.document.querySelectorAll(".choix button")];
    check("boutons de choix : le choix actif porte aria-pressed=\"true\", les autres \"false\" (recliquer le choix actif n'est pas un clic sans effet)", bc.length > 0 && bc.every(x => x.getAttribute("aria-pressed") === (x.classList.contains("on") ? "true" : "false")));
    const wc = await ouvrir("salaire-net/index.html", { avant: prov(tp - 6e4, tp + 864e5 - 6e4) }); await pause(100);
    check("§ 87 : « pass-provisoire » valide sur un calculateur : Pass actif, aucune erreur JavaScript (pas de rappel de fin)", wc.eval("passActif()") && wc.eval("(() => { try { return etatRappel() === null; } catch (e) { return false; } })()") && wc.fautes.length === 0);
    check("§ 87 : « pass-provisoire » terminé -> Pass fermé", !(await ouvrir("pass/index.html", { avant: prov(tp - 9e7, tp - 1e3) })).eval("passActif()"));
    check("§ 87 : « pass-provisoire » de plus de 24 h (trafiqué) -> Pass fermé", !(await ouvrir("pass/index.html", { avant: prov(tp, tp + 3 * 864e5) })).eval("passActif()"));
    check("§ 87 : « pass-provisoire » d'un autre site -> Pass fermé", !(await ouvrir("pass/index.html", { avant: prov(tp, tp + 36e5, "code-route") })).eval("passActif()")); }
  w.localStorage.setItem("opt-pass-v1", JSON.stringify({ code: "ABCD2345", fin: passe, verifie: 0 }));
  reseau(w, LISTE); await w.eval("reverifierPass()");
  check("revérification : code prolongé -> nouvelle heure de fin", JSON.parse(w.localStorage.getItem("opt-pass-v1") || "{}").fin === futur);
  w.localStorage.setItem("opt-pass-v1", JSON.stringify({ code: "ABCD2345", fin: futur, verifie: Date.now() }));
  reseau(w, LISTE); await w.eval("reverifierPass()");
  check("revérification : au plus une fois par heure (aucun appel réseau juste après)", w.n === 0);
  w.localStorage.setItem("opt-pass-v1", JSON.stringify({ code: "EFGH6789", fin: passe, verifie: 0 }));
  await w.eval("reverifierPass()");
  check("revérification : code expiré -> nettoyé de l'appareil", !w.localStorage.getItem("opt-pass-v1"));
  w = await ouvrir("salaire-net/index.html");
  { let n = 0; w.fetch = () => { n++; return Promise.reject(new Error("x")); }; await w.eval("reverifierPass()");
    check("aucun appel réseau au chargement d'un calculateur sans code gardé", n === 0); }

  // -- 18/10/2026 (problème vu sur l'immobilier : code payé impossible à taper quand le téléphone gardait un autre code)
  //    la case du code est TOUJOURS visible, EN HAUT de pass/, quel que soit l'état gardé ; le code tapé remplace l'ancien ;
  //    aucun « essai gratuit » annoncé (ce site n'en a pas : 1 calcul gratuit par jour, puis Pass Journée)
  {
    const visible = (wx, el) => { for (let e = el; e; e = e.parentElement) if (e.hidden || wx.getComputedStyle(e).display === "none") return false; return !!el; };
    const ETATS = {
      "aucun code": null,
      "un autre code non payé gardé": { code: "ZZZZ2222", fin: futur, verifie: 0 },
      "un code payé gardé": { code: "ABCD2345", fin: futur, verifie: Date.now() },
      "un code expiré gardé": { code: "EFGH6789", fin: passe, verifie: 0 }
    };
    const mal = [];
    for (const [nom, val] of Object.entries(ETATS)) {
      const wx = await ouvrir("pass/index.html", { avant: x => { if (val) x.localStorage.setItem("opt-pass-v1", JSON.stringify(val)); } }), dx = wx.document;
      const bloc = dx.getElementById("code-acces"), champ = bloc && bloc.querySelector("input[name=code]"), bouton = bloc && bloc.querySelector("button[type=submit]");
      if (!visible(wx, champ) || !visible(wx, bouton) || !(dx.getElementById("offre").compareDocumentPosition(bloc) & 4)) mal.push(nom);
    }
    check(`Pass : case du code visible sur pass/ (après l'offre et le formulaire, § 87) dans tous les états ${mal}`, mal.length === 0);
    const wx = await ouvrir("pass/index.html", { avant: x => x.localStorage.setItem("opt-pass-v1", JSON.stringify(ETATS["un autre code non payé gardé"])) }), dx = wx.document;
    reseau(wx, LISTE);
    const cf = dx.getElementById("code-form");
    cf.querySelector("input[name=code]").value = "abcd-2345";
    cf.dispatchEvent(new wx.Event("submit", { bubbles: true, cancelable: true })); await pause(300);
    const garde = JSON.parse(wx.localStorage.getItem("opt-pass-v1") || "{}");
    check("Pass : le code tapé REMPLACE l'ancien code gardé (nouveau code, nouvelle heure de fin, Pass actif)", garde.code === "ABCD2345" && garde.fin === futur && wx.eval("passActif()"));
    const pagesPass = ["pass/index.html", "pass/conditions/index.html", "assets/pass.js"].map(lire).join(" ");
    check("Pass : aucun « essai gratuit » annoncé (ce site n'en propose pas)", !/essai gratuit|période d'essai|تجربة مجانية/i.test(pagesPass));
  }

  // -- 6. page pass/ : prix et avantages directs, paiement, formulaire, conditions
  w = await ouvrir("pass/index.html"); d = w.document;
  const offre = t(d.getElementById("offre"));
  check("pass/ : aucune erreur JavaScript", w.fautes.length === 0);
  check("pass/ : prix 7 DT pour 24 heures visible tout de suite", t(d.getElementById("tarifs")).includes("7 DT") && t(d.getElementById("tarifs")).includes("24 heures"));
  check("pass/ : avantages compacts (4 lignes max, icône au début, FR + AR : tous les calculs 24 heures, 24 h à partir de l'activation)",
    ["Tous les calculs pendant 24 heures", "24 heures à partir de l'activation de votre code", "retenue à la source"].every(m => offre.includes(m))
    && /class="avantages compacts"/.test(lire("ar/pass/index.html")) && [...d.querySelectorAll("#offre ul.avantages.compacts")].length >= 1
    && [...d.querySelectorAll("#offre ul.avantages.compacts")].every(u => u.children.length <= 4 && [...u.children].every(li => /^\p{Extended_Pictographic}/u.test(t(li)))));
  // 20/12/2026 (Ahmed) : page d'inscription simplifiée — plus de bloc « Paiement » avant le formulaire (les étapes viennent dans la « Dernière étape »
  // et le bandeau « Comment ça se passe ? » du module), plus de « Pas de renouvellement automatique » (gardé dans les conditions), plus de phrase sous le bouton
  for (const f of ["pass/index.html", "ar/pass/index.html"]) {
    const h = lire(f);
    check(`${f} : inscription simplifiée (ni bloc Paiement avant le formulaire, ni « renouvellement automatique », ni donneesForm), case « J'ai déjà un code » gardée en haut`,
      !/id="paiement"/.test(h) && !/data-paie="avant"/.test(h) && !/[Rr]enouvellement automatique|تجديد آلي/.test(h) && !/data-pc="donneesForm"/.test(h)
      && /class="petit lien-code"><a href="#code-saisie">/.test(h) && h.indexOf('class="petit lien-code"') < h.indexOf('id="inscription"') && /data-paie="code"/.test(h) && /id="apres-pass"/.test(h));
  }
  check("pass/ : aucun prix « TTC » ni nom de société", !/TTC|SUARL|S\.?A\.?R\.?L/i.test(lire("pass/index.html") + lire("pass/conditions/index.html")));
  // 20/12/2026 (Ahmed) : l'étape de paiement commune est vérifiée dans la « Dernière étape » (#apres-pass), plus avant le formulaire
  const pay = d.getElementById("apres-pass");
  check("pass/ : « Dernière étape » avec l'étape de paiement commune (30/11/2026, § 74 : D17, izi, Flouci, Wafacash, Google Play / App Store) au 24 321 390, 7 DT", !!pay &&
    ["Faites un transfert", "Wafacash", "24 321 390", "7 DT"].every(m => t(pay).includes(m)) && ["tn.mobipost", "tn.izi.consumer", "com.kaoun.flouci", "com.b3g.wafacash.jibi"].every(u => pay.querySelector(`a[href*="${u}"]`))
    && ["id1475640303", "id1603653941", "id1486786024", "id1200782472"].every(u => pay.querySelector(`a[data-ios*="${u}"]`)));
  check("paiement : 4 logos dans des boutons « Ouvrir › », « ? » sur D17 et izi (écrans d'exemple du module), plus d'ancien modèle", ["d17.webp", "izi.webp", "flouci.webp", "wafacash.webp", "transfert2-d17.svg", "transfert2-izi.svg"].every(f => existsSync(join(root, "assets/paiement", f))) && /class="btn-appli"[^>]*><img src="\.\.\/assets\/paiement\/d17\.webp"/.test(lire("pass/index.html")) && /data-aide="izi"/.test(lire("pass/index.html")) && !/aide-transfert|Transfert d’argent|appli-btn/.test(lire("pass/index.html")));
  check("paiement simple et rassurant (règle commune du 08/10/2026) : 3 étapes numérotées, phrase de confiance", /<ol class="paie-etapes">/.test(lire("pass/index.html")) && /class="paie-confiance"/.test(lire("pass/index.html")));
  const wa = d.getElementById("pass-preuve-apres");
  check("pass/ : bouton vert « J'ai payé : envoyer la capture du reçu » (+ « Sans capture… ») dans la Dernière étape, vers wa.me/21624321390", !!wa && wa.classList.contains("btn-wa") &&
    wa.href.startsWith("https://wa.me/21624321390") && t(wa).includes("J'ai payé : envoyer la capture du reçu") && t(wa.parentElement).includes("Sans capture et sans paiement reçu, votre Pass n'est pas ouvert."));
  const form = d.getElementById("pass-form");
  check("pass/ : formulaire Formspree mwlpakqj (nom, téléphone, case conditions, piège)", form.getAttribute("action") === "https://formspree.io/f/mwlpakqj" &&
    !!form.querySelector("[name=nom]") && !!form.querySelector("[name=telephone]") && !!form.querySelector("input[name=conditions][type=checkbox]") &&
    !!form.querySelector("input[name=_gotcha]") && !!form.querySelector('a[href="conditions/"]'));
  {
    const mauvaisEmail = ["pass/index.html", "ar/pass/index.html", "tools/sources/pass/index.html"].filter(p => {
      const m = lire(p).match(/<form id="pass-form"[\s\S]*?<\/form>/); const f = m ? m[0] : "";
      const i = (f.match(/<input id="pass-email"[^>]*>/) || [""])[0];
      return !(/type="email"/.test(i) && /name="email"/.test(i) && /\brequired\b/.test(i) && /autocomplete="email"/.test(i) && /maxlength="200"/.test(i) &&
        f.indexOf('id="pass-email"') > f.indexOf('id="pass-tel"') && f.indexOf('id="pass-tel"') > 0 && /<label class="abo-etiquette" for="pass-email">/.test(f)); });
    check(`pass/ : e-mail OBLIGATOIRE (champ name="email" required, juste après le téléphone) sur les pages FR et AR ${mauvaisEmail}`, mauvaisEmail.length === 0);
    // 25/11/2026 : e-mail automatique EN SERVICE (A.17) -> la promesse (.email-auto, cachée dans le HTML) est affichée par pass.js (EMAIL_AUTO = true)
    check("pass/ : étiquette de l'e-mail en français et en arabe (« E-mail » / « البريد الإلكتروني » + promesse dans une partie .email-auto)",
      /<label class="abo-etiquette" for="pass-email"><span data-l="fr">E-mail<\/span><span data-l="ar">البريد الإلكتروني<\/span><span class="email-auto" data-email-auto hidden>/.test(lire("tools/sources/pass/index.html"))
      && lire("pass/index.html").includes("(vous y recevez votre code et les étapes du paiement)") && lire("ar/pass/index.html").includes("(يصلك عليه رمزك وخطوات الدفع)"));
    for (const lg of ["fr", "ar"]) {
      const wl = await ouvrir("pass/index.html", { lang: lg }), lab = wl.document.querySelector('label[for="pass-email"]'), cache = lab && lab.querySelector(".email-auto");
      const vu = lab ? [...lab.childNodes].filter(n => !(n.nodeType === 1 && (n.hidden || n.closest("[hidden]")))).map(n => n.textContent).join("").trim() : "";
      check(`formulaire (${lg}) : la promesse « ${lg === "fr" ? "vous y recevez votre code et les étapes du paiement" : "يصلك عليه رمزك وخطوات الدفع"} » est VISIBLE (EMAIL_AUTO = true, e-mail automatique en service)`,
        !!cache && !cache.hidden && (lg === "fr" ? /vous y recevez votre code et les étapes du paiement/ : /يصلك عليه رمزك وخطوات الدفع/).test(vu) && /emailAuto: true,/.test(lire("assets/pass-reglages.js")));
    }
    check("conditions du Pass : l'e-mail figure dans les données gardées (FR + AR)", lire("pass/conditions/index.html").includes("nom, téléphone, e-mail, dates") && lire("ar/pass/conditions/index.html").includes("الاسم، الهاتف، البريد الإلكتروني"));
  }
  const appels = [], emails = [];   // demandes au service d'e-mail automatique (A.17) gardées à part des envois Formspree
  w.fetch = (u, o) => { if (/api-email\.clicvia\.com/.test(u)) emails.push({ u, o }); else appels.push({ u, o }); return Promise.resolve({ ok: true, status: 200 }); };
  form.querySelector("[name=nom]").value = "Test Client"; form.querySelector("[name=telephone]").value = "12";
  form.querySelector("[name=conditions]").checked = true;
  form.dispatchEvent(new w.Event("submit", { bubbles: true, cancelable: true })); await pause(20);
  check("pass/ : téléphone faux refusé, rien envoyé", appels.length === 0 && d.getElementById("pass-status").className === "err");
  // e-mail OBLIGATOIRE (règle d'Ahmed du 24/11/2026 : le code et les étapes du paiement seront envoyés par e-mail)
  form.querySelector("[name=telephone]").value = "+216 98 765 432";
  form.dispatchEvent(new w.Event("submit", { bubbles: true, cancelable: true })); await pause(20);
  check("pass/ : e-mail vide refusé (« Indiquez votre e-mail : vous y recevez votre code et les étapes du paiement. »), rien envoyé (ni Formspree ni e-mail)", appels.length === 0 && emails.length === 0 && d.getElementById("pass-status").className === "err" && t(d.getElementById("pass-status")) === "Indiquez votre e-mail : vous y recevez votre code et les étapes du paiement.");
  form.querySelector("[name=email]").value = "client@exemple";
  form.dispatchEvent(new w.Event("submit", { bubbles: true, cancelable: true })); await pause(20);
  check("pass/ : e-mail invalide refusé, rien envoyé", appels.length === 0 && /E-mail invalide/.test(t(d.getElementById("pass-status"))));
  form.querySelector("[name=email]").value = " client@exemple.com ";
  form.querySelector("[name=conditions]").checked = false;
  form.dispatchEvent(new w.Event("submit", { bubbles: true, cancelable: true })); await pause(20);
  check("pass/ : conditions non cochées refusées, rien envoyé (ni Formspree ni e-mail)", appels.length === 0 && emails.length === 0 && /conditions/.test(t(d.getElementById("pass-status"))));
  form.querySelector("[name=conditions]").checked = true;
  form.dispatchEvent(new w.Event("submit", { bubbles: true, cancelable: true })); await pause(30);
  const envoi = appels[0] ? Object.fromEntries(appels[0].o.body.entries()) : {};
  check("pass/ : envoi Formspree (nom, téléphone 8 chiffres, e-mail, formule 7 DT, ligne « pour_activer : action paye »)", appels.length === 1 && appels[0].u === "https://formspree.io/f/mwlpakqj" &&
    envoi.nom === "Test Client" && envoi.telephone === "98765432" && envoi.email === "client@exemple.com" && /7 DT/.test(envoi.formule) && String(envoi.pour_activer).includes("action: paye") && envoi.site === "Outils pratiques Tunisie");
  // ---- CODE DE COMMANDE créé AU FORMULAIRE (25/11/2026, règle commune § 70 : projets-ahmed/outils communs/pass-commun/CONSIGNES.md) ----
  const FORME = /^[A-HJ-NP-Z2-9]{4}-[A-HJ-NP-Z2-9]{4}$/;           // même alphabet et même longueur que les codes d'accès (8, sans O/0/I/1)
  const codeVu = t(d.getElementById("code-commande")), codeBrut = codeVu.replace("-", "");
  const apresP = d.getElementById("apres-pass"), waApres = decodeURIComponent(d.getElementById("pass-preuve-apres").href);
  check("commande : après l'envoi, « Dernière étape » à la place du formulaire, code en GROS au bon format (8 caractères sans O/0/I/1), dir=ltr",
    form.hidden && !apresP.hidden && FORME.test(codeVu) && d.getElementById("code-commande").getAttribute("dir") === "ltr" && t(d.getElementById("apres-titre")).includes("Dernière étape"));
  check("commande : phrase « C'est votre numéro de commande : écrivez-le dans le motif du paiement, il nous sert à reconnaître votre paiement. »",
    t(apresP).includes("C'est votre numéro de commande : écrivez-le dans le motif du paiement, il nous sert à reconnaître votre paiement."));
  // e-mail automatique EN SERVICE (25/11/2026) : la phrase « Vous le recevez aussi par e-mail » est AFFICHÉE (EMAIL_AUTO = true)
  { const em = [...apresP.querySelectorAll(".email-auto")];
    check("commande : « Vous le recevez aussi par e-mail » AFFICHÉE (EMAIL_AUTO = true dans assets/pass.js)",
      /emailAuto: true,/.test(lire("assets/pass-reglages.js")) && em.length === 1 && !em[0].hidden && !em[0].closest("[hidden]") && t(em[0]) === "Vous le recevez aussi par e-mail."); }
  check("commande : étape de paiement commune en 3 étapes (D17, izi, Flouci, Wafacash, 24 321 390, « ? ») avec MOTIF = le code",
    apresP.querySelectorAll("ol.paie-etapes > li").length === 3 && t(apresP).includes("24 321 390") && apresP.querySelectorAll("details.aide-une").length === 2 && apresP.querySelectorAll("a.btn-appli").length === 4 &&
    t(apresP.querySelector("ol.paie-etapes > li:nth-child(3)")).includes("Motif") && t(apresP.querySelector(".paie-code")) === codeVu);
  check("commande : bouton vert WhatsApp pré-rempli AVEC le code ET le nom (« J'ai payé 7 DT, je joins la capture du paiement pour Outils pratiques Tunisie — code … — Pass Journée (24 heures) — <nom>. », 29/11/2026)",
    waApres.startsWith("https://wa.me/21624321390?text=") && waApres.endsWith("J'ai payé 7 DT, je joins la capture du paiement pour Outils pratiques Tunisie — code " + codeVu + " — Pass Journée (24 heures) — Test Client."));
  check("commande : ce qui se passe ensuite (activation, code essayé tout seul, 24 heures à partir de l'activation) + filet « code oublié dans le motif »",
    t(apresP).includes("nous activons ce code") && t(apresP).includes("le code est essayé tout seul") && t(apresP).includes("24 heures à partir de l'activation") &&
    t(apresP).includes("Vous avez oublié le code dans le motif ? Ce n'est pas grave : envoyez quand même la preuve sur WhatsApp, nous retrouvons votre demande."));
  check("commande : le MÊME code part à Formspree (champ code) et dans la ligne pour_activer (« … ; code: ABCD-EF23 »), sujet de l'e-mail avec le code",
    envoi.code === codeVu && String(envoi.pour_activer) === "action: paye ; site: outils ; nom: Test Client ; telephone: 98765432 ; code: " + codeVu && String(envoi._subject).includes(codeVu));
  // ---- E-MAIL AUTOMATIQUE (A.17, 25/11/2026 : méthode projets-ahmed/outils communs/email-clients/BRANCHER-UN-SITE.md) ----
  const jsonEmailFr = emails[0] ? JSON.parse(emails[0].o.body) : {};
  check("e-mail automatique (FR) : UNE demande à https://api-email.clicvia.com/inscription (POST JSON, keepalive) avec site outils, langue fr, nom, e-mail, CE code, formule exacte du formulaire",
    emails.length === 1 && emails[0].u === "https://api-email.clicvia.com/inscription" && emails[0].o.method === "POST" && /application\/json/.test(emails[0].o.headers["Content-Type"]) && emails[0].o.keepalive === true
    && jsonEmailFr.site === "outils" && jsonEmailFr.langue === "fr" && jsonEmailFr.nom === "Test Client" && jsonEmailFr.email === "client@exemple.com"
    && jsonEmailFr.code === codeVu && jsonEmailFr.formule === "Pass Journée - 7 DT - 24 heures" && !("piege" in jsonEmailFr));
  check("CSP de la page pass/ (FR + AR) : connect-src autorise https://api-email.clicvia.com (sinon le navigateur bloque l'e-mail automatique)",
    ["pass/index.html", "ar/pass/index.html"].every(p => /connect-src[^;]*https:\/\/api-email\.clicvia\.com/.test(lire(p))));
  { // piège anti-robot rempli : aucun e-mail demandé
    const wr = await ouvrir("pass/index.html"), fr2 = wr.document.getElementById("pass-form"), tout = [];
    wr.fetch = (u, o) => { tout.push(u); return Promise.resolve({ ok: true, status: 200 }); };
    fr2.querySelector("[name=nom]").value = "Robot"; fr2.querySelector("[name=telephone]").value = "98765432"; fr2.querySelector("[name=email]").value = "r@exemple.com";
    fr2.querySelector("[name=conditions]").checked = true; fr2.querySelector("[name=_gotcha]").value = "x";
    fr2.dispatchEvent(new wr.Event("submit", { bubbles: true, cancelable: true })); await pause(30);
    check("e-mail automatique : piège anti-robot rempli -> rien envoyé (ni Formspree ni e-mail)", tout.length === 0); }
  // le JSON envoyé est ACCEPTÉ par le vrai verifier() du service (worker.js + sites.json du dépôt privé projets-ahmed, s'il est à côté ;
  // sinon ce contrôle est sauté : jamais en échec sur GitHub)
  globalThis.__verifierEmail = undefined;
  { const dossierEmail = [join(root, "..", "projets-ahmed", "outils communs", "email-clients"), "/home/user/projets-ahmed/outils communs/email-clients"].find(x => existsSync(join(x, "worker.js")) && existsSync(join(x, "sites.json")));
    if (dossierEmail) {
      const { mkdtempSync, writeFileSync } = await import("fs"), { tmpdir } = await import("os"), { pathToFileURL } = await import("url");
      const wk = readFileSync(join(dossierEmail, "worker.js"), "utf8"), sj = readFileSync(join(dossierEmail, "sites.json"), "utf8").trim();
      const f = join(mkdtempSync(join(tmpdir(), "email-")), "worker.mjs"); writeFileSync(f, wk.replace("/*SITES_ICI*/ {}", sj));
      const W = await import(pathToFileURL(f).href);
      globalThis.__verifierEmail = c => W.verifier(c, "https://outils.clicvia.com");
      const v = globalThis.__verifierEmail(jsonEmailFr);
      check("e-mail automatique (FR) : le JSON envoyé est ACCEPTÉ par le vrai verifier() du service (worker.js + sites.json)", !!v.d && !v.erreur && v.d.cle === "outils" && v.d.langue === "fr" && v.d.code === codeVu);
    } else console.log("(contrôle verifier() du service d'e-mail sauté : projets-ahmed absent)"); }
  const memo = JSON.parse(w.localStorage.getItem("pass-commande") || "{}");
  check("commande : le téléphone s'en souvient (pass-commande = {code, formule, date} SEULEMENT)",
    Object.keys(memo).join() === "code,formule,date" && memo.code === codeBrut && /Pass Journée/.test(memo.formule) && /^\d{4}-\d{2}-\d{2}$/.test(memo.date));
  { const tout = Object.keys(w.localStorage).map(k => k + "=" + w.localStorage.getItem(k)).join(" ");
    check("commande : aucune donnée personnelle dans le stockage du téléphone (ni nom, ni téléphone, ni e-mail)", !/Test Client|98765432|client@exemple/.test(tout)); }
  {  // un 2e envoi (nouvelle commande) donne un AUTRE code ; un envoi raté garde le même code pour le nouvel essai
    const wx = await ouvrir("pass/index.html"), dx = wx.document, fx = dx.getElementById("pass-form"), envois = [];
    let panne = true;
    wx.fetch = (u, o) => { if (/api-email\.clicvia\.com/.test(u)) return Promise.resolve({ ok: true, status: 200 }); envois.push(Object.fromEntries(o.body.entries())); return panne ? Promise.reject(new TypeError("x")) : Promise.resolve({ ok: true, status: 200 }); };
    fx.querySelector("[name=nom]").value = "Test Client"; fx.querySelector("[name=telephone]").value = "98765432";
    fx.querySelector("[name=email]").value = "client@exemple.com"; fx.querySelector("[name=conditions]").checked = true;
    fx.dispatchEvent(new wx.Event("submit", { bubbles: true, cancelable: true })); await pause(30);
    // § 87 (14/12/2026) : Formspree en panne mais l'e-mail automatique (Ahmed en copie) porte la commande : on CONTINUE
    check("commande : Formspree en panne -> on continue (§ 87) : commande gardée, « Dernière étape » montrée",
      envois.length === 1 && FORME.test(envois[0].code) && fx.hidden && !dx.getElementById("apres-pass").hidden
      && JSON.parse(wx.localStorage.getItem("pass-commande")).code === envois[0].code.replace("-", ""));
    check("commande : code différent d'une commande à l'autre", envois[0].code !== codeVu);
    dx.getElementById("nouvelle-commande").dispatchEvent(new wx.MouseEvent("click", { bubbles: true }));
    check("commande : bouton « Nouvelle commande » -> mémoire effacée, formulaire de nouveau visible", !wx.localStorage.getItem("pass-commande") && !fx.hidden && dx.getElementById("apres-pass").hidden);
    const codes = new Set(Array.from({ length: 300 }, () => wx.eval("PassCommun.nouveauCode(PassCommun.reglage.code.alphabet, PassCommun.reglage.code.longueur)")));
    check("commande : 300 codes créés par crypto.getRandomValues, tous au format des codes d'accès, tous différents",
      codes.size === 300 && [...codes].every(c => wx.eval(`formeCodeOk("${c}")`)) && /crypto\.getRandomValues/.test(lire("assets/pass-commun.js")) && !/Math\.random/.test(lire("assets/pass.js"))
      && /code: \{ alphabet: PASS\.alphabet, longueur: PASS\.longueur,/.test(lire("assets/pass-reglages.js")));
  }
  {  // retour sur la page avec une commande en attente : bandeau + 3 étapes + WhatsApp ; code activé = Pass ouvert + clé effacée
    const CMD = { code: "WXYZK7M3", formule: "Pass Journée - 7 DT - 24 heures", date: AUJ };
    const avecCommande = (liste, cmd = CMD) => x => { x.localStorage.setItem("pass-commande", JSON.stringify(cmd)); reseau(x, liste); };
    let wx = await ouvrir("pass/index.html", { avant: avecCommande(LISTE) }); await pause(300);
    let dx = wx.document, ban = dx.getElementById("commande-attente");
    check("retour (code pas encore activé) : bandeau « Votre commande en attente : code WXYZ-K7M3 — Pass Journée … » + « En attente de votre paiement »",
      !ban.hidden && t(ban).includes("Votre commande en attente : code WXYZ-K7M3 — Pass Journée") && t(dx.getElementById("commande-statut")).includes("En attente de votre paiement") && wx.fautes.length === 0);
    check("retour : les 3 étapes du paiement (motif = le code) et le bouton WhatsApp avec le code, formulaire caché, mémoire gardée",
      dx.getElementById("pass-form").hidden && !dx.getElementById("apres-pass").hidden && t(dx.querySelector("#apres-pass .paie-code")) === "WXYZ-K7M3" &&
      decodeURIComponent(dx.getElementById("pass-preuve-apres").href).includes("code WXYZ-K7M3 — Pass Journée") &&
      !!wx.localStorage.getItem("pass-commande") && !wx.eval("passActif()"));
    const ACTIVE = { ...LISTE, codes: [...LISTE.codes, { h: h("WXYZK7M3"), fin: futur }] };
    wx = await ouvrir("pass/index.html", { avant: avecCommande(ACTIVE) }); await pause(300); dx = wx.document;
    check("retour (code activé par Ahmed) : le site essaie le code tout seul -> Pass ouvert, clé pass-commande effacée, bandeau caché, formulaire revenu",
      wx.eval("passActif()") && JSON.parse(wx.localStorage.getItem("opt-pass-v1")).code === "WXYZK7M3" && !wx.localStorage.getItem("pass-commande") &&
      dx.getElementById("commande-attente").hidden && !dx.getElementById("pass-etat").hidden && !dx.getElementById("pass-form").hidden && dx.getElementById("apres-pass").hidden);
    wx = await ouvrir("pass/index.html", { avant: avecCommande(LISTE) }); await pause(300); dx = wx.document;
    reseau(wx, ACTIVE);
    const cfx = dx.getElementById("code-form"); cfx.querySelector("input[name=code]").value = "wxyz-k7m3";
    cfx.dispatchEvent(new wx.Event("submit", { bubbles: true, cancelable: true })); await pause(300);
    check("code de commande tapé dans « J'ai un code » : accepté (même vérification), commande en attente effacée", wx.eval("passActif()") && !wx.localStorage.getItem("pass-commande") && dx.getElementById("commande-attente").hidden);
    wx = await ouvrir("pass/index.html", { avant: avecCommande(LISTE, { ...CMD, date: JOUR(new Date(Date.now() - 61 * 864e5)) }) }); await pause(300);
    check("commande de plus de 60 jours : oubliée (clé effacée, pas de bandeau)", !wx.localStorage.getItem("pass-commande") && wx.document.getElementById("commande-attente").hidden && !wx.document.getElementById("pass-form").hidden);
    wx = await ouvrir("pass/index.html", { avant: x => { x.localStorage.setItem("pass-commande", "{abîmé"); reseau(x, LISTE); } }); await pause(100);
    check("commande abîmée dans le stockage : pas de plantage, formulaire normal", wx.fautes.length === 0 && !wx.document.getElementById("pass-form").hidden);
    wx = await ouvrir("pass/index.html", { avant: x => reseau(x, LISTE) }); await pause(100);
    check("sans commande gardée : rien n'est demandé au réseau par la commande, pas de bandeau", wx.n === 0 && wx.document.getElementById("commande-attente").hidden);
    // en arabe
    wx = await ouvrir("pass/index.html", { lang: "ar", avant: avecCommande(LISTE) }); await pause(300); dx = wx.document;
    const ap = t(dx.getElementById("apres-pass"));
    check("retour en arabe : bandeau « طلبك المعلّق » + « في انتظار دفعتك », phrase « هذا رقم طلبك… », « يصلك أيضًا… », filet « نسيت الرمز… »",
      t(dx.getElementById("commande-attente")).includes("طلبك المعلّق") && t(dx.getElementById("commande-statut")).includes("في انتظار دفعتك") &&
      ap.includes("هذا رقم طلبك: اكتبه في خانة سبب الدفع، يساعدنا على التعرّف على دفعتك.") && ap.includes("يصلك أيضًا عبر البريد الإلكتروني.") &&
      ap.includes("نسيت الرمز في سبب الدفع؟ لا بأس: أرسل الوصل على واتساب وسنجد طلبك.") && ap.includes("24321390") && !/[A-Za-z]{4,}/.test(ap.replace(/WXYZ-K7M3|D17|IZI|izi|Flouci|Wafacash|iPhone|[Cc]licvia(\.com)?/g, "")));
    { const em = [...dx.querySelectorAll("#apres-pass .email-auto")];
      check("arabe : « يصلك أيضًا عبر البريد الإلكتروني » AFFICHÉE (EMAIL_AUTO = true)", em.length === 1 && !em[0].hidden && !em[0].closest("[hidden]") && t(em[0]) === "يصلك أيضًا عبر البريد الإلكتروني."); }
    for (const lg of ["fr", "ar"]) {   // retour en arrière en un mot : EMAIL_AUTO = false cache tout et n'envoie rien
      const wv = await ouvrir("pass/index.html", { lang: lg, avant: avecCommande(LISTE), modifier: (js, src) => /pass-reglages\.js$/.test(src) ? js.replace("emailAuto: true,", "emailAuto: false,") : js });
      await pause(300); const em = [...wv.document.querySelectorAll("#apres-pass .email-auto")];
      check(`EMAIL_AUTO = false (${lg}) : la phrase de l'e-mail est cachée`, em.length === 1 && em[0].hidden);
    }
    check("WhatsApp en arabe : « دفعت 7 دنانير، وأرفق صورة الوصل لـأدوات عملية تونس — الرمز WXYZ-K7M3 — باقة اليوم (24 ساعة). »",
      decodeURIComponent(dx.getElementById("pass-preuve-apres").href).endsWith("دفعت 7 دنانير، وأرفق صورة الوصل لـأدوات عملية تونس — الرمز WXYZ-K7M3 — باقة اليوم (24 ساعة)."));
    wx = await ouvrir("pass/index.html", { lang: "ar" }); dx = wx.document; const fa = dx.getElementById("pass-form"), ea = [];
    const emA = [];
    wx.fetch = (u, o) => { if (/api-email\.clicvia\.com/.test(u)) emA.push(JSON.parse(o.body)); else ea.push(Object.fromEntries(o.body.entries())); return Promise.resolve({ ok: true, status: 200 }); };
    fa.querySelector("[name=nom]").value = "Test"; fa.querySelector("[name=telephone]").value = "98765432"; fa.querySelector("[name=email]").value = "a@b.tn";
    fa.dispatchEvent(new wx.Event("submit", { bubbles: true, cancelable: true })); await pause(30);
    check("formulaire arabe : conditions obligatoires aussi (rien envoyé sans la case, ni Formspree ni e-mail)", ea.length === 0 && emA.length === 0);
    fa.querySelector("[name=conditions]").checked = true;
    fa.dispatchEvent(new wx.Event("submit", { bubbles: true, cancelable: true })); await pause(30);
    check("formulaire arabe : après l'envoi, code au bon format, même code à Formspree et dans pour_activer",
      ea.length === 1 && FORME.test(t(dx.getElementById("code-commande"))) && ea[0].code === t(dx.getElementById("code-commande")) && ea[0].pour_activer.endsWith("; code: " + ea[0].code));
    check("formulaire arabe : WhatsApp « دفعت 7 دنانير، وأرفق صورة الوصل لـأدوات عملية تونس — الرمز <CODE> — باقة اليوم (24 ساعة) — <الاسم>. » + «دفعت: أرسل صورة الوصل», nom absent de la mémoire",
      decodeURIComponent(dx.getElementById("pass-preuve-apres").href).endsWith("دفعت 7 دنانير، وأرفق صورة الوصل لـأدوات عملية تونس — الرمز " + ea[0].code + " — باقة اليوم (24 ساعة) — Test.") && t(dx.getElementById("pass-preuve-apres")).includes("دفعت: أرسل صورة الوصل") && t(dx.getElementById("pass-preuve-apres").parentElement).includes("بدون صورة الوصل وبدون وصول الدفع، لا تُفتح باقتك.")
      && !/"Test"|a@b\.tn/.test(wx.localStorage.getItem("pass-commande") || ""));
    check("e-mail automatique (AR) : demande au service en langue ar, avec CE code, le nom, l'e-mail et la formule exacte",
      emA.length === 1 && emA[0].site === "outils" && emA[0].langue === "ar" && emA[0].code === ea[0].code && emA[0].nom === "Test" && emA[0].email === "a@b.tn" && emA[0].formule === "Pass Journée - 7 DT - 24 heures");
    if (globalThis.__verifierEmail) { const v = globalThis.__verifierEmail(emA[0] || {});
      check("e-mail automatique (AR) : le JSON envoyé est ACCEPTÉ par le vrai verifier() du service", !!v.d && !v.erreur && v.d.langue === "ar"); }
  }
  {  // les 5 champs obligatoires (FR + AR) et plus aucun « motif : nom et téléphone »
    const mal = ["pass/index.html", "ar/pass/index.html"].filter(p => { const f = (lire(p).match(/<form id="pass-form"[\s\S]*?<\/form>/) || [""])[0];
      return !(['id="pass-nom" name="nom" required', 'id="pass-tel" name="telephone" required', 'name="email" required', 'name="conditions" value="oui" required', 'name="formule" value="Pass Journée - 7 DT - 24 heures"'].every(x => f.includes(x))); });
    check(`formulaire du Pass : nom, téléphone, e-mail, conditions obligatoires + formule (FR et AR) ${mal}`, mal.length === 0);
    const vieux = ["pass/index.html", "ar/pass/index.html", "pass/conditions/index.html", "ar/pass/conditions/index.html", "a-propos/index.html", "ar/a-propos/index.html",
      "tools/sources/pass/index.html", "tools/sources/pass/conditions/index.html", "tools/sources/a-propos/index.html", "assets/pass.js"]
      .filter(p => /nom et (votre |le )?téléphone|Nom et téléphone|اسمك ورقم هاتفك|اسم المشتري ورقم هاتفه|motif[^.]{0,40}nom/i.test(lire(p)));
    check(`plus aucun « motif : nom et téléphone » (page du Pass, conditions, a-propos, pass.js) ${vieux}`, vieux.length === 0);
    check("motif du paiement = le code de commande, écrit dans les conditions et « Comment fonctionne le site ? » (FR + AR)",
      lire("pass/conditions/index.html").includes("avec pour motif ce code de commande") && lire("ar/pass/conditions/index.html").includes("مع كتابة رقم الطلب هذا في خانة سبب الدفع") &&
      lire("a-propos/index.html").includes("motif du paiement = votre code de commande") && lire("ar/a-propos/index.html").includes("سبب الدفع = رقم طلبك"));
    check("conditions : le Pass dure 24 heures à partir de l'ACTIVATION (pas du formulaire)", lire("pass/conditions/index.html").includes("24 heures à partir de l'activation du code, c'est-à-dire du moment où le paiement est validé et le code de commande activé"));
  }
  w = await ouvrir("pass/conditions/index.html"); d = w.document;
  const tc = t(d.querySelector(".conditions"));
  check("conditions : vendeur « l'éditeur du site », 7 DT, 24 heures à partir de l'activation, 1 calcul gratuit par jour, pas de renouvellement, aucune période payée remboursée, INPDP",
    ["l'éditeur du site", "7 DT pour un Pass Journée de 24 heures", "24 heures à partir de l'activation du code", "1 calcul personnel gratuit par jour", "Aucun renouvellement automatique",
     "Aucune période payée n'est remboursée", "INPDP"].every(m => tc.includes(m)) && !/déclaration n°|numéro de déclaration/i.test(tc));
  w = await ouvrir("pass/index.html", { lang: "ar" }); d = w.document;
  check("pass/ en arabe : titre, prix et formulaire en arabe", /[؀-ۿ]/.test(t(d.querySelector("h1"))) && /[؀-ۿ]/.test(t(d.getElementById("tarifs"))) && /[؀-ۿ]/.test(t(d.querySelector("#inscription h2"))));
  w = await ouvrir("credit/index.html", { lang: "ar", avant: gratuitUtilise("autre") }); d = w.document;
  saisir(w, "prix", "50000");
  check("écran bloqué en arabe", bloque(w) && t(d.getElementById("pass-bloque")).includes("استعملت حسابك المجاني لهذا اليوم") && /[؀-ۿ]/.test(t(d.querySelector("#pass-bloque .btn-pass-grand"))));

  // -- 7. bouton doré « Pass Journée » : calculateurs et pages du Pass SEULEMENT (jamais sur l'accueil, décision d'Ahmed)
  const mauvais = [];
  for (const p of TOUTES) { const wx = await ouvrir(p); const a = wx.document.querySelector("#entete a.entete-pass");
    const doit = /^(salaire-net|impot-revenu|credit|auto-entrepreneur|retenue-source|pass)\//.test(p);
    if (doit !== !!a || (a && !new URL(a.getAttribute("href"), wx.location.href).href.endsWith("/pass/"))) mauvais.push(p); }
  check(`bouton doré « Pass Journée » dans l'en-tête des calculateurs et des pages du Pass seulement ${mauvais}`, mauvais.length === 0);
  w = await ouvrir("index.html", { avant: avecPass(futur) }); d = w.document;
  check("accueil : AUCUN bouton ni lien vers le Pass (ni en-tête, ni page, ni pied)", !d.querySelector(".entete-pass, .btn-pass-grand, .btn-pass-petit, #pass-note") &&
    ![...d.querySelectorAll("a[href]")].some(a => /pass\//.test(a.getAttribute("href"))) && !/pass\.js/.test(lire("index.html")));
  check("les 5 calculateurs et les 2 pages du Pass chargent assets/pass.js juste après page.js (même version)",
    [...Object.keys(CALCS).map(c => `${c}/index.html`), "pass/index.html", "pass/conditions/index.html"].every(p => /<script src="(\.\.\/)+assets\/page\.js\?v=(\w+)"><\/script>\r?\n<script src="(\.\.\/)+assets\/pass\.js\?v=\2"><\/script>/.test(lire(p))));

  // -- 7 bis. rappel de fin du Pass (20/10/2026, demande d'Ahmed) : merci + heure de fin + Renouveler + Donner mon avis ; puis message après la fin
  {
    const T0 = new Date(2026, 9, 20, 9, 0).getTime();
    const horloge = (stock = {}) => w => { const Vraie = w.Date;
      w.Date = class extends Vraie { constructor(...a) { super(...(a.length ? a : [T0])); } static now() { return T0; } };
      for (const [k, v] of Object.entries(stock)) w.localStorage.setItem(k, typeof v === "string" ? v : JSON.stringify(v)); };
    const code = (finMs, extra = {}) => ({ "opt-pass-v1": { code: "ABCD2345", fin: new Date(finMs).toISOString(), verifie: T0 }, ...extra });
    const voir = async (stock, chemin = "credit/index.html", lang = "fr") => { const wx = await ouvrir(chemin, { lang, avant: horloge(stock) }); await pause(40); return wx; };
    const z = n => String(n).padStart(2, "0"), lisible = ms => { const x = new Date(ms); return z(x.getDate()) + "/" + z(x.getMonth() + 1) + "/" + x.getFullYear() + " à " + z(x.getHours()) + "h" + z(x.getMinutes()); };
    let wx = await voir(code(T0 + 20 * 36e5));
    check("rappel du Pass : rien quand il reste 20 heures sur 24", !wx.document.getElementById("rappel-pass") && wx.fautes.length === 0);
    wx = await voir(code(T0 + 5 * 36e5));
    let b = wx.document.getElementById("rappel-pass");
    check("rappel du Pass : bandeau dans le dernier quart (5 heures restantes) : merci + « se termine le JJ/MM/AAAA à HHhMM »",
      !!b && t(b).includes("Merci pour votre inscription") && t(b).includes("se termine le " + lisible(T0 + 5 * 36e5)) && wx.fautes.length === 0);
    const ren = b && b.querySelector("a.rappel-renouveler"), av = b && b.querySelector("a.rappel-avis"), x = b && b.querySelector("button.rappel-fermer");
    check("rappel du Pass : vrai bouton « Renouveler mon Pass » (../pass/#offre), lien « Donner mon avis » (formulaire Votre avis de l'accueil), croix",
      !!ren && ren.getAttribute("href") === "../pass/#offre" && /id="offre"/.test(lire("pass/index.html")) && !!av && av.getAttribute("href") === "../#avis" && /id="avis"/.test(lire("index.html")) && !!x && x.type === "button");
    x.click();
    check("rappel du Pass : la croix ferme le bandeau", !wx.document.getElementById("rappel-pass"));
    const memo = wx.localStorage.getItem("opt-pass-rappel-v1");
    wx = await voir(code(T0 + 4 * 36e5, { "opt-pass-rappel-v1": memo }));
    check("rappel du Pass : une fois par jour au plus", !wx.document.getElementById("rappel-pass"));
    wx = await voir(code(T0 + 4 * 36e5, { "opt-pass-rappel-v1": { ...JSON.parse(memo), vu: "2026-10-19" } }));
    check("rappel du Pass : de nouveau possible un autre jour", !!wx.document.getElementById("rappel-pass"));
    wx = await voir(code(T0 + 3 * 36e5), "pass/index.html");
    check("rappel du Pass : aussi sur la page pass/", !!wx.document.getElementById("rappel-pass"));
    wx = await voir(code(T0 - 2 * 36e5));
    b = wx.document.getElementById("rappel-pass");
    check("rappel du Pass : après la fin, « Votre Pass Journée est terminé — merci ! » avec Renouveler et Donner mon avis",
      !!b && t(b).includes("est terminé — merci") && !!b.querySelector("a.rappel-renouveler") && !!b.querySelector("a.rappel-avis"));
    wx = await voir({ "opt-pass-rappel-v1": wx.localStorage.getItem("opt-pass-rappel-v1") });
    check("rappel du Pass : message de fin montré une seule fois", !wx.document.getElementById("rappel-pass"));
    wx = await voir(code(T0 + 2 * 36e5), "credit/index.html", "ar");
    b = wx.document.getElementById("rappel-pass");
    check("rappel du Pass : en arabe (شكرًا على اشتراكك، جدّد باقتي)", !!b && t(b).includes("شكرًا على اشتراكك") && t(b).includes("جدّد باقتي"));
    wx = await voir({ "opt-pass-v1": "{abîmé", "opt-pass-rappel-v1": "{abîmé" });
    check("rappel du Pass : stockage abîmé = pas de plantage, pas de bandeau", wx.fautes.length === 0 && !wx.document.getElementById("rappel-pass"));
  }

  // -- 8. « gratuit » toujours vrai : plus de « calculs gratuits » sans limite dans les titres, descriptions, aperçus, manifeste
  const textesPublics = [...TOUTES.map(lire), lire("manifest.webmanifest"), lire("assets/page.js")].join("\n");
  check("plus aucun « Calculs gratuits », « Calculez gratuitement », « Calculateurs gratuits », « Gratuit, en français »",
    !/Calculs gratuits|Calculez gratuitement|Calculateurs gratuits|calcul gratuit honoraires|Gratuit, en français|حسابات مجانية|أدوات حساب مجانية/i.test(textesPublics));
  check("« 1 calcul gratuit par jour » annoncé (en-tête, accueil, manifeste)", lire("assets/page.js").includes("1 calcul gratuit par jour") &&
    lire("index.html").includes("1 calcul gratuit par jour") && lire("manifest.webmanifest").includes("1 calcul gratuit par jour"));
  check("image d'aperçu : modèle sans pastille « Gratuit » seule (« 1 calcul gratuit par jour »)", lire("tools/og-image.html").includes('<span class="pill">1 calcul gratuit par jour</span>') &&
    !lire("tools/og-image.html").includes('<span class="pill">Gratuit</span>'));
}

// ---- Bouton « Trouver un comptable » vers notre annuaire (demande d'Ahmed, 06/10/2026 : liens entre site et moteur) ----
async function boutonComptables() {
  const ANNU = "https://comptables.clicvia.com/";
  const ko = [];
  for (const p of TOUTES) for (const lang of ["fr", "ar"]) {
    const wx = await page(p, lang), a = wx.document.querySelector("#entete nav.menu a.menu-annuaire");
    const img = a?.querySelector("img");
    if (!a || a.href !== (lang === "ar" ? ANNU + "ar/" : ANNU) /* § 73 */ || a.target !== "_blank" || !a.rel.includes("noopener") || a.dataset.compteur !== "lien-site/comptables" || !img ||
        !img.getAttribute("src").endsWith("assets/logo-comptables.svg") || !a.textContent.includes(lang === "fr" ? "Trouver un comptable" : "ابحث عن محاسب")) ko.push(p + " " + lang);
  }
  check(`menu de l'en-tête : bouton « Trouver un comptable » / « ابحث عن محاسب » avec le logo de l'annuaire, sur toutes les pages ${ko.join(", ")}`, ko.length === 0);
  check("logo de l'annuaire copié dans le site (CSP : images du site seulement) et bordure dorée #F2B33D",
    existsSync(join(root, "assets/logo-comptables.svg")) && lire("assets/logo-comptables.svg").includes("<svg") &&
    /\.menu a\.menu-annuaire\{[^}]*border:2px solid #F2B33D/.test(lire("assets/style.css")) && /\.outil-annuaire\{border:2px solid #F2B33D\}/.test(lire("assets/style.css")));
  const w2 = await page("index.html"), c = w2.document.getElementById("carte-comptables");
  check("accueil : carte « Trouver un comptable » avec les cartes des calculateurs (logo, nouvel onglet, clic compté)",
    !!c && !!c.closest(".outils") && c.href === ANNU && c.target === "_blank" && c.dataset.compteur === "lien-site/comptables" &&
    c.querySelector("img").getAttribute("src") === "assets/logo-comptables.svg" && c.textContent.includes("Trouver un comptable"));
  const comptes = []; w2.goatcounter = { count: o => comptes.push(o) };
  w2.addEventListener("click", e => e.preventDefault());
  w2.document.querySelector("#entete a.menu-annuaire").dispatchEvent(new w2.MouseEvent("click", { bubbles: true, cancelable: true }));
  c.dispatchEvent(new w2.MouseEvent("click", { bubbles: true, cancelable: true }));
  check("clic sur « Trouver un comptable » compté anonymement (« lien-site/comptables »)", comptes.length === 2 && comptes.every(o => o.path === "lien-site/comptables" && o.event === true));
  const menuKo = [];
  for (const p of TOUTES) { const wx = await page(p);
    for (const a of wx.document.querySelectorAll("#entete nav.menu a:not(.menu-annuaire)")) { const f = cible(p, a.getAttribute("href")); if (!f || !existsSync(f)) menuKo.push(p + " → " + a.getAttribute("href")); } }
  check(`menu de l'en-tête : les 5 calculateurs mènent à des pages existantes ${menuKo.join(", ")}`, menuKo.length === 0);
  check("encarts sous les résultats inchangés (lien-comptables/<calculateur>)", ["salaire-net", "impot-revenu", "credit", "auto-entrepreneur", "retenue-source"]
    .every(c2 => lire(`${c2}/index.html`).includes(`data-compteur="lien-comptables/${c2}"`)));
}

// ---- Bouton « Partager » (demande d'Ahmed, 06/10/2026 : plus de partages entre visiteurs) ----
async function boutonPartager() {
  const ko = [];
  for (const p of TOUTES) for (const lang of ["fr", "ar"]) {
    const wx = await page(p, lang), b = wx.document.querySelector("#entete button.partager");
    if (!b || b.getAttribute("aria-label") !== (lang === "fr" ? "Partager cette page" : "شارك هذه الصفحة") || !b.querySelector("svg")) ko.push(p + " " + lang);
  }
  check(`en-tête : bouton « Partager » (« Partager cette page » / « شارك هذه الصفحة ») sur toutes les pages ${ko.join(", ")}`, ko.length === 0);
  for (const p of [TOUTES[0], TOUTES[TOUTES.length - 1]]) {
    const wx = await page(p, "ar"), ouverts = [], comptes = [];
    wx.open = (...a) => { ouverts.push(a); return null; };
    wx.goatcounter = { count: o => comptes.push(o) };
    wx.document.querySelector("#entete button.partager").click();
    await new Promise(ok => setTimeout(ok, 0));
    // partage par lien (demande d'Ahmed) : la page vidéo du site + l'adresse du site, dans la langue de la page
    const adresse = "https://outils.clicvia.com/video/?lang=ar";
    check(`${p} : sans navigator.share, « Partager » ouvre wa.me avec la page vidéo + l'adresse du site et compte le clic`, !wx.navigator.share && ouverts.length === 1
      && ouverts[0][0].startsWith("https://wa.me/?text=") && decodeURIComponent(ouverts[0][0].slice(20)).endsWith(" " + adresse)
      && decodeURIComponent(ouverts[0][0]).includes("https://outils.clicvia.com/ar/") && ouverts[0][1] === "_blank"
      && comptes.length === 1 && comptes[0].path.startsWith("partage/") && comptes[0].event === true);
  }
}

// 20/10/2026 (Ahmed) : lien vers le simulateur officiel TUNIMPOT du ministère des Finances (Android ; plus sur l'App Store)
{ const d = new JSDOM(lireSource("impot-revenu/index.html")).window.document, b = d.getElementById("tunimpot"), a = b?.querySelector("a");
  check("impot-revenu : lien vers l'application officielle TUNIMPOT (Google Play, tn.gov.finances.tunimpot), FR + AR, nouvel onglet, clic compté",
    !!a && a.getAttribute("href") === "https://play.google.com/store/apps/details?id=tn.gov.finances.tunimpot" && a.getAttribute("rel") === "noopener"
    && a.getAttribute("target") === "_blank" && a.dataset.compteur === "lien-tunimpot/impot-revenu"
    && !!b.querySelector('[data-l="fr"]') && !!b.querySelector('[data-l="ar"]') && /ministère des Finances/.test(b.textContent)); }

// ---- UNE ADRESSE PAR LANGUE (21/11/2026, règle commune § 8 point 9 : « une adresse par langue, jamais seulement ?lang= ») ----
// tools/sources/<chemin>/index.html (bilingue, écrit à la main) -> <chemin>/index.html (français seul) + ar/<chemin>/index.html (arabe seul)
{
  const SITE = "https://outils.clicvia.com/";
  const chemins = TOUTES.map(p => p.replace("index.html", ""));
  const sources = []; (function walk(dossier, rel) { for (const n of readdirSync(dossier)) { const f = join(dossier, n);
    if (statSync(f).isDirectory()) walk(f, rel + n + "/"); else if (n === "index.html") sources.push(rel); } })(join(root, "tools/sources"), "");
  check(`une adresse par langue : une source bilingue par page publique (${sources.length})`, sources.sort().join() === [...chemins].sort().join());
  // pages fabriquées à jour (sinon on a modifié une page à la main au lieu de sa source)
  let aJour = false, sortie = "";
  for (const py of [process.env.PYTHON, "python3", "python"].filter(Boolean)) {
    try { sortie = execSync(`${py} tools/construire.py --verifier`, { cwd: root, encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] }); aJour = true; break; }
    catch (e) { sortie = (e.stdout || "") + (e.stderr || ""); if (/ÉCHEC/.test(sortie)) break; }
  }
  check(`une adresse par langue : pages fabriquées à jour (python tools/construire.py --verifier) ${aJour ? "" : sortie.trim()}`, aJour);
  const tete = h => [...h.matchAll(/<link rel="alternate" hreflang="([^"]+)" href="([^"]+)">/g)].map(m => m[1] + "=" + m[2]).sort().join(" ");
  const mal = [], titresAr = new Map();
  for (const c of chemins) {
    const fr = lire(c + "index.html"), ar = lire("ar/" + c + "index.html");
    const attendu = [`ar=${SITE}ar/${c}`, `fr=${SITE}${c}`, `x-default=${SITE}${c}`].sort().join(" ");
    if (!/<html lang="fr" dir="ltr"[^>]*data-langue-fixe="fr"/.test(fr) || /data-l="ar"/.test(fr)) mal.push(c + " : page française pas seule");
    if (!/<html lang="ar" dir="rtl"[^>]*data-langue-fixe="ar"/.test(ar) || /data-l="fr"/.test(ar)) mal.push(c + " : page arabe pas seule");
    if (tete(fr) !== attendu || tete(ar) !== attendu) mal.push(c + " : hreflang fr / ar / x-default pas réciproques");
    if (!fr.includes(`<link rel="canonical" href="${SITE}${c}">`) || !ar.includes(`<link rel="canonical" href="${SITE}ar/${c}">`)) mal.push(c + " : canonical");
    if (!fr.includes(`<meta property="og:url" content="${SITE}${c}">`) || !ar.includes(`<meta property="og:url" content="${SITE}ar/${c}">`)) mal.push(c + " : og:url");
    if (!fr.includes('<meta property="og:locale" content="fr_FR">') || !ar.includes('<meta property="og:locale" content="ar_AR">')) mal.push(c + " : og:locale");
    if (/ld\+json/.test(ar)) mal.push(c + " : FAQ Google française sur la page arabe");
    const t = (ar.match(/<title>([^<]*)<\/title>/) || [])[1] || "", de = (ar.match(/name="description" content="([^"]*)"/) || [])[1] || "";
    if (!/[؀-ۿ]/.test(t) || t.length < 10 || t.length > 70) mal.push(c + ` : titre arabe (${t.length})`);
    if (!/[؀-ۿ]/.test(de) || de.length < 40 || de.length > 170) mal.push(c + ` : description arabe (${de.length})`);
    if (titresAr.has(t)) mal.push(c + " : même titre arabe que " + titresAr.get(t)); titresAr.set(t, c);
    // liens relatifs de la page arabe : fichiers à la racine, pages dans ar/ ; tout doit exister
    // (LANGUES.LIENS 10/12/2026 : seul le lien <a hreflang="fr"> « هذه الصفحة بالفرنسية » mène volontairement à la page française)
    for (const m of ar.replace(/<p class="autre-langue wrap"><a href="[^"]*" hreflang="fr" rel="alternate">[^<]*<\/a><\/p>/, "").matchAll(/\b(?:href|src)="(?![a-z]+:|\/\/|#|\?)([^"#?]*)[^"]*"/g)) {
      const cible = join(root, "ar", c, m[1]);
      if (!existsSync(cible) || (statSync(cible).isDirectory() && !existsSync(join(cible, "index.html")))) mal.push(c + " : lien mort " + m[1]);
      else if (/\/$|^\.\.\/$|^$/.test(m[1]) && !cible.startsWith(join(root, "ar")) && !/video\/$/.test(m[1])) mal.push(c + " : la page arabe mène vers une page française " + m[1]);
    }
  }
  check(`une adresse par langue : chaque page en français seul ET en arabe seul (lang, dir), hreflang réciproques, canonical, og:url, og:locale, titres arabes uniques <= 70, liens valides ${mal.join(" | ")}`, mal.length === 0);
  const locsTous = [...lire("sitemap.xml").matchAll(/<loc>https:\/\/outils\.clicvia\.com\/([^<]*)<\/loc>/g)].map(m => m[1]);
  check("plan du site : pages françaises ET arabes (ar/…)", chemins.every(c => locsTous.includes(c) && locsTous.includes("ar/" + c)));
  // menu et pied de la page arabe : liens vers les pages ARABES
  const wa = await page("salaire-net/index.html", "ar");
  const liens = [...wa.document.querySelectorAll("#entete nav.menu a:not(.menu-annuaire), #pied nav a")].map(a => a.href).filter(h => h.startsWith(SITE));
  check("page arabe : menu et pied de page mènent aux pages arabes (ar/…)", liens.length >= 8 && liens.every(h => h.startsWith(SITE + "ar/")) && wa.document.querySelector("#entete a.logo").href === SITE + "ar/");
  const wf = await page("salaire-net/index.html");
  check("page française : menu et pied de page restent en français", [...wf.document.querySelectorAll("#entete nav.menu a:not(.menu-annuaire), #pied nav a")].map(a => a.href).filter(h => h.startsWith(SITE)).every(h => !h.startsWith(SITE + "ar/")));
  // bouton de langue et renvoi d'un ancien lien « ?lang=ar » : vers l'autre adresse (mêmes paramètres, même ancre)
  async function avecRenvoi(chemin, suite, referrer) {
    const dossier = dirname(join(root, chemin)), allers = [];
    const html = lire(chemin).replace(/<script([^>]*) src="(?!https?:)([^"?]+)(\?[^"]*)?"([^>]*)><\/script>/g, (_, a, src) => `<script>${readFileSync(join(dossier, src), "utf8")}</script>`);
    const dom = new JSDOM(html, { url: SITE + chemin.replace("index.html", "") + suite, referrer, runScripts: "dangerously", pretendToBeVisual: true,
      beforeParse(w) { w.allerVers = u => allers.push(new URL(u, w.location.href).href); } });
    await new Promise(ok => dom.window.addEventListener("load", ok));
    return { w: dom.window, allers };
  }
  let r = await avecRenvoi("salaire-net/index.html", "?lang=ar#detail");
  check("ancien lien salaire-net/?lang=ar#detail -> renvoyé vers ar/salaire-net/#detail", r.allers.length === 1 && r.allers[0] === SITE + "ar/salaire-net/#detail");
  r = await avecRenvoi("ar/credit/index.html", "?x=1");
  check("page arabe ouverte directement (lien partagé, Google) : aucun renvoi", r.allers.length === 0 && r.w.document.documentElement.lang === "ar");
  r.w.document.querySelector("#entete a.langue").click();
  check("bouton de langue de la page arabe -> page française, mêmes paramètres", r.allers.length === 1 && r.allers[0] === SITE + "credit/?x=1"
    && r.w.document.querySelector("#entete a.langue").textContent === "Fr");
  r = await avecRenvoi("index.html", "");
  r.w.document.querySelector("#entete a.langue").click();
  check("bouton de langue de l'accueil -> ar/", r.allers.length === 1 && r.allers[0] === SITE + "ar/");
  r = await avecRenvoi("pass/conditions/index.html", "", SITE + "ar/pass/");
  check("pass/conditions/ en français sans choix gardé : reste en français (jamais de bascule automatique)", r.allers.length === 0 && r.w.document.documentElement.lang === "fr");
  // le calcul reste juste en arabe (montants isolés)
  const ws = await page("salaire-net/index.html", "ar");
  ws.document.getElementById("montant").value = "2500"; ws.document.getElementById("montant").dispatchEvent(new ws.Event("input"));
  check("page arabe du salaire : 2 500 -> 1 849,310, montant isolé (ordre lisible)", texte(ws.document.getElementById("grand")).includes("1 849,310") && ws.document.getElementById("grand").textContent.startsWith("⁦"));
}

// 25/11/2026 (PASS.1, module commun du parcours d'achat, règle commune § 70.8) : assets/pass-commun.js = COPIE EXACTE du module de
// projets-ahmed (« outils communs/pass-commun/pass-commun.js », recopié par synchroniser.py) ; assets/pass-reglages.js = ce qui est propre au site
{ const { createHash } = await import("crypto");
  const copie = readFileSync(join(root, "assets/pass-commun.js")), emp = createHash("sha256").update(copie).digest("hex");
  const attendue = existsSync(join(root, "assets/pass-commun.empreinte")) ? lire("assets/pass-commun.empreinte").trim() : "";
  check("module commun du Pass : assets/pass-commun.js NON modifié dans le site (empreinte écrite par synchroniser.py)", emp === attendue);
  // dépôt général à côté (variable PROJETS_AHMED, puis ../projets-ahmed…) ; absent sur GitHub : comparaison sautée
  const PROJ = [process.env.PROJETS_AHMED, join(root, "../projets-ahmed"), join(root, "../../projets-ahmed"), join(root, "../.."), "/home/user/projets-ahmed"]
    .filter(Boolean).find(x => existsSync(join(x, "outils communs/pass-commun/pass-commun.js")));
  if (PROJ) check("module commun du Pass : copie identique au module de projets-ahmed (sinon : python3 synchroniser.py)",
    readFileSync(join(PROJ, "outils communs/pass-commun/pass-commun.js")).equals(copie));
  else console.log("SAUTÉ comparaison avec le module de projets-ahmed (dépôt absent, normal sur GitHub)");
  const scripts = h => (h.match(/<script src="[^"]*assets\/[^"?]+/g) || []).map(x => x.replace(/^.*assets\//, ""));
  const sp = scripts(lire("pass/index.html")), sa = scripts(lire("ar/pass/index.html"));
  check("module commun du Pass : pass/ et ar/pass/ chargent pass.js, puis pass-commun.js, puis pass-reglages.js (seulement ces pages)",
    [sp, sa].every(x => x.indexOf("pass.js") >= 0 && x.indexOf("pass.js") < x.indexOf("pass-commun.js") && x.indexOf("pass-commun.js") === x.indexOf("pass-reglages.js") - 1)
    && !/pass-commun\.js/.test(lire("index.html") + lire("salaire-net/index.html") + lire("pass/conditions/index.html"))
    && !/brancherFormulairePass|nouveauCodeCommande|envoyerEmail|verifierCommandeAttente/.test(lire("assets/pass.js")));
  const wm = await page("pass/index.html");
  check(`module commun du Pass : branché sur le formulaire (version ${wm.PassCommun && wm.PassCommun.version}), réglage du site « outils »`,
    !!wm.PassCommun && wm.PassCommun.reglage && wm.PassCommun.reglage.site === "outils" && wm.document.getElementById("pass-form").getAttribute("data-branche") === "1");

  // 06/12/2026 (Ahmed : les cartes de prix ressemblent à des boutons mais ne font rien) : la carte de prix est un VRAI bouton qui amène au formulaire
  // (formule unique = le champ caché du formulaire, inchangé) et met le curseur dans le 1er champ (FR + AR)
  for (const lang of ["fr", "ar"]) {
    const wc = await page("pass/index.html", lang), dc = wc.document, c = dc.querySelector("#tarifs button.tarif[data-choisir-formule]");
    const f = dc.querySelector('#pass-form input[name="formule"]');
    const ok1 = !!c && c.type === "button" && !!f && c.getAttribute("data-choisir-formule") === f.value;
    if (c) c.click();
    check(`pass/ (${lang}) : la carte de prix est un vrai bouton : formule du formulaire, carte marquée, curseur dans le formulaire`,
      ok1 && c.getAttribute("aria-pressed") === "true" && dc.getElementById("pass-form").contains(dc.activeElement) && dc.activeElement.name === "nom");
  }
}

// DESIGN.1 (§ 77, 05/12/2026, même règle que voiture.clicvia.com) : liens du pied à 44 px, rangée qui défile estompée au bout
{
  const st = lire("assets/style.css"), pj = lire("assets/page.js");
  check("DESIGN.1 : liens du pied de page à 44 px à toucher", /footer nav a\{min-height:44px/.test(st));
  check("DESIGN.1 : rangée qui défile estompée au bout (aussi de droite à gauche)", /\.deborde-fin\{[^}]*mask-image/.test(st) && /\[dir="rtl"\] \.deborde-fin/.test(st));
  check("DESIGN.1 : le menu du haut reçoit « deborde-fin » tant qu'il reste à voir (page.js)", /var SEL = "\.menu \.wrap"/.test(pj) && /classList\.toggle\("deborde-fin"/.test(pj));
}

// § 73 (16/12/2026, robot liens-sites de projets-ahmed) : un lien vers un AUTRE de nos sites = même langue que la page
// (Documents : arabe à la racine, français sous /fr/ ; les autres : arabe sous /ar/ ; annuaires : accueil, gouvernorats, métiers seulement)
{
  const ICI73 = "outils.clicvia.com";
  const AR_SOUS_AR = new Set(["clicvia.com", "immobilier.clicvia.com", "prix-eau.clicvia.com", "hygiene.clicvia.com", "concours.clicvia.com",
    "appels-offres.clicvia.com", "tendances.clicvia.com", "code.clicvia.com", "outils.clicvia.com", "voiture.clicvia.com", "comptes.clicvia.com", "eau.clicvia.com"]);
  const ANNU = new Set(["pros.clicvia.com", "auto-ecoles.clicvia.com", "avocats.clicvia.com", "comptables.clicvia.com", "mariage.clicvia.com", "entreprises.clicvia.com"]);
  const malLangue = (href, l, ici) => {
    let u; try { u = new URL(href); } catch (e) { return false; }
    if (u.host === ici || u.search) return false;
    const p = u.pathname, a = p.startsWith("/ar/"), f = p.startsWith("/fr/");
    if (u.host === "documents.clicvia.com") return l === "ar" ? f : !f;
    if (AR_SOUS_AR.has(u.host) || (ANNU.has(u.host) && /^\/(?:ar\/)?(?:(?:gouvernorat|metier|chiffres)\/.*)?$/.test(p))) return l === "ar" ? !a : a;
    return false;
  };
  const mal73 = [];
  (function voir(d) {
    for (const n of readdirSync(join(root, d))) {
      if (["node_modules", ".git", "tools", "donnees", "data"].includes(n)) continue;
      const p = d ? d + "/" + n : n;
      if (statSync(join(root, p)).isDirectory()) voir(p);
      else if (n.endsWith(".html")) {
        const h = readFileSync(join(root, p), "utf8"), l = ((h.match(/<html\b[^>]*\blang="([a-z]{2})/) || [])[1] || "fr");
        if (l !== "fr" && l !== "ar") continue;
        for (const m of h.matchAll(/<a\b[^>]*?\shref="(https:\/\/[^"]+)"/g)) if (malLangue(m[1], l, ICI73)) mal73.push(`${p} -> ${m[1]}`);
      }
    }
  })("");
  check(`§ 73 : liens vers nos autres sites dans la langue de la page (${mal73.length} : ${mal73.slice(0, 3).join(" ; ")})`, !mal73.length);
}

// 02/01/2027 : toucher « ع » ou « Cette page en arabe » ramenait au français (le choix n'était pas gardé ; les tests ne regardaient que l'adresse)
{ const J9 = JSDOM, pj = lire("assets/page.js");
  const essai = (choix, clic) => { const w = new J9('<!doctype html><html lang="fr" data-langue-fixe="fr" data-autre-langue="ar/x/" data-racine="" data-site=""><body data-page="x"><header id="entete"></header><p class="autre-langue"><a href="/ar/x/" hreflang="ar">ع</a></p><footer id="pied"></footer></body></html>',
      { url: "https://essai.test/x/", referrer: "https://essai.test/", runScripts: "outside-only" }).window;
    w.allerVers = () => {}; w.matchMedia = w.matchMedia || (() => ({ matches: false, addEventListener() {}, addListener() {} })); w.localStorage.setItem("langue", choix);
    try { w.eval(pj); w.document.dispatchEvent(new w.Event("DOMContentLoaded")); } catch (e) {}
    if (clic) { const a = w.document.querySelector(clic); if (!a) return "pas de lien"; a.addEventListener("click", e => e.preventDefault()); a.dispatchEvent(new w.MouseEvent("click", { bubbles: true, cancelable: true })); w.document.dispatchEvent(new w.Event("DOMContentLoaded")); }
    const r = w.localStorage.getItem("langue"); w.close(); return r; };
  const r = [essai("fr", ".autre-langue a"), essai("fr", ".langue"), essai("ar", "")];
  check("langue : le choix est gardé quand on touche le lien du bas ou le bouton, et une page que l'on quitte ne l'efface pas (" + r.join(", ") + ")", r.every(x => x === "ar")); }
console.log(erreurs ? `\n${erreurs} PROBLÈME(S)` : "\nTOUT PASSE");
process.exit(erreurs ? 1 : 0);

// ---- 25/11/2026 (décision d'Ahmed : amener vers le Pass, PAS DE GRATUITÉ ; modèle Alerte Concours) : « Calculs qui vont ensemble » sous chaque
//      résultat (FR + ar/), ligne « Tous les calculs pendant 24 h : Pass Journée 7 DT », clics comptés en événements GoatCounter
//      /outils-pratiques-tunisie/clic/<nom> (pass-resultat, pass-entete, pass-blocage, pass-note, pass-pied, calcul-lie…)
async function calculsLies() {
  const LIES = { "salaire-net": ["impot-revenu", "credit"], "impot-revenu": ["salaire-net", "retenue-source"], "retenue-source": ["impot-revenu", "auto-entrepreneur"],
    "credit": ["salaire-net", "impot-revenu"], "auto-entrepreneur": ["impot-revenu", "retenue-source"] };
  const bloc = h => (h.match(/<!--calculs-lies-->([\s\S]*?)<!--\/calculs-lies-->/) || [])[1] || "";
  const ko = [];
  for (const [calc, cibles] of Object.entries(LIES)) for (const pref of ["", "ar/"]) {
    const f = `${pref}${calc}/index.html`, h = lire(f), b = bloc(h);
    const liens = [...b.matchAll(/<a href="([^"]+)" data-clic="calcul-lie">/g)].map(m => m[1]);
    const pass = b.match(/<a class="btn-pass-petit" id="lies-pass-btn" href="([^"]+)" data-clic="pass-resultat">/);
    const bonTexte = pref ? /حسابات مرتبطة/.test(b) && /كل الحسابات طيلة/.test(b) && !/Calculs qui vont|Tous les calculs/.test(b)
                          : /Calculs qui vont ensemble/.test(b) && /Tous les calculs pendant 24&nbsp;h :/.test(b) && /Pass Journée 7&nbsp;DT/.test(b) && !/[؀-ۿ]/.test(b);
    const apres = h.indexOf("<!--calculs-lies-->") > h.indexOf('class="carte resultat"') && h.indexOf('class="carte resultat"') > 0;
    if (liens.join() !== cibles.map(c => `../${c}/`).join() || !liens.every(l => existsSync(join(root, pref + calc, l, "index.html"))) || !pass || pass[1] !== "../pass/"
      || !existsSync(join(root, pref + "pass/index.html")) || !bonTexte || !apres || (h.match(/id="calculs-lies"/g) || []).length !== 1) ko.push(f);
    if (/gratuit|offert|essai|مجان/i.test(b)) ko.push(f + " (gratuité)");
  }
  check("« Calculs qui vont ensemble » sous le résultat des 5 calculateurs (FR + ar/) : bons liens (salaire → impôt → retenue, crédit, auto-entrepreneur), ligne « Tous les calculs pendant 24 h : Pass Journée 7 DT » vers pass/ de la même langue, aucune gratuité" + (ko.length ? " — " + ko.join(", ") : ""), !ko.length);
  check("accueil (FR + ar/) : toujours AUCUN lien vers pass/ ni calculs liés (décision d'Ahmed)", !/href="[^"]*pass\//.test(lire("index.html") + lire("ar/index.html")) && !/calculs-lies/.test(lire("index.html") + lire("ar/index.html")));
  async function ouvrir(chemin, { lang = "fr", avant = null } = {}) {
    const ar = versionAr(chemin, lang); chemin = ar;
    const dossier = dirname(join(root, chemin));
    const html = lire(chemin).replace(/<script([^>]*) src="(?!https?:)([^"?]+)(\?[^"]*)?"([^>]*)><\/script>/g, (_, a, src) => `<script>${readFileSync(join(dossier, src), "utf8")}</script>`);
    const fautes = [], vc = new VirtualConsole();
    vc.on("jsdomError", e => { if (!/Not implemented/.test(e.message)) fautes.push(e.message); });
    const dom = new JSDOM(html, { url: `https://outils.clicvia.com/${chemin.replace("index.html", "")}`, runScripts: "dangerously", pretendToBeVisual: true, virtualConsole: vc,
      beforeParse(w) { if (avant) avant(w); } });
    await new Promise(ok => dom.window.addEventListener("load", ok));
    dom.window.fautes = fautes; return dom.window;
  }
  const JOUR = (d => d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0"))(new Date());
  const essai = async (chemin, opts, sel, { gc = true, saisir = null } = {}) => {
    const w = await ouvrir(chemin, opts), comptes = [], erreurs = [];
    w.addEventListener("error", e => erreurs.push(e.message));
    if (gc) w.goatcounter.count = o => comptes.push(o); else delete w.goatcounter.count;
    if (saisir) { const e = w.document.getElementById(saisir[0]); e.value = saisir[1]; e.dispatchEvent(new w.Event("input")); e.dispatchEvent(new w.Event("change")); comptes.length = 0; }
    const a = w.document.querySelector(sel);
    if (a) { a.addEventListener("click", e => e.preventDefault()); a.dispatchEvent(new w.MouseEvent("click", { bubbles: true, cancelable: true })); }
    return { w, a, comptes, erreurs: erreurs.concat(w.fautes) };
  };
  const deja = w => w.localStorage.setItem("opt-calcul-gratuit-v1", JSON.stringify({ jour: JOUR, calc: "autre", debut: Date.now() - 3600000 }));
  for (const [chemin, opts, sel, nom, extra] of [
    ["salaire-net/index.html", {}, "#lies-pass-btn", "pass-resultat"], ["credit/index.html", { lang: "ar" }, "#lies-pass-btn", "pass-resultat"],
    ["salaire-net/index.html", {}, '#calculs-lies a[href="../impot-revenu/"]', "calcul-lie"], ["ar/auto-entrepreneur/index.html", {}, '#calculs-lies a[href="../retenue-source/"]', "calcul-lie"],
    ["impot-revenu/index.html", {}, "#entete a.entete-pass", "pass-entete"], ["retenue-source/index.html", {}, "#pied a[href$=\"pass/\"]", "pass-pied"],
    ["credit/index.html", {}, "#pass-note a.btn-pass-petit", "pass-note"], ["a-propos/index.html", {}, 'a[data-clic="pass-a-propos"]', "pass-a-propos"],
    ["salaire-net/index.html", { avant: deja }, "#pass-bloque-bouton", "pass-blocage", { saisir: ["montant", "3333"] }]]) {
    const r = await essai(chemin, opts, sel, extra);
    const ok = !!r.a && r.comptes.length === 1 && r.comptes[0].path === "/outils-pratiques-tunisie/clic/" + nom && r.comptes[0].event === true && !!r.comptes[0].title && !r.erreurs.length;
    check(`clic compté (faux GoatCounter) ${opts.lang === "ar" ? "ar/" : ""}${chemin} ${sel} → « /outils-pratiques-tunisie/clic/${nom} »` + (nom === "calcul-lie" && r.comptes[0] ? ` (${r.comptes[0].title})` : ""), ok
      && (nom !== "calcul-lie" || /^Calcul lié : [a-z-]+ -> [a-z-]+$/.test(r.comptes[0].title)));
  }
  const s0 = await essai("salaire-net/index.html", {}, "#lies-pass-btn", { gc: false });
  check("sans GoatCounter (bloqué) : aucun compte, aucune erreur", !!s0.a && !s0.comptes.length && !s0.erreurs.length);
  const s1 = await essai("salaire-net/index.html", {}, '#pied a[href$="a-propos/"]');
  check("lien qui ne mène ni au Pass ni à un calcul lié (pied « Comment fonctionne le site ? ») : rien compté", !!s1.a && !s1.comptes.length);
  const s2 = await essai("pass/index.html", {}, '#pied a[href$="pass/"]');
  check("sur la page pass/ elle-même : aucun clic compté", !!s2.a && !s2.comptes.length);
  const futur = new Date(Date.now() + 20 * 3600000).toISOString();
  const wp = await ouvrir("salaire-net/index.html", { avant: w => w.localStorage.setItem("opt-pass-v1", JSON.stringify({ code: "ABCDEF23", fin: futur, verifie: new Date().toISOString() })) });
  check("Pass actif : ligne « Tous les calculs pendant 24 h » cachée, calculs liés toujours là", (wp.passActif && wp.passActif()) ? wp.document.getElementById("lies-pass").hidden === true && !wp.document.getElementById("calculs-lies").hidden : false);
  const w0 = await ouvrir("salaire-net/index.html");
  check("sans Pass : ligne « Tous les calculs pendant 24 h » visible", w0.document.getElementById("lies-pass").hidden === false);
}
