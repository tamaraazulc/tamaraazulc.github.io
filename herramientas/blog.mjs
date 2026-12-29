// Genera el blog estático a partir de blog/_articulos/*.md y blog/_links.json.
// Uso: node herramientas/blog.mjs   (sin dependencias)
import { readFileSync, writeFileSync, readdirSync, mkdirSync, existsSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const RAIZ = join(dirname(fileURLToPath(import.meta.url)), "..");
const SITIO = "https://tamaraazulc.github.io";
const leer = (p) => readFileSync(join(RAIZ, p), "utf8");
const escribir = (p, t) => { mkdirSync(dirname(join(RAIZ, p)), { recursive: true }); writeFileSync(join(RAIZ, p), t); };
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
const MESES = ["enero", "febrero", "marzo", "abril", "mayo", "junio", "julio", "agosto", "septiembre", "octubre", "noviembre", "diciembre"];
const fechaLarga = (f) => { const [a, m, d] = f.split("-").map(Number); return `${d} de ${MESES[m - 1]} de ${a}`; };
const GRUPOS = JSON.parse(leer("blog/_links.json"));
const OBLIGATORIOS = ["titulo", "resumen", "destino", "fecha", "portada", "alt", "links"];

function atributosLink(url) {
  if (/\.tpx\.gr\//.test(url)) return ' target="_blank" rel="noopener sponsored"';
  return /^https?:/.test(url) ? ' target="_blank" rel="noopener"' : "";
}
const enLinea = (t) => esc(t)
  .replace(/\*\*(.+?)\*\*/g, "<b>$1</b>")
  .replace(/\[([^\]]+)\]\(([^)\s]+)\)/g, (_, txt, url) => `<a href="${url}"${atributosLink(url)}>${txt}</a>`);

// Markdown mínimo: párrafos, ## subtítulos, listas con guion, **negrita** y [links](url).
function cuerpo(md) {
  return md.trim().split(/\n{2,}/).map((b) => {
    if (b.startsWith("## ")) return `<h2>${enLinea(b.slice(3))}</h2>`;
    if (b.startsWith("- ")) return `<ul>${b.split("\n").map((l) => `<li>${enLinea(l.slice(2))}</li>`).join("")}</ul>`;
    return `<p>${enLinea(b.replace(/\n/g, " "))}</p>`;
  }).join("\n");
}

function articulo(archivo) {
  const [, cabecera, md] = leer(`blog/_articulos/${archivo}`).match(/^---\n([\s\S]+?)\n---\n([\s\S]+)$/) ?? [];
  if (!cabecera) throw new Error(`${archivo}: falta la cabecera`);
  const a = Object.fromEntries(cabecera.split("\n").map((l) => { const i = l.indexOf(":"); return [l.slice(0, i).trim(), l.slice(i + 1).trim()]; }));
  for (const c of OBLIGATORIOS) if (!a[c]) throw new Error(`${archivo}: falta "${c}"`);
  if (!GRUPOS[a.links]) throw new Error(`${archivo}: el grupo de links "${a.links}" no existe`);
  if (!existsSync(join(RAIZ, "blog/img", a.portada))) throw new Error(`${archivo}: falta la foto ${a.portada}`);
  return { ...a, slug: archivo.replace(/\.md$/, ""), html: cuerpo(md), minutos: Math.max(1, Math.round(md.split(/\s+/).length / 200)) };
}

function pagina({ titulo, descripcion, ruta, imagen, tipo = "website", datos, contenido }) {
  return `<!DOCTYPE html>
<html lang="es">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(titulo)}</title>
<meta name="description" content="${esc(descripcion)}">
<link rel="canonical" href="${SITIO}${ruta}">
<meta property="og:title" content="${esc(titulo)}">
<meta property="og:description" content="${esc(descripcion)}">
<meta property="og:image" content="${SITIO}${imagen}">
<meta property="og:url" content="${SITIO}${ruta}">
<meta property="og:type" content="${tipo}">
<meta name="twitter:card" content="summary_large_image">
<link rel="alternate" type="application/rss+xml" title="Blog de Tamara Azul" href="/blog/rss.xml">
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="https://fonts.googleapis.com/css2?family=Instrument+Serif:ital@0;1&family=Figtree:wght@400;500;600;700&display=swap" rel="stylesheet">
<link rel="stylesheet" href="/blog/blog.css">
${datos ? `<script type="application/ld+json">${JSON.stringify(datos).replace(/</g, "\\u003c")}</script>\n` : ""}</head>
<body>
<header class="top"><a class="marca" href="/">Tamara Azul</a><nav aria-label="Principal"><a href="/blog/">Blog</a><a href="/blog/sobre-mi/">Sobre mí</a><a href="/">Links</a></nav></header>
<main>
${contenido}
</main>
<footer class="pie"><span>© 2026 Tamara Azul</span><a href="https://www.instagram.com/tamaraazulc/" target="_blank" rel="noopener">Instagram</a><a href="https://www.tiktok.com/@tamara.azul" target="_blank" rel="noopener">TikTok</a><a href="https://www.youtube.com/@TamaraAzulC" target="_blank" rel="noopener">YouTube</a><a href="/blog/rss.xml">RSS</a><a href="/blog/aviso/">Afiliados y privacidad</a></footer>
</body>
</html>
`;
}

