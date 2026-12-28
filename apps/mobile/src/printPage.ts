// ADR-326: the parts every printed page is built from, and the front view drawing, following `src/ui/PrintSheet.tsx`
// and `src/ui/Elevation.tsx` in print. Geometry comes from the model only (ADR-004); every text is escaped. No screen
// code.
import { productRoots } from '@furniture-builder/core/design';
import { escapeHtml as e } from '@furniture-builder/core/escapeHtml';
import { boxCentre } from '@furniture-builder/core/geometry';
import { DRAWER_BOX_ROLES, FRONT_ROLES } from '@furniture-builder/core/panelRoles';
import { farInfills } from '@furniture-builder/core/rearView';
import { frontOutline } from '@furniture-builder/core/shape';
import { faceMapping } from '@furniture-builder/core/surface';
import type {
  Design,
  FurnitureModel,
  Material,
  Panel,
  Space,
  SpaceOpening,
} from '@furniture-builder/core/types';
import { getPrintLang, pt } from '@furniture-builder/i18n/print';

const CSS = [
  '@page{size:A4 portrait;margin:12mm}',
  'body{font:10pt sans-serif;color:#000;margin:0;-webkit-print-color-adjust:exact;print-color-adjust:exact}',
  'h1{font-size:16pt;margin:0 0 2mm}p{margin:0 0 1mm}',
  'h2{font-size:12pt;margin:0 0 2mm;border-bottom:1px solid #000;padding-bottom:1mm}',
  'h3{font-size:10pt;margin:0 0 1mm}section{margin-top:5mm}',
  '.note{font-size:8.5pt;color:#333;margin:1mm 0 2mm}',
  'table{width:100%;border-collapse:collapse;margin-bottom:3mm;font-size:9pt}',
  'caption{text-align:left;font-weight:600;padding:1mm 0}',
  'th,td{border:0.5pt solid #555;padding:1mm 1.5mm;text-align:left;vertical-align:top}',
  'th{background:#eee}td.n{text-align:right}td.drill{font-size:8pt}tr{break-inside:avoid}',
  'ul{margin:0;padding-left:5mm;font-size:9pt}',
  '.front svg{display:block;width:100%;height:95mm}.piece .front svg{height:60mm}',
  '.pic svg{display:block;width:100%;height:auto;max-height:55mm;margin-top:1mm}',
  '.do{font-style:italic;margin-top:1mm}ol{margin:0;padding-left:5mm;font-size:9pt}',
  '.template{break-before:page;page-break-before:always}.template svg{display:block;overflow:hidden}',
  '.plan{break-before:page;page-break-before:always}',
  '.sheet{break-inside:avoid;page-break-inside:avoid;margin-bottom:4mm}.sheet svg{display:block;width:100%;height:auto;max-height:240mm}',
].join('');

export const cell = (text: string | number, kind?: 'n' | 'drill') =>
  `<td${kind ? ` class="${kind}"` : ''}>${e(String(text))}</td>`;
export const table = (head: string[], rows: string[], caption?: string) =>
  `<table>${caption === undefined ? '' : `<caption>${e(caption)}</caption>`}<thead><tr>${head
    .map((h) => `<th>${e(h)}</th>`)
    .join('')}</tr></thead><tbody>${rows.join('')}</tbody></table>`;
export const block = (title: string, body: string, kind = '') =>
  `<section${kind ? ` class="${kind}"` : ''}><h2>${e(title)}</h2>${body}</section>`;
export const note = (text: string) => `<p class="note">${e(text)}</p>`;

export const htmlPage = (title: string, sections: string[]) =>
  `<!doctype html><html lang="${getPrintLang()}"><head><meta charset="utf-8"><title>${e(title)}</title><style>${CSS}</style></head><body>${sections.join('')}</body></html>`;

/** Behind the structure in the front view. */
const BEHIND = new Set<Panel['role']>(['back', 'modesty']);

