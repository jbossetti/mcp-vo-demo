import { App, type McpUiHostContext } from "@modelcontextprotocol/ext-apps";
import type { CallToolResult } from "@modelcontextprotocol/sdk/types.js";
import {
  buildPayment,
  computeTotals,
  MAX_TRAVELERS,
  PAYMENT_DATA_MARKER,
  SEARCH_DATA_MARKER,
  searchPackages,
  TAX_RATE,
  type PaymentData,
  type SearchData,
  type TravelPackage
} from "./catalog";
import "./styles.css";

const STANDALONE_MODE = window.parent === window;
const CARD_GAP = 16;

const rootElement = document.getElementById("app");
if (!(rootElement instanceof HTMLElement)) {
  throw new Error("Missing #app root element");
}
const root: HTMLElement = rootElement;

const formatMoney = new Intl.NumberFormat("es-AR", {
  style: "currency",
  currency: "ARS",
  maximumFractionDigits: 0
});

type View = "connect" | "results" | "checkout" | "paid";

let view: View = "connect";
let data: SearchData | null = null;
let searching = false;
let searchLabel = "";
let selected: TravelPackage | null = null;
let travelers = 2;
let paying = false;
let payment: PaymentData | null = null;
let savedCarouselScroll = 0;

/* ─────────────────────────── utilidades ─────────────────────────── */

