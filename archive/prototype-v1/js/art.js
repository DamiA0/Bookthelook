// Procedural illustrations of each hairstyle, seen from behind.
// Each call returns an SVG string; artURL() wraps it as a data: URI.

const cache = new Map();

function rng(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function shade(hex, amt) {
  const n = parseInt(hex.slice(1), 16);
  const f = (v) => Math.max(0, Math.min(255, Math.round(amt < 0 ? v * (1 + amt) : v + (255 - v) * amt)));
  const r = f(n >> 16), g = f((n >> 8) & 255), b = f(n & 255);
  return '#' + ((1 << 24) | (r << 16) | (g << 8) | b).toString(16).slice(1);
}

const BGS = [
  ['#f3ddd6', '#e4bfb3'], ['#e6dcee', '#cdbcdd'], ['#efe0c9', '#dcc29e'],
  ['#e9c3ae', '#d39c80'], ['#dfe2ea', '#bfc6d6'], ['#4a2636', '#2c1520'],
  ['#f1e6dc', '#e2cdb9'], ['#ead2a4', '#d4ad6a'],
];
const SKIN = ['#8a5636', '#6e4128', '#a26b45', '#5a3421', '#b57d52'];
const HAIR_NATURAL = ['#1b1210', '#2a1a14', '#3a241a'];
const HAIR_BRAID = ['#151010', '#2b1a14', '#4a1f24', '#6b3b22', '#1b1210', '#3b2418'];
const ACCENT = ['#c89b45', '#b98a3a', '#d8b56a'];
const TOPS = ['#f7f3ef', '#1d1714', '#7a2e3a', '#c7a57a', '#3e4a5c'];

const HX = 200, HY = 205, RX = 105, RY = 118;
const headTop = (x) => HY - RY * Math.sqrt(Math.max(0, 1 - ((x - HX) / RX) ** 2));

function bez(p0, p1, p2, p3, n = 28) {
  const pts = [];
  for (let i = 0; i <= n; i++) {
    const t = i / n, u = 1 - t;
    pts.push([
      u * u * u * p0[0] + 3 * u * u * t * p1[0] + 3 * u * t * t * p2[0] + t * t * t * p3[0],
      u * u * u * p0[1] + 3 * u * u * t * p1[1] + 3 * u * t * t * p2[1] + t * t * t * p3[1],
    ]);
  }
  return pts;
}

const poly = (pts) => 'M' + pts.map((p) => p[0].toFixed(1) + ' ' + p[1].toFixed(1)).join('L');

// Tapered filled ribbon along a polyline.
function ribbon(pts, w0, w1, fill, extra = '') {
  const left = [], right = [];
  for (let i = 0; i < pts.length; i++) {
    const a = pts[Math.max(0, i - 1)], b = pts[Math.min(pts.length - 1, i + 1)];
    let dx = b[0] - a[0], dy = b[1] - a[1];
    const len = Math.hypot(dx, dy) || 1;
    dx /= len; dy /= len;
    const w = (w0 + (w1 - w0) * (i / (pts.length - 1))) / 2;
    left.push([pts[i][0] - dy * w, pts[i][1] + dx * w]);
    right.push([pts[i][0] + dy * w, pts[i][1] - dx * w]);
  }
  return `<path d="${poly(left.concat(right.reverse()))}Z" fill="${fill}" ${extra}/>`;
}

function hairCols(base) {
  return { dark: base, mid: shade(base, 0.22), hi: shade(base, 0.5) };
}

function braid(pts, w0, w1, c) {
  const a = (w0 + w1) / 2;
  const d = poly(pts);
  return ribbon(pts, w0, w1, c.dark) +
    `<path d="${d}" fill="none" stroke="${c.mid}" stroke-width="${(a * 0.6).toFixed(1)}" stroke-linecap="round" stroke-dasharray="${(a * 0.32).toFixed(1)} ${(a * 0.5).toFixed(1)}"/>` +
    `<path d="${d}" fill="none" stroke="${c.hi}" stroke-width="${(a * 0.16).toFixed(1)}" stroke-linecap="round" stroke-dasharray="${(a * 0.1).toFixed(1)} ${(a * 0.72).toFixed(1)}" opacity=".55"/>`;
}

function twist(pts, w, c, offset = 0) {
  const d = poly(pts);
  return `<path d="${d}" fill="none" stroke="${c.dark}" stroke-width="${w}" stroke-linecap="round"/>` +
    `<path d="${d}" fill="none" stroke="${c.mid}" stroke-width="${(w * 0.8).toFixed(1)}" stroke-dasharray="${(w * 0.95).toFixed(1)} ${(w * 0.55).toFixed(1)}" stroke-dashoffset="${offset}"/>` +
    `<path d="${d}" fill="none" stroke="${c.hi}" stroke-width="${(w * 0.2).toFixed(1)}" stroke-linecap="round" stroke-dasharray="${(w * 0.5).toFixed(1)} ${(w * 1).toFixed(1)}" stroke-dashoffset="${offset}" opacity=".5"/>`;
}

function loc(pts, w, c, r) {
  const d = poly(pts);
  const dash = `${(w * (0.3 + r() * 0.3)).toFixed(1)} ${(w * 0.25).toFixed(1)} ${(w * 0.6).toFixed(1)} ${(w * 0.2).toFixed(1)}`;
  return ribbon(pts, w * 0.92, w * 0.8, c.dark) +
    `<path d="${d}" fill="none" stroke="${c.mid}" stroke-width="${(w * 0.6).toFixed(1)}" stroke-linecap="round" stroke-dasharray="${dash}" opacity=".7"/>` +
    `<path d="${d}" fill="none" stroke="${c.hi}" stroke-width="${(w * 0.12).toFixed(1)}" stroke-dasharray="${(w * 0.4).toFixed(1)} ${(w * 0.9).toFixed(1)}" opacity=".35"/>`;
}

// A strand falling from a root on the head down over the back.
function strand(r, x, y, endY, spread = 1.3, wave = 0) {
  const ex = HX + (x - HX) * spread + (r() - 0.5) * 14;
  const pts = bez([x, y], [x + (x - HX) * 0.25, y + 60], [ex, endY - 120], [ex + (r() - 0.5) * 8, endY], 30);
  if (wave) pts.forEach((p, i) => { p[0] += Math.sin(i * 0.9 + x) * wave * Math.min(1, i / 6); });
  return pts;
}

function bead(x, y, col) {
  return `<rect x="${(x - 4).toFixed(1)}" y="${(y - 6).toFixed(1)}" width="8" height="12" rx="3" fill="${col}"/><rect x="${(x - 2.6).toFixed(1)}" y="${(y - 5).toFixed(1)}" width="2" height="10" rx="1" fill="#fff" opacity=".35"/>`;
}

function curl(x, y, s, col) {
  return `<path d="M${x} ${y}c${s} -${s} ${s * 2} 0 ${s} ${s}s-${s * 1.6} 0 -${s * 0.6} -${s * 1.4}" fill="none" stroke="${col}" stroke-width="2" stroke-linecap="round"/>`;
}

function body(r, skin, top) {
  const sk2 = shade(skin, -0.18);
  return `
  <path d="M40 520C52 430 120 400 200 398C280 400 348 430 360 520Z" fill="${skin}"/>
  <path d="M168 300h64v110c-14 10-50 10-64 0Z" fill="${sk2}"/>
  <ellipse cx="200" cy="330" rx="38" ry="14" fill="${shade(skin, -0.32)}" opacity=".5"/>
  <path d="M30 520C44 452 98 430 150 424C170 440 230 440 250 424C302 430 356 452 370 520Z" fill="${top}"/>
  <path d="M150 424C170 440 230 440 250 424" fill="none" stroke="${shade(top, -0.15)}" stroke-width="3"/>
  <ellipse cx="96" cy="216" rx="12" ry="22" fill="${skin}"/><ellipse cx="304" cy="216" rx="12" ry="22" fill="${skin}"/>`;
}

function frame(r, inner, opts = {}) {
  const bg = opts.bg || BGS[Math.floor(r() * BGS.length)];
  const id = 'g' + Math.floor(r() * 1e9).toString(36);
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 500" preserveAspectRatio="xMidYMid slice">
  <defs><linearGradient id="${id}" x1="0" y1="0" x2="0.4" y2="1"><stop offset="0" stop-color="${bg[0]}"/><stop offset="1" stop-color="${bg[1]}"/></linearGradient>
  <clipPath id="${id}h"><ellipse cx="${HX}" cy="${HY}" rx="${RX + 2}" ry="${RY + 2}"/></clipPath></defs>
  <rect width="400" height="500" fill="url(#${id})"/>
  <circle cx="${300 + r() * 60}" cy="${70 + r() * 40}" r="${90 + r() * 40}" fill="#fff" opacity=".12"/>
  ${inner.replaceAll('CLIP', `url(#${id}h)`)}
</svg>`;
}

function cornrowRows(r, n, c, opts = {}) {
  let out = '';
  for (let i = 0; i < n; i++) {
    const t = -1 + (2 * (i + 0.5)) / n;
    const x0 = HX + t * 96;
    const y0 = headTop(x0) - 6;
    const x1 = HX + t * (opts.nape || 46);
    const bendL = opts.zig ? Math.sin(i * 1.3) * 30 : 0;
    const pts = bez([x0, y0], [HX + t * 118 + bendL, y0 + 80], [HX + t * 84 - bendL, 268], [x1, 322], 34);
    const w = ((2 * 96) / n) * 0.8;
    out += braid(pts, opts.taper ? w * 0.35 : w, w, c);
    if (opts.stitch) {
      out += `<path d="${poly(pts)}" fill="none" stroke="${opts.scalp}" stroke-width="${(w * 1.05).toFixed(1)}" stroke-dasharray="1.6 ${(w * 0.85).toFixed(1)}"/>`;
    }
  }
  return out;
}

const STYLES = {
  cornrows(r, p) {
    const c = hairCols(p.natural);
    return `<g clip-path="CLIP"><ellipse cx="${HX}" cy="${HY}" rx="${RX}" ry="${RY}" fill="${p.scalp}"/>${cornrowRows(r, 9 + Math.floor(r() * 3), c)}</g>`;
  },
  stitch(r, p) {
    const c = hairCols(p.natural);
    return `<g clip-path="CLIP"><ellipse cx="${HX}" cy="${HY}" rx="${RX}" ry="${RY}" fill="${p.scalp}"/>${cornrowRows(r, 7 + Math.floor(r() * 2), c, { stitch: true, scalp: p.scalp })}</g>`;
  },
  feedin(r, p) {
    const c = hairCols(p.braid);
    return `<g clip-path="CLIP"><ellipse cx="${HX}" cy="${HY}" rx="${RX}" ry="${RY}" fill="${p.scalp}"/>${cornrowRows(r, 5 + Math.floor(r() * 2), c, { taper: true, nape: 56 })}</g>`;
  },
  freestyle(r, p) {
    const c = hairCols(p.braid);
    let out = `<g clip-path="CLIP"><ellipse cx="${HX}" cy="${HY}" rx="${RX}" ry="${RY}" fill="${p.scalp}"/>${cornrowRows(r, 8, c, { zig: true, nape: 40 })}</g>`;
    for (let i = 0; i < 8; i++) {
      const x = HX - 40 + i * 11.5;
      const pts = strand(r, x, 316, 470 + r() * 40, 2.2);
      out += braid(pts, 8, 8, c);
      if (p.beads && i % 2 === 0) out += bead(pts[pts.length - 1][0], pts[pts.length - 1][1] - 10, p.accent);
    }
    return out;
  },
  _strands(r, p, o) {
    const c = hairCols(p.braid);
    const ombre = p.ombre ? hairCols(p.ombreTo) : null;
    let out = `<ellipse cx="${HX}" cy="${HY}" rx="${RX}" ry="${RY}" fill="${c.dark}"/>`;
    if (o.grid) {
      out += `<g clip-path="CLIP" stroke="${p.scalp}" stroke-width="1.6" opacity=".9">`;
      for (let y = 100; y < 320; y += o.step) out += `<path d="M90 ${y}H310"/>`;
      for (let x = 95; x < 310; x += o.step) out += `<path d="M${x} 80V330"/>`;
      out += '</g>';
    }
    const len = o.len || (p.short ? 430 : 540);
    for (let y = 110; y <= 300; y += o.step) {
      const half = Math.sqrt(Math.max(0, 1 - ((y - HY) / RY) ** 2)) * RX - 6;
      for (let x = HX - half; x <= HX + half; x += o.step) {
        const pts = strand(r, x + (r() - 0.5) * 3, y, len + r() * 20, 1.35, o.wave);
        const kind = o.kind;
        if (kind === 'twist') out += twist(pts, o.w, c, r() * 10);
        else if (kind === 'loc') {
          if (ombre) {
            const m = Math.floor(pts.length * 0.55);
            out += loc(pts.slice(0, m + 1), o.w, c, r) + loc(pts.slice(m), o.w, ombre, r);
          } else out += loc(pts, o.w, c, r);
        } else {
          const cc = ombre && r() > 0.3 ? ombre : c;
          out += braid(pts, o.root || o.w, o.w, cc);
        }
        if (o.curls) for (let k = 0; k < 3; k++) {
          const q = pts[8 + Math.floor(r() * 20)];
          out += curl(q[0] + (r() - 0.5) * 8, q[1], 4 + r() * 3, shade(c.dark, 0.35));
        }
        if (p.beads && p.short && r() > 0.4) {
          const e = pts[pts.length - 1];
          out += bead(e[0], e[1] - 6, p.accent);
        }
      }
    }
    return out;
  },
  box(r, p) { return STYLES._strands(r, p, { step: 22, w: 9, grid: true }); },
  knotless(r, p) { return STYLES._strands(r, p, { step: 20, w: 8.5, root: 4 }); },
  'knotless-small'(r, p) { return STYLES._strands(r, p, { step: 15, w: 6.2, root: 3 }); },
  boho(r, p) { return STYLES._strands(r, p, { step: 20, w: 8, root: 4, curls: true }); },
  senegalese(r, p) { return STYLES._strands(r, p, { step: 20, w: 9, kind: 'twist' }); },
  passion(r, p) { return STYLES._strands(r, p, { step: 21, w: 11, kind: 'twist', wave: 4, curls: true }); },
  locs(r, p) {
    const c = hairCols(p.natural);
    return `<ellipse cx="${HX}" cy="${HY}" rx="${RX}" ry="${RY}" fill="${p.scalp}"/>` + STYLES._strands(r, { ...p, braid: p.natural, ombre: false }, { step: 24, w: 13, kind: 'loc', len: 460 }).replace(/^<ellipse[^>]*>/, `<ellipse cx="${HX}" cy="${HY}" rx="${RX}" ry="${RY}" fill="${c.dark}"/>`);
  },
  fauxlocs(r, p) { return STYLES._strands(r, p, { step: 22, w: 12, kind: 'loc', wave: 2 }); },
  silkpress(r, p) {
    const c = hairCols(p.natural);
    const len = 440 + r() * 50;
    let out = `<path d="M${HX} 86C140 86 92 130 92 210C92 300 96 ${len - 40} 108 ${len}C150 ${len + 8} 250 ${len + 8} 292 ${len}C304 ${len - 40} 308 300 308 210C308 130 260 86 ${HX} 86Z" fill="${c.dark}"/>`;
    for (let i = 0; i < 26; i++) {
      const x = 104 + i * 7.5 + (r() - 0.5) * 3;
      out += `<path d="M${HX + (x - HX) * 0.5} 100C${x} 160 ${x} 300 ${x + (r() - 0.5) * 6} ${len - 6}" fill="none" stroke="${i % 3 ? c.mid : c.hi}" stroke-width="${i % 3 ? 1.2 : 0.8}" opacity="${0.25 + r() * 0.3}"/>`;
    }
    out += `<path d="M120 190C160 172 240 172 280 190" fill="none" stroke="#fff" stroke-width="16" opacity=".1" stroke-linecap="round"/>`;
    return out;
  },
  curls(r, p) {
    const c = hairCols(p.natural);
    let out = `<ellipse cx="${HX}" cy="196" rx="146" ry="150" fill="${c.dark}"/>`;
    for (let i = 0; i < 150; i++) {
      const a = r() * Math.PI * 2, d = Math.sqrt(r());
      const x = HX + Math.cos(a) * 140 * d, y = 196 + Math.sin(a) * 144 * d;
      out += `<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="${(10 + r() * 14).toFixed(1)}" fill="${r() > 0.5 ? c.dark : c.mid}" opacity=".9"/>`;
    }
    for (let i = 0; i < 70; i++) {
      const a = r() * Math.PI * 2, d = Math.sqrt(r());
      out += curl((HX + Math.cos(a) * 136 * d).toFixed(0), (196 + Math.sin(a) * 140 * d).toFixed(0), 4 + r() * 4, c.hi);
    }
    return out;
  },
};

export function artSVG(style, seed) {
  const key = style + ':' + seed;
  if (cache.has(key)) return cache.get(key);
  const r = rng(seed * 9973 + style.length * 31);
  const skin = SKIN[Math.floor(r() * SKIN.length)];
  const p = {
    skin,
    scalp: shade(skin, -0.25),
    natural: HAIR_NATURAL[Math.floor(r() * HAIR_NATURAL.length)],
    braid: HAIR_BRAID[Math.floor(r() * HAIR_BRAID.length)],
    ombre: r() > 0.65,
    ombreTo: ['#a8743a', '#8b2f2f', '#c08a55'][Math.floor(r() * 3)],
    accent: ACCENT[Math.floor(r() * ACCENT.length)],
    beads: r() > 0.45,
    short: r() > 0.55,
  };
  const top = TOPS[Math.floor(r() * TOPS.length)];
  const fn = STYLES[style] || STYLES.cornrows;
  // Hair that falls over the back is drawn after the body.
  const svg = frame(r, body(r, skin, top) + fn(r, p));
  cache.set(key, svg);
  return svg;
}

export function artURL(style, seed) {
  return 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(artSVG(style, seed));
}