/** What each space of the piece holds, in the print language (ADR-157, ADR-265), as the web app's drawing says it. */
export function printSpaceLabel(design: Design): (s: SpaceOpening) => string {
  const counts = new Map<string, number>();
  const closed = new Set<string>();
  const walk = (s: Space) => {
    if (s.kind === 'shelves' || s.kind === 'drawers') counts.set(s.id, s.count);
    if (s.kind === 'empty' && s.infill) closed.add(s.id);
    if (s.kind === 'split') s.children.forEach(walk);
  };
  productRoots(design.product).forEach((r) => walk(r.root));
  return (s) => {
    // A closed cell (ADR-293) says so instead of Empty.
    if (closed.has(s.nodeId)) return pt('Panou închis');
    switch (s.kind) {
      case 'empty':
        return pt('Gol');
      case 'shelves':
        return pt('{n|# raft|# rafturi}', { n: counts.get(s.nodeId) ?? 0 });
      case 'drawers':
        return pt('{n|# sertar|# sertare}', { n: counts.get(s.nodeId) ?? 0 });
      case 'hanging':
        return pt('Spațiu de agățat');
      case 'split':
        return '';
    }
  };
}

const LINE = 'stroke="#000" stroke-width="1" vector-effect="non-scaling-stroke"';
const DASH =
  'fill="none" stroke="#555" stroke-width="1" stroke-dasharray="5 4" vector-effect="non-scaling-stroke"';

const points = (p: Panel) =>
  frontOutline(p)
    .map(([x, y]) => `${x},${-y}`)
    .join(' ');

/** A dimension line from (x1, y1) to (x2, y2), level or upright, with end ticks and its size in the middle. */
function dimension(x1: number, y1: number, x2: number, y2: number, label: string, fs: number) {
  const level = y1 === y2;
  const t = fs * 0.4;
  const tick = (x: number, y: number) =>
    level
      ? `<line x1="${x}" y1="${y - t}" x2="${x}" y2="${y + t}" ${LINE}/>`
      : `<line x1="${x - t}" y1="${y}" x2="${x + t}" y2="${y}" ${LINE}/>`;
  const mx = (x1 + x2) / 2;
  const my = (y1 + y2) / 2;
  const w = label.length * fs * 0.62 + fs;
  const turn = level ? '' : ` transform="rotate(-90 ${mx} ${my})"`;
  return `<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" ${LINE}/>${tick(x1, y1)}${tick(x2, y2)}<g${turn}><rect x="${mx - w / 2}" y="${my - fs * 0.7}" width="${w}" height="${fs * 1.4}" fill="#fff"/><text x="${mx}" y="${my + fs * 0.35}" font-size="${fs}" text-anchor="middle">${e(label)}</text></g>`;
}

/**
 * The front view: the back behind, the structure in its board colours, fronts dashed, handles, and the overall width
 * and height as dimension lines. `label` adds what each space holds.
 */
export function frontView(
  model: FurnitureModel,
  materials: Material[],
  label?: (s: SpaceOpening) => string,
): string {
  const { viewBox, body } = frontParts(model, materials, label);
  return `<div class="front"><svg viewBox="${viewBox}">${body}</svg></div>`;
}

/**
 * The front view as a file of its own (ADR-206): board pictures travel inside it; a board whose picture is not on this
 * phone keeps its plain colour.
 */
export function frontViewFile(
  model: FurnitureModel,
  materials: Material[],
  pictures: ReadonlyMap<string, string>,
): string {
  const { viewBox, body } = frontParts(model, materials, undefined, pictures);
  const [, , w, h] = viewBox.split(' ');
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${viewBox}" width="${w}" height="${h}" font-family="sans-serif">${body}</svg>\n`;
}