function escapeHtml(value: string): string {
  const replacements: Record<string, string> = {
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#39;"
  };
  return value.replace(/[&<>"']/g, (char) => replacements[char] ?? char);
}

function delay(ms: number): Promise<void> {
  return new Promise((resolve) => window.setTimeout(resolve, ms));
}

function firstText(result: CallToolResult): string | undefined {
  return result.content?.find((item) => item.type === "text")?.text;
}

function readResultData<T>(result: CallToolResult, marker: string): T | null {
  const structured = result.structuredContent as T | undefined;
  if (structured) return structured;

  // Fallback de compatibilidad para hosts que aún no reenvían
  // structuredContent a la MCP App.
  for (const item of result.content ?? []) {
    if (item.type !== "text") continue;
    const markerIndex = item.text.indexOf(marker);
    if (markerIndex < 0) continue;

    const json = item.text.slice(markerIndex + marker.length).trim();
    try {
      return JSON.parse(json) as T;
    } catch (error) {
      console.warn(`Could not parse fallback payload for ${marker}`, error);
    }
  }

  return null;
}

function handleHostContextChanged(ctx: McpUiHostContext) {
  if (ctx.safeAreaInsets) {
    root.style.paddingTop = `${ctx.safeAreaInsets.top}px`;
    root.style.paddingRight = `${ctx.safeAreaInsets.right}px`;
    root.style.paddingBottom = `${ctx.safeAreaInsets.bottom}px`;
    root.style.paddingLeft = `${ctx.safeAreaInsets.left}px`;
  }
}

/* ─────────────────────── ilustraciones SVG ──────────────────────── */

type SceneVariant = {
  skyTop: string;
  skyBot: string;
  sun: string;
  glow: string;
  land: string;
  landDark: string;
  water: string;
  waterDeep: string;
  foliage: string;
  sand: string;
  night: boolean;
};

const VARIANTS: SceneVariant[] = [
  // día
  { skyTop: "#c9ecfa", skyBot: "#f2fbff", sun: "#ffd76e", glow: "#fff3c4", land: "#69b9da", landDark: "#1f6890", water: "#63c3e6", waterDeep: "#0094c6", foliage: "#217a63", sand: "#f6e3c0", night: false },
  // atardecer
  { skyTop: "#ffcf96", skyBot: "#fff0da", sun: "#ff8a5c", glow: "#ffddb0", land: "#e09a6e", landDark: "#8f4f38", water: "#efae7d", waterDeep: "#cf6a3f", foliage: "#6b5a3e", sand: "#efcda0", night: false },
  // noche
  { skyTop: "#0f2f4c", skyBot: "#2d5f88", sun: "#f5f9ff", glow: "#8fb6da", land: "#3c7096", landDark: "#152f47", water: "#2e6b96", waterDeep: "#0f3c5e", foliage: "#0f3d35", sand: "#b7a582", night: true },
  // amanecer
  { skyTop: "#ffc9d3", skyBot: "#fff3ef", sun: "#ffb45f", glow: "#ffe2c6", land: "#82b4cf", landDark: "#3c7093", water: "#8fcbe1", waterDeep: "#2f88b3", foliage: "#2d6c59", sand: "#f3ddba", night: false },
  // mediodía
  { skyTop: "#9edcf4", skyBot: "#eafaff", sun: "#ffdf7a", glow: "#fff2bb", land: "#4faad2", landDark: "#175a83", water: "#4db8e0", waterDeep: "#0083b2", foliage: "#1a6450", sand: "#f7e6c6", night: false }
];

function scenePrelude(id: string, v: SceneVariant): string {
  const stars = v.night
    ? `<g fill="#e8f2ff">
        <circle cx="60" cy="46" r="2"/><circle cx="150" cy="80" r="1.6"/>
        <circle cx="240" cy="38" r="1.8" opacity=".8"/><circle cx="330" cy="70" r="1.5" opacity=".7"/>
        <circle cx="500" cy="118" r="1.7" opacity=".8"/><circle cx="420" cy="34" r="1.5" opacity=".6"/>
      </g>`
    : "";
  return `<defs>
      <linearGradient id="sky-${id}" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0%" stop-color="${v.skyTop}"/><stop offset="100%" stop-color="${v.skyBot}"/>
      </linearGradient>
      <linearGradient id="agua-${id}" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0%" stop-color="${v.water}"/><stop offset="100%" stop-color="${v.waterDeep}"/>
      </linearGradient>
    </defs>
    <rect width="560" height="320" fill="url(#sky-${id})"/>
    ${stars}`;
}

function sceneSun(v: SceneVariant, cx: number, cy: number): string {
  return `<circle cx="${cx}" cy="${cy}" r="52" fill="${v.glow}" opacity="0.55"/>
    <circle cx="${cx}" cy="${cy}" r="27" fill="${v.sun}"/>`;
}

function mountainScene(id: string, v: SceneVariant): string {
  const pines = [26, 58, 92, 468, 502, 532]
    .map((x, i) => {
      const h = 30 + (i % 3) * 8;
      return `<path d="M${x} 242 L${x + 11} ${242 - h} L${x + 22} 242 Z" fill="${v.foliage}"/>`;
    })
    .join("");

  return `${scenePrelude(id, v)}
    ${sceneSun(v, 452, 78)}
    <path d="M0 196 L86 122 L168 188 L262 104 L352 182 L446 124 L560 198 V246 H0 Z" fill="${v.land}" opacity="0.5"/>
    <path d="M-20 246 L128 118 L268 246 Z" fill="${v.land}"/>
    <path d="M128 118 L164 152 L148 148 L136 162 L118 144 L104 150 Z" fill="#ffffff" opacity="0.95"/>
    <path d="M172 246 L326 92 L488 246 Z" fill="${v.landDark}"/>
    <path d="M326 92 L362 128 L344 122 L330 138 L314 122 L296 126 Z" fill="#ffffff" opacity="0.95"/>
    ${pines}
    <rect y="242" width="560" height="78" fill="url(#agua-${id})"/>
    <ellipse cx="300" cy="268" rx="150" ry="9" fill="#ffffff" opacity="0.22"/>
    <ellipse cx="205" cy="290" rx="90" ry="6" fill="#ffffff" opacity="0.14"/>`;
}

function beachScene(id: string, v: SceneVariant): string {
  const sailColor = v.night ? "#dfe9f2" : "#ffffff";
  return `${scenePrelude(id, v)}
    ${sceneSun(v, 118, 84)}
    <rect y="164" width="560" height="104" fill="url(#agua-${id})"/>
    <path d="M0 188 q22 -7 44 0 t44 0 t44 0 t44 0 t44 0 t44 0 t44 0 t44 0 t44 0 t44 0 t44 0 t44 0 t44 0" stroke="#ffffff" stroke-width="3" fill="none" opacity="0.35"/>
    <path d="M0 216 q22 -6 44 0 t44 0 t44 0 t44 0 t44 0 t44 0 t44 0 t44 0 t44 0 t44 0 t44 0 t44 0 t44 0" stroke="#ffffff" stroke-width="2.5" fill="none" opacity="0.22"/>
    <path d="M212 160 v54" stroke="${v.landDark}" stroke-width="3"/>
    <path d="M216 166 L248 212 H216 Z" fill="${sailColor}"/>
    <path d="M208 174 L188 212 H208 Z" fill="${sailColor}" opacity="0.85"/>
    <path d="M186 214 h54 l-11 13 h-32 Z" fill="${v.landDark}"/>
    <path d="M64 108 q7 -7 14 0 M86 118 q7 -7 14 0" stroke="${v.landDark}" stroke-width="2.5" fill="none" stroke-linecap="round"/>
    <path d="M0 320 V262 Q150 240 300 258 T560 254 V320 Z" fill="${v.sand}"/>
    <path d="M474 262 C466 226 470 198 490 170" stroke="#7a4b2c" stroke-width="11" fill="none" stroke-linecap="round"/>
    <g fill="${v.foliage}">
      <path d="M492 170 C470 148 438 144 414 156 C440 162 468 170 488 182 Z"/>
      <path d="M492 170 C516 150 546 148 560 162 C538 166 514 174 496 184 Z"/>
      <path d="M492 170 C484 142 490 116 508 102 C506 130 502 154 500 172 Z"/>
      <path d="M492 170 C476 176 458 190 452 210 C470 198 486 188 496 182 Z"/>
      <path d="M492 170 C510 178 524 194 528 214 C512 200 498 188 490 182 Z"/>
    </g>
    <circle cx="487" cy="177" r="5" fill="#8a5a34"/>
    <circle cx="497" cy="181" r="5" fill="#77492a"/>`;
}

function cityScene(id: string, v: SceneVariant): string {
  const windowGlow = v.night ? "#ffd58a" : "#ffffff";
  const lampGlow = v.night ? "#ffcf6e" : v.sun;
  return `${scenePrelude(id, v)}
    ${sceneSun(v, 448, 70)}
    <path d="M0 254 V196 H36 V178 H72 V206 H108 V170 H144 V210 H190 V188 H226 V254 Z" fill="${v.land}" opacity="0.55"/>
    <path d="M334 254 V204 H370 V182 H410 V214 H448 V176 H492 V208 H528 V190 H560 V254 Z" fill="${v.land}" opacity="0.55"/>
    <g fill="${windowGlow}" opacity="${v.night ? "0.85" : "0.5"}">
      <rect x="82" y="214" width="7" height="9" rx="1"/><rect x="118" y="184" width="7" height="9" rx="1"/>
      <rect x="152" y="220" width="7" height="9" rx="1"/><rect x="380" y="192" width="7" height="9" rx="1"/>
      <rect x="458" y="188" width="7" height="9" rx="1"/><rect x="500" y="216" width="7" height="9" rx="1"/>
    </g>
    <path d="M300 54 L306 118 L322 196 L348 252 H318 C312 232 288 232 282 252 H252 L278 196 L294 118 Z" fill="${v.landDark}"/>
    <rect x="266" y="192" width="68" height="9" rx="4" fill="${v.landDark}"/>
    <rect x="279" y="140" width="42" height="7" rx="3.5" fill="${v.landDark}"/>
    <path d="M300 54 V34" stroke="${v.landDark}" stroke-width="5" stroke-linecap="round"/>
    <g stroke="${v.landDark}" stroke-width="3">
      <path d="M80 252 V228"/><path d="M520 252 V228"/>
    </g>
    <circle cx="80" cy="223" r="5" fill="${lampGlow}"/>
    <circle cx="520" cy="223" r="5" fill="${lampGlow}"/>
    <rect y="252" width="560" height="16" fill="${v.land}"/>
    <rect y="268" width="560" height="52" fill="url(#agua-${id})"/>
    <ellipse cx="300" cy="288" rx="120" ry="7" fill="#ffffff" opacity="0.2"/>`;
}

function sceneSvg(pkg: TravelPackage, context: string): string {
  const variant = VARIANTS[pkg.variant % VARIANTS.length];
  const id = `${pkg.id}-${context}`;
  const body =
    pkg.scene === "mountain"
      ? mountainScene(id, variant)
      : pkg.scene === "beach"
        ? beachScene(id, variant)
        : cityScene(id, variant);

  return `<svg viewBox="0 0 560 320" preserveAspectRatio="xMidYMid slice" role="img" aria-label="Ilustración de ${escapeHtml(pkg.destination)}">${body}</svg>`;
}

/* ────────────────────────── fragmentos UI ───────────────────────── */

const LOGO_SVG = `<svg class="logo" viewBox="0 0 40 40" aria-hidden="true">
  <rect width="40" height="40" rx="12" fill="#0094c6"/>
  <circle cx="26.5" cy="14.5" r="6.5" fill="#ff6b35"/>
  <path d="M5.5 27c4.5-5.5 10-5.5 14.5 0s10 5.5 14.5 0" stroke="#ffffff" stroke-width="3.4" fill="none" stroke-linecap="round"/>
</svg>`;

const WAVE_SVG = `<svg viewBox="0 0 552 18" preserveAspectRatio="none" aria-hidden="true"><path d="M0 10 Q 23 0 46 10 T 92 10 T 138 10 T 184 10 T 230 10 T 276 10 T 322 10 T 368 10 T 414 10 T 460 10 T 506 10 T 552 10 V18 H0 Z" fill="currentColor"/></svg>`;

const COMPASS_SVG = `<svg viewBox="0 0 64 64" class="empty-art" aria-hidden="true">
  <circle cx="32" cy="32" r="26" fill="#e6f5fb" stroke="#0094c6" stroke-width="3"/>
  <path d="M40 22 L35 35 L24 42 L29 29 Z" fill="#ff6b35"/>
  <circle cx="32" cy="32" r="3" fill="#0b3a52"/>
</svg>`;

const CHECK_SVG = `<svg class="check" viewBox="0 0 72 72" aria-hidden="true">
  <circle class="check-circle" cx="36" cy="36" r="31"/>
  <path class="check-mark" d="M22.5 37.5 L32 47 L50 28"/>
</svg>`;

function starsHtml(stars: number): string {
  return `<span class="stars" aria-label="${stars} estrellas">${"★".repeat(stars)}</span>`;
}

function shellHtml(subtitle: string, content: string): string {
  return `
    <section class="vo-card">
      <header class="vo-header">
        <div class="brand">
          ${LOGO_SVG}
          <p class="brand-name"><strong>VO</strong> Viajes</p>
        </div>
        <span class="demo-pill">Pago simulado</span>
      </header>
      <div class="header-copy">
        <p class="eyebrow">Paquetes de viaje · MCP App</p>
        ${subtitle}
      </div>
      <div class="wave" aria-hidden="true">${WAVE_SVG}</div>
      <div class="vo-body">${content}</div>
      <p class="fine-print">Demo de MCP Apps: la búsqueda y el pago son simulados. El servidor valida paquete y total; no se piden datos de tarjeta ni se procesa dinero real.</p>
    </section>`;
}

function packageCardHtml(pkg: TravelPackage): string {
  const visibleIncludes = pkg.includes.slice(0, 3);
  const extraIncludes = pkg.includes.length - visibleIncludes.length;

  return `
    <article class="pkg-card" aria-label="${escapeHtml(pkg.title)}">
      <div class="pkg-media">
        ${sceneSvg(pkg, "card")}
        <span class="pkg-badge">${escapeHtml(pkg.badge)}</span>
        <span class="pkg-nights">${pkg.nights} noches</span>
      </div>
      <div class="pkg-body">
        <div class="pkg-topline">
          <span class="pkg-dest">${escapeHtml(pkg.destination)} · ${escapeHtml(pkg.country)}</span>
          <span class="pkg-rating" title="${pkg.reviews} opiniones"><span class="star">★</span> ${pkg.rating.toFixed(1)}</span>
        </div>
        <h3>${escapeHtml(pkg.title)}</h3>
        <p class="pkg-hotel">${escapeHtml(pkg.hotel)} ${starsHtml(pkg.stars)}</p>
        <ul class="pkg-includes">
          ${visibleIncludes.map((item) => `<li>✓ ${escapeHtml(item)}</li>`).join("")}
          ${extraIncludes > 0 ? `<li class="more">+${extraIncludes} más</li>` : ""}
        </ul>
        <div class="pkg-footer">
          <div class="pkg-price">
            <span>Salida ${escapeHtml(pkg.departure)}</span>
            <strong>${formatMoney.format(pkg.pricePerPerson)}</strong>
            <span>por persona</span>
          </div>
          <button type="button" class="btn-reservar" data-reservar="${pkg.id}">Reservar</button>
        </div>
      </div>
    </article>`;
}

function resultsContentHtml(): string {
  if (searching) {
    const skeletons = Array.from({ length: 3 })
      .map(
        () => `
          <div class="skeleton-card">
            <div class="sk sk-img"></div>
            <div class="sk sk-line w60"></div>
            <div class="sk sk-line w85"></div>
            <div class="sk sk-line w40"></div>
          </div>`
      )
      .join("");
    return `<div class="skeleton-row" aria-label="Buscando paquetes">${skeletons}</div>`;
  }

  if (!data) {
    return `<div class="loading-state"><div class="spinner" aria-hidden="true"></div><p>Esperando una búsqueda…</p></div>`;
  }

  if (data.packages.length === 0) {
    return `
      <div class="empty-state">
        ${COMPASS_SVG}
        <h2>No encontramos paquetes para «${escapeHtml(data.query)}»</h2>
        <p>Probá con uno de nuestros destinos con salidas confirmadas:</p>
        <div class="dest-chips">
          ${data.availableDestinations
            .map(
              (name) =>
                `<button type="button" class="dest-chip" data-dest="${escapeHtml(name)}">${escapeHtml(name)}</button>`
            )
            .join("")}
        </div>
      </div>`;
  }

  const cards = data.packages.map(packageCardHtml).join("");
  const dots = data.packages
    .map(
      (pkg, index) =>
        `<button type="button" class="dot ${index === 0 ? "active" : ""}" data-index="${index}" aria-label="Ver ${escapeHtml(pkg.title)}"></button>`
    )
    .join("");

  return `
    <div class="carousel">
      <button type="button" class="carousel-nav prev" aria-label="Paquete anterior">‹</button>
      <div class="carousel-track" role="group" aria-roledescription="carrusel" aria-label="Paquetes a ${escapeHtml(data.destination?.name ?? "")}">
        ${cards}
      </div>
      <button type="button" class="carousel-nav next" aria-label="Paquete siguiente">›</button>
    </div>
    <div class="dots" role="tablist" aria-label="Elegir paquete">${dots}</div>`;
}

function resultsSubtitleHtml(): string {
  if (searching) {
    return `<h1>Buscando paquetes…</h1><p class="header-meta">Destino: ${escapeHtml(searchLabel)}</p>`;
  }
  if (!data) {
    return `<h1>Bienvenido a VO Viajes</h1><p class="header-meta">Pedile a tu asistente que busque paquetes hacia un destino.</p>`;
  }
  if (data.packages.length === 0) {
    return `<h1>Sin resultados</h1><p class="header-meta">No hay paquetes para «${escapeHtml(data.query)}» en esta demo.</p>`;
  }
  const dest = data.destination;
  return `
    <h1>${data.packages.length} paquetes a ${escapeHtml(dest?.name ?? "")}</h1>
    <p class="header-meta">${escapeHtml(dest?.country ?? "")} · ${escapeHtml(dest?.tagline ?? "")} Precios por persona en ARS.</p>`;
}

function checkoutContentHtml(pkg: TravelPackage): string {
  const { subtotal, taxes, total } = computeTotals(pkg, travelers);
  const taxLabel = Math.round(TAX_RATE * 100);

  return `
    <section class="checkout">
      <button type="button" class="back-link">← Volver a los paquetes</button>
      <div class="voucher">
        <div class="voucher-media">
          ${sceneSvg(pkg, "voucher")}
          <span class="pkg-badge">${escapeHtml(pkg.badge)}</span>
        </div>
        <div class="voucher-main">
          <p class="eyebrow">Resumen de tu reserva</p>
          <h2>${escapeHtml(pkg.title)}</h2>
          <p class="voucher-sub">${escapeHtml(pkg.destination)}, ${escapeHtml(pkg.country)} · ${escapeHtml(pkg.hotel)} ${starsHtml(pkg.stars)}</p>
          <div class="voucher-grid">
            <div><span class="label">Salida</span><strong>${escapeHtml(pkg.departure)}</strong></div>
            <div><span class="label">Noches</span><strong>${pkg.nights}</strong></div>
            <div><span class="label">Calificación</span><strong><span class="star">★</span> ${pkg.rating.toFixed(1)} (${pkg.reviews})</strong></div>
          </div>
          <div class="voucher-includes">
            ${pkg.includes.map((item) => `<span>✓ ${escapeHtml(item)}</span>`).join("")}
          </div>
          <div class="travelers-row">
            <span class="label">Viajeros</span>
            <div class="stepper">
              <button type="button" data-step="-1" aria-label="Quitar viajero">−</button>
              <strong aria-live="polite">${travelers}</strong>
              <button type="button" data-step="1" aria-label="Agregar viajero">+</button>
            </div>
          </div>
        </div>
        <div class="voucher-tear" aria-hidden="true"></div>
        <div class="voucher-totals">
          <div class="line"><span>${formatMoney.format(pkg.pricePerPerson)} × ${travelers} viajero${travelers > 1 ? "s" : ""}</span><span>${formatMoney.format(subtotal)}</span></div>
          <div class="line"><span>Impuestos y tasas (${taxLabel}%)</span><span>${formatMoney.format(taxes)}</span></div>
          <div class="line total"><span>Total</span><strong>${formatMoney.format(total)}</strong></div>
          <button type="button" class="btn-pagar" ${paying ? "disabled" : ""}>${paying ? "Procesando pago…" : `Pagar ${formatMoney.format(total)}`}</button>
          <p class="secure-note">Pago de demostración validado por el servidor MCP. No se procesa dinero real.</p>
        </div>
      </div>
    </section>`;
}

function confettiHtml(): string {
  const colors = ["#0094c6", "#ff6b35", "#ffd76e", "#7fd0ec"];
  let pieces = "";
  for (let i = 0; i < 16; i += 1) {
    const left = 4 + Math.random() * 92;
    const delaySeconds = Math.random() * 0.5;
    const duration = 1.3 + Math.random() * 0.9;
    const rotate = Math.floor(Math.random() * 360);
    pieces += `<i style="left:${left.toFixed(1)}%;background:${colors[i % colors.length]};animation-delay:${delaySeconds.toFixed(2)}s;animation-duration:${duration.toFixed(2)}s;transform:rotate(${rotate}deg)"></i>`;
  }
  return `<div class="confetti" aria-hidden="true">${pieces}</div>`;
}

function paidContentHtml(order: PaymentData): string {
  return `
    <section class="paid">
      ${confettiHtml()}
      <div class="paid-icon">${CHECK_SVG}</div>
      <h2>¡Pago realizado!</h2>
      <p class="paid-msg">${escapeHtml(order.message)}</p>
      <div class="order-pill">Orden <strong>${escapeHtml(order.orderId)}</strong></div>
      <dl class="paid-summary">
        <div><dt>Paquete</dt><dd>${escapeHtml(order.packageTitle)}</dd></div>
        <div><dt>Destino</dt><dd>${escapeHtml(order.destination)}</dd></div>
        <div><dt>Hotel</dt><dd>${escapeHtml(order.hotel)}</dd></div>
        <div><dt>Salida</dt><dd>${escapeHtml(order.departure)} · ${order.nights} noches</dd></div>
        <div><dt>Viajeros</dt><dd>${order.travelers}</dd></div>
        <div><dt>Total pagado</dt><dd class="total">${formatMoney.format(order.total)}</dd></div>
      </dl>
      <button type="button" class="btn-volver">Volver a los paquetes</button>
    </section>`;
}

/* ────────────────────────── render + eventos ────────────────────── */

function render() {
  if (view === "checkout" && selected) {
    root.innerHTML = shellHtml(
      `<h1>Confirmá tu reserva</h1><p class="header-meta">${escapeHtml(selected.title)} · ${escapeHtml(selected.destination)}, ${escapeHtml(selected.country)}</p>`,
      checkoutContentHtml(selected)
    );
    bindCheckoutEvents();
    return;
  }

  if (view === "paid" && payment) {
    root.innerHTML = shellHtml(
      `<h1>Reserva confirmada</h1><p class="header-meta">Guardá el número de orden para la demo.</p>`,
      paidContentHtml(payment)
    );
    bindPaidEvents();
    return;
  }

  root.innerHTML = shellHtml(resultsSubtitleHtml(), resultsContentHtml());
  bindResultsEvents();
}

function updateDots(track: HTMLElement, dots: HTMLButtonElement[]) {
  const card = track.querySelector<HTMLElement>(".pkg-card");
  if (!card) return;
  const step = card.offsetWidth + CARD_GAP;
  const index = Math.max(0, Math.min(dots.length - 1, Math.round(track.scrollLeft / step)));
  dots.forEach((dot, dotIndex) => dot.classList.toggle("active", dotIndex === index));
}

function bindResultsEvents() {
  const track = root.querySelector<HTMLElement>(".carousel-track");
  const dots = Array.from(root.querySelectorAll<HTMLButtonElement>(".dot"));

  if (track) {
    if (savedCarouselScroll > 0) {
      track.scrollLeft = savedCarouselScroll;
      savedCarouselScroll = 0;
    }
    updateDots(track, dots);

    const step = () => {
      const card = track.querySelector<HTMLElement>(".pkg-card");
      return card ? card.offsetWidth + CARD_GAP : 320;
    };

    root
      .querySelector<HTMLButtonElement>(".carousel-nav.prev")
      ?.addEventListener("click", () => track.scrollBy({ left: -step(), behavior: "smooth" }));
    root
      .querySelector<HTMLButtonElement>(".carousel-nav.next")
      ?.addEventListener("click", () => track.scrollBy({ left: step(), behavior: "smooth" }));

    track.addEventListener("scroll", () => updateDots(track, dots), { passive: true });

    dots.forEach((dot) => {
      dot.addEventListener("click", () => {
        const index = Number(dot.dataset.index ?? "0");
        track.scrollTo({ left: index * step(), behavior: "smooth" });
      });
    });

    root.querySelectorAll<HTMLButtonElement>("[data-reservar]").forEach((button) => {
      button.addEventListener("click", () => {
        const pkg = data?.packages.find((item) => item.id === button.dataset.reservar);
        if (!pkg) return;
        savedCarouselScroll = track.scrollLeft;
        selected = pkg;
        travelers = 2;
        view = "checkout";
        render();
      });
    });
  }

  root.querySelectorAll<HTMLButtonElement>(".dest-chip").forEach((chip) => {
    chip.addEventListener("click", () => {
      const destination = chip.dataset.dest;
      if (destination) void doSearch(destination);
    });
  });
}

function bindCheckoutEvents() {
  root.querySelector<HTMLButtonElement>(".back-link")?.addEventListener("click", () => {
    view = "results";
    selected = null;
    render();
  });

  root.querySelectorAll<HTMLButtonElement>("[data-step]").forEach((button) => {
    button.addEventListener("click", () => {
      const delta = Number(button.dataset.step ?? "0");
      travelers = Math.max(1, Math.min(MAX_TRAVELERS, travelers + delta));
      render();
    });
  });

  root.querySelector<HTMLButtonElement>(".btn-pagar")?.addEventListener("click", () => {
    void handlePay();
  });
}

function bindPaidEvents() {
  root.querySelector<HTMLButtonElement>(".btn-volver")?.addEventListener("click", () => {
    payment = null;
    selected = null;
    view = "results";
    render();
  });
}

/* ─────────────────────────── acciones ───────────────────────────── */

function applySearchData(result: SearchData) {
  data = result;
  searching = false;
  selected = null;
  payment = null;
  savedCarouselScroll = 0;
  view = "results";
  render();
}

async function doSearch(query: string) {
  searching = true;
  searchLabel = query;
  view = "results";
  render();

  try {
    if (STANDALONE_MODE) {
      await delay(600);
      applySearchData(searchPackages(query));
      return;
    }

    const result = await app.callServerTool({
      name: "buscar-paquetes",
      arguments: { destino: query }
    });
    if (result.isError) {
      throw new Error(firstText(result) ?? "No se pudo buscar paquetes.");
    }

    const found = readResultData<SearchData>(result, SEARCH_DATA_MARKER);
    if (!found) throw new Error("El servidor no devolvió resultados.");
    applySearchData(found);
  } catch (error) {
    searching = false;
    showError(error instanceof Error ? error.message : "Error inesperado");
    render();
  }
}

async function handlePay() {
  if (!selected || paying) return;
  paying = true;
  render();

  try {
    let order: PaymentData | null;

    if (STANDALONE_MODE) {
      await delay(750);
      order = buildPayment(
        selected.id,
        travelers,
        `PREVIEW-${Math.random().toString(16).slice(2, 8).toUpperCase()}`
      );
    } else {
      const result = await app.callServerTool({
        name: "pagar-paquete-demo",
        arguments: { packageId: selected.id, travelers }
      });
      if (result.isError) {
        throw new Error(firstText(result) ?? "No se pudo procesar el pago.");
      }
      order = readResultData<PaymentData>(result, PAYMENT_DATA_MARKER);
    }

    if (!order) throw new Error("El servidor no devolvió la confirmación del pago.");

    payment = order;
    paying = false;
    view = "paid";
    render();
  } catch (error) {
    paying = false;
    showError(error instanceof Error ? error.message : "Error inesperado");
    render();
  }
}

function showError(message: string) {
  const toast = document.createElement("div");
  toast.className = "error-toast";
  toast.textContent = message;
  document.body.appendChild(toast);
  window.setTimeout(() => toast.remove(), 4500);
}

/* ────────────────────────── conexión MCP ────────────────────────── */

const app = new App({
  name: "VO Viajes",
  version: "1.1.0"
});

app.ontoolinput = (input) => {
  const args = (input as { arguments?: Record<string, unknown> } | undefined)?.arguments;
  const destino = typeof args?.destino === "string" ? args.destino : "";
  if (destino) {
    searching = true;
    searchLabel = destino;
    view = "results";
    render();
  }
};

app.ontoolresult = (result) => {
  const found = readResultData<SearchData>(result, SEARCH_DATA_MARKER);
  if (found) applySearchData(found);
};

app.ontoolcancelled = (params) => {
  searching = false;
  showError(params.reason ?? "La llamada al tool fue cancelada.");
  render();
};

app.onerror = (error) => {
  console.error(error);
  showError("Se produjo un error de comunicación con el host MCP.");
};

app.onhostcontextchanged = handleHostContextChanged;

if (STANDALONE_MODE) {
  document.body.classList.add("standalone");
  applySearchData(searchPackages("Bariloche"));
} else {
  app.connect().then(() => {
    const context = app.getHostContext();
    if (context) handleHostContextChanged(context);
  });
}