const tarjeta = (a) => `<a class="tarjeta" href="/blog/${a.slug}/"><img src="/blog/img/${a.portada}" alt="${esc(a.alt)}" width="360" height="640" loading="lazy"><span class="destino">${esc(a.destino)}</span><h3>${esc(a.titulo)}</h3></a>`;

const cajaLinks = (g) => `<section class="caja"><h2>${esc(g.titulo)}</h2><ul>${g.links.map(([n, d, u]) => `<li><a href="${esc(u)}"${atributosLink(u)}><b>${esc(n)}</b><span>${esc(d)}</span></a></li>`).join("")}</ul><p>Algunos links son de afiliado: si comprás por acá, recibo una pequeña comisión y a vos no te cuesta nada extra.</p></section>`;

const articulos = readdirSync(join(RAIZ, "blog/_articulos")).filter((f) => f.endsWith(".md")).map(articulo)
  .sort((a, b) => b.fecha.localeCompare(a.fecha) || (b.video_fecha ?? "").localeCompare(a.video_fecha ?? ""));

for (const a of articulos) {
  const otros = articulos.filter((o) => o !== a).sort((x, y) => (y.destino === a.destino) - (x.destino === a.destino)).slice(0, 3);
  const video = a.video ? `<a class="video" href="https://www.youtube.com/shorts/${a.video}" target="_blank" rel="noopener"><img src="/blog/img/${a.portada}" alt="${esc(a.alt)}" width="360" height="640"><span>▶ Ver el video</span></a>` : "";
  const origen = a.video_fecha ? ` · Video del ${fechaLarga(a.video_fecha)}` : "";
  escribir(`blog/${a.slug}/index.html`, pagina({
    titulo: `${a.titulo} · Tamara Azul`, descripcion: a.resumen, ruta: `/blog/${a.slug}/`, imagen: `/blog/img/${a.portada}`, tipo: "article",
    datos: { "@context": "https://schema.org", "@type": "BlogPosting", headline: a.titulo, description: a.resumen, datePublished: a.fecha, dateModified: a.actualizado ?? a.fecha, inLanguage: "es", image: `${SITIO}/blog/img/${a.portada}`, mainEntityOfPage: `${SITIO}/blog/${a.slug}/`, author: { "@type": "Person", name: "Tamara Azul", url: `${SITIO}/blog/sobre-mi/` } },
    contenido: `<article class="nota">
<div class="cab"><p class="destino">${esc(a.destino)}</p><h1>${esc(a.titulo)}</h1><p class="bajada">${esc(a.resumen)}</p><p class="meta">Por Tamara Azul · ${fechaLarga(a.actualizado ?? a.fecha)} · ${a.minutos} min de lectura${origen}</p></div>
${video}
<div class="texto">
${a.html}
${cajaLinks(GRUPOS[a.links])}
</div>
</article>
<section class="mas"><h2>Seguí leyendo</h2><div class="grilla">${otros.map(tarjeta).join("")}</div></section>`,
  }));
}

// La tarjeta grande necesita una foto en buena calidad: usa el artículo más nuevo que tenga foto_grande.
const primero = articulos.find((a) => a.foto_grande) ?? articulos[0];
const resto = articulos.filter((a) => a !== primero);
escribir("blog/index.html", pagina({
  titulo: "Blog de viajes de Tamara Azul", descripcion: "Lo que viví, lo que gasté y lo que haría distinto. Viajes y vida en Río, contados por Tamara Azul.", ruta: "/blog/", imagen: "/og.jpg",
  contenido: `<section class="intro"><h1>El blog</h1><p>Lo que viví, lo que gasté y lo que haría distinto.</p></section>
<a class="principal" href="/blog/${primero.slug}/"><img src="${primero.foto_grande ?? `/blog/img/${primero.portada}`}" alt=""><div><span class="destino">${esc(primero.destino)}</span><h2>${esc(primero.titulo)}</h2><p>${esc(primero.resumen)}</p><span class="leer">Leer →</span></div></a>
<section class="mas"><h2>Más historias</h2><div class="grilla">${resto.map(tarjeta).join("")}</div></section>
<a class="guia" href="/roma/"><span class="destino">Guía gratis</span><b>Roma en 3 días</b><span>Mi plan día por día y qué reservar antes →</span></a>`,
}));