function frontParts(
  model: FurnitureModel,
  materials: Material[],
  label?: (s: SpaceOpening) => string,
  pictures?: ReadonlyMap<string, string>,
): { viewBox: string; body: string } {
  const b = model.bounds;
  const pad = Math.max(b.w, b.h) * 0.09;
  const fs = Math.max(b.w, b.h) / 26;
  // Only a hex colour reaches the page: anything else could name an outside address (ADR-002).
  const colour = (p: Panel) => {
    const c = materials.find((m) => m.id === p.materialId)?.color;
    return c && /^#[0-9a-f]{3,8}$/i.test(c) ? c : '#ddd';
  };
  // One pattern per board and direction, made only for those drawn.
  const patterns = new Map<string, string>();
  const picture = (p: Panel) => {
    const at = materials.findIndex((m) => m.id === p.materialId);
    const image = materials[at]?.image;
    const url = image && pictures?.get(image.id);
    if (!image || !url) return undefined;
    const turned = faceMapping(p, image, 'x', 'y').u[0] === 0;
    const id = `pic-${at}-${turned ? 1 : 0}`;
    const { tileLength: l, tileWidth: w } = image;
    patterns.set(
      id,
      `<pattern id="${id}" patternUnits="userSpaceOnUse" width="${l}" height="${w}"${turned ? ' patternTransform="rotate(90)"' : ''}><image href="${e(url)}" width="${l}" height="${w}" preserveAspectRatio="none"/></pattern>`,
    );
    return `url(#${id})`;
  };
  const far = farInfills(model, false);
  const polygon = (p: Panel, paint: string) => `<polygon points="${points(p)}" ${paint}/>`;
  const backs = model.panels
    .filter((p) => BEHIND.has(p.role))
    .map((p) => polygon(p, 'fill="#eee"'));
  const structure = model.panels
    .filter(
      (p) =>
        !FRONT_ROLES.has(p.role) &&
        !DRAWER_BOX_ROLES.has(p.role) &&
        !BEHIND.has(p.role) &&
        !far.dashed.includes(p) &&
        !far.hidden.includes(p),
    )
    .map((p) => polygon(p, `fill="${picture(p) ?? colour(p)}" ${LINE}`));
  const behind = far.dashed.map((p) => {
    const at = points(p).split(' ');
    return `${polygon(p, DASH)}<polyline points="${at[0]} ${at[2]}" ${DASH}/><polyline points="${at[1]} ${at[3]}" ${DASH}/>`;
  });
  const fronts = model.panels.filter((p) => FRONT_ROLES.has(p.role));
  const handles = fronts.flatMap((p) => {
    const at = p.handleHoles?.at.map(([u, v]) => [p.box.x + u, -(p.box.y + v)] as const);
    if (!at?.length) return [];
    const [one, two] = at;
    return [
      at.length === 2
        ? `<line x1="${one![0]}" y1="${one![1]}" x2="${two![0]}" y2="${two![1]}" stroke="#000" stroke-width="3" stroke-linecap="round" vector-effect="non-scaling-stroke"/>`
        : `<circle cx="${one![0]}" cy="${one![1]}" r="${Math.max(b.w, b.h) / 160}"/>`,
    ];
  });
  const labels = label
    ? model.spaces
        .filter((s) => s.leaf && s.view !== 'side')
        .map((s) => {
          const size = Math.min(fs, s.box.w / 6);
          const c = boxCentre(s.box);
          // The white edge keeps a door's dashed line from running through the words.
          return `<text x="${c.x}" y="${-(s.box.y + s.box.h) + s.box.h / 2}" font-size="${size}" text-anchor="middle" dominant-baseline="middle" stroke="#fff" stroke-width="${size / 4}" paint-order="stroke">${e(label(s))}</text>`;
        })
    : [];
  const drawn = [
    ...backs,
    ...structure,
    ...behind,
    ...fronts.map((p) => {
      const fill = picture(p);
      return polygon(p, fill ? DASH.replace('fill="none"', `fill="${fill}"`) : DASH);
    }),
    ...handles,
    ...labels,
    dimension(b.x, pad * 0.75, b.x + b.w, pad * 0.75, String(b.w), fs),
    dimension(b.x - pad * 0.55, 0, b.x - pad * 0.55, -(b.y + b.h), String(b.h), fs),
  ];
  const defs = patterns.size ? `<defs>${[...patterns.values()].join('')}</defs>` : '';
  return {
    viewBox: `${b.x - pad} ${-(b.y + b.h) - pad} ${b.w + 2 * pad} ${b.h + 2 * pad * 1.4}`,
    body: defs + drawn.join(''),
  };
}