escribir("blog/sobre-mi/index.html", pagina({
  titulo: "Sobre mí · Tamara Azul", descripcion: "Soy Tamara, argentina en Río de Janeiro. Viajo, trabajo mientras viajo y lo cuento acá.", ruta: "/blog/sobre-mi/", imagen: "/og.jpg", tipo: "profile",
  contenido: `<article class="nota"><div class="cab"><h1>Soy Tamara</h1><p class="bajada">Argentina, vivo en Río de Janeiro y trabajo mientras viajo.</p></div>
<img class="retrato" src="/tamara.jpg" alt="Tamara en un campo de flores naranjas" width="960" height="1280">
<div class="texto">
<p>Hace un año y medio estaba desempleada, sin saber muy bien qué hacer con mi vida. Conseguí trabajo en una agencia de turismo y ahí empezó todo. Hoy tengo mi propia empresa, <a href="https://www.viajher.com/" target="_blank" rel="noopener">ViajHer</a>, que fundé con mi hermana.</p>
<p>En este blog cuento los viajes como fueron: lo que me gustó, lo que no, cuánto gasté y qué haría distinto. También el día a día en Río.</p>
<h2>Escribime</h2>
<p>Para marcas, hoteles y colaboraciones: <a href="mailto:tamaraazul.contacto@gmail.com">tamaraazul.contacto@gmail.com</a>. Para charlar, estoy en <a href="https://www.instagram.com/tamaraazulc/" target="_blank" rel="noopener">Instagram</a>.</p>
</div></article>`,
}));

escribir("blog/aviso/index.html", pagina({
  titulo: "Afiliados y privacidad · Tamara Azul", descripcion: "Cómo se financia este blog, cómo se escriben los artículos y qué datos se guardan.", ruta: "/blog/aviso/", imagen: "/og.jpg",
  contenido: `<article class="nota"><div class="cab"><h1>Afiliados y privacidad</h1></div><div class="texto">
<h2>Links de afiliado</h2><p>Algunos links de este blog son de afiliado. Si comprás o reservás por ahí, recibo una comisión y a vos no te cuesta nada extra. Que un servicio aparezca en la lista de links no quiere decir que lo haya usado: cuando usé algo, lo cuento en el texto.</p>
<h2>ViajHer</h2><p>ViajHer es la agencia de turismo que fundé con mi hermana. Cuando la menciono, estoy hablando de mi propia empresa.</p>
<h2>Cómo se escriben los artículos</h2><p>Salen de lo que cuento en mis videos y de mis viajes. Uso inteligencia artificial para pasarlos a texto y ordenarlos, y se revisan antes de publicar. Los precios son los que vi en la fecha del video y pueden cambiar.</p>
<h2>Tus datos</h2><p>El blog no usa cookies propias ni herramientas para medir visitas. Las tipografías se cargan desde Google Fonts, que recibe tu dirección IP. Si dejás tu mail en una guía, lo uso solo para mandarte guías de viaje, y podés pedir que lo borre escribiendo a <a href="mailto:tamaraazul.contacto@gmail.com">tamaraazul.contacto@gmail.com</a>.</p>
</div></article>`,
}));

escribir("blog/rss.xml", `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0"><channel><title>Blog de Tamara Azul</title><link>${SITIO}/blog/</link><description>Viajes y vida en Río, contados por Tamara Azul.</description><language>es</language>
${articulos.map((a) => `<item><title>${esc(a.titulo)}</title><link>${SITIO}/blog/${a.slug}/</link><guid>${SITIO}/blog/${a.slug}/</guid><pubDate>${new Date(`${a.fecha}T12:00:00Z`).toUTCString()}</pubDate><description>${esc(a.resumen)}</description></item>`).join("\n")}
</channel></rss>
`);

const urls = ["/", "/roma/", "/blog/", "/blog/sobre-mi/", "/blog/aviso/", ...articulos.map((a) => `/blog/${a.slug}/`)];
escribir("sitemap.xml", `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${urls.map((u) => `<url><loc>${SITIO}${u}</loc></url>`).join("\n")}
</urlset>
`);
escribir("robots.txt", `User-agent: *\nAllow: /\nSitemap: ${SITIO}/sitemap.xml\n`);
console.log(`${articulos.length} artículos generados`);
