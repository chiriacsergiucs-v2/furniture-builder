// ADR-326: the cutting sheet for the panel shop as one HTML page, following `src/ui/PrintSheet.tsx` (ADR-020), in the
// print language (ADR-157). Everything comes from the model, the cut list and the sheet layout; every text is escaped.
// No screen code.
import { printPieceName } from '@furniture-builder/core/catalog/printName';
import { areaM2, bandMetersFromRows, hasPinNote } from '@furniture-builder/core/cutlist';
import { sheetOf } from '@furniture-builder/core/design';
import { escapeHtml as e } from '@furniture-builder/core/escapeHtml';
import type { NestJob, NestResult, SheetLayout } from '@furniture-builder/core/nesting';
import {
  boardBandGuideRo,
  boardBandRo,
  drillingRo,
  hardwareRo,
  partRo,
  pinWarningRo,
  printedPartLabel,
  warningText,
} from '@furniture-builder/core/ro';
import { OVERLAP, PAGE, profileTemplates } from '@furniture-builder/core/template';
import {
  getPrintLang,
  PRINT_DATE_LOCALE,
  printBoardName,
  printNumber,
  pt,
} from '@furniture-builder/i18n/print';
import { pieceNamesOf, type OutputData } from './outputData';
import { clipLabel, fitText, textOnColor } from './sheetLayouts';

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
  '.front svg{display:block;width:100%;height:95mm}',
  '.template{break-before:page;page-break-before:always}.template svg{display:block;overflow:hidden}',
  '.plan{break-before:page;page-break-before:always}',
  '.sheet{break-inside:avoid;page-break-inside:avoid;margin-bottom:4mm}.sheet svg{display:block;width:100%;height:auto;max-height:240mm}',
].join('');

const cell = (text: string | number, kind?: 'n' | 'drill') =>
  `<td${kind ? ` class="${kind}"` : ''}>${e(String(text))}</td>`;
const table = (head: string[], rows: string[], caption?: string) =>
  `<table>${caption === undefined ? '' : `<caption>${e(caption)}</caption>`}<thead><tr>${head
    .map((h) => `<th>${e(h)}</th>`)
    .join('')}</tr></thead><tbody>${rows.join('')}</tbody></table>`;
const block = (title: string, body: string, kind = '') =>
  `<section${kind ? ` class="${kind}"` : ''}><h2>${e(title)}</h2>${body}</section>`;
const note = (text: string) => `<p class="note">${e(text)}</p>`;

/** The front view: the model's panels seen from the front, far ones first, with the outer width and height. */
function frontView(data: OutputData): string {
  const b = data.model.bounds;
  const fs = Math.max(b.w, b.h) / 26;
  const pad = fs * 2;
  const panels = [...data.model.panels]
    .sort((p, q) => p.box.z - q.box.z)
    .map((p) => {
      const colour = data.materials.find((m) => m.id === p.materialId)?.color ?? '#ddd';
      return `<rect x="${p.box.x}" y="${-(p.box.y + p.box.h)}" width="${p.box.w}" height="${p.box.h}" fill="${e(colour)}" stroke="#000" stroke-width="1" vector-effect="non-scaling-stroke"/>`;
    })
    .join('');
  const bottom = -b.y + fs * 1.4;
  const left = b.x - fs * 0.6;
  const middle = -(b.y + b.h / 2);
  return `<svg viewBox="${b.x - pad} ${-(b.y + b.h) - pad} ${b.w + 2 * pad} ${b.h + 2 * pad}">${panels}<text x="${b.x + b.w / 2}" y="${bottom}" font-size="${fs}" text-anchor="middle">${b.w}</text><text x="${left}" y="${middle}" font-size="${fs}" text-anchor="middle" transform="rotate(-90 ${left} ${middle})">${b.h}</text></svg>`;
}

/** One sheet of the layout, drawn along its length. */
function sheetSvg(sheet: SheetLayout, colour: string, labelOf: (key: string) => string): string {
  const fs = Math.max(sheet.length, sheet.width) / 26;
  const ink = textOnColor(colour) === 'light' ? '#fff' : '#22272a';
  const u = sheet.usable;
  const parts = sheet.placements
    .map((p) => {
      const dims = `${p.rotated ? p.width : p.length}×${p.rotated ? p.length : p.width}`;
      const big = p.length > fs * 4.2 && p.width > fs * 1.6;
      const fit = fitText(dims, p.length, p.width, fs);
      const size = big ? fs : fit.size;
      const cx = p.x + p.length / 2;
      const cy = p.y + p.width / 2;
      const turn = !big && fit.turn ? ` transform="rotate(-90 ${cx} ${cy})"` : '';
      const name = big && p.width > fs * 3 ? clipLabel(labelOf(p.key), p.length, fs * 0.8) : '';
      return `<rect x="${p.x}" y="${p.y}" width="${p.length}" height="${p.width}" fill="${e(colour)}" stroke="#000" stroke-width="1" vector-effect="non-scaling-stroke"/><text x="${cx}" y="${big ? cy - fs * 0.3 : cy + size * 0.35}" font-size="${size}" text-anchor="middle" fill="${ink}"${turn}>${e(dims)}</text>${name ? `<text x="${cx}" y="${cy + fs}" font-size="${fs * 0.8}" text-anchor="middle" fill="${ink}">${e(name)}</text>` : ''}`;
    })
    .join('');
  return `<svg viewBox="0 0 ${sheet.length} ${sheet.width}"><rect width="${sheet.length}" height="${sheet.width}" fill="#fff" stroke="#000" stroke-width="1" vector-effect="non-scaling-stroke"/><rect x="${u.x}" y="${u.y}" width="${u.length}" height="${u.width}" fill="none" stroke="#777" stroke-width="0.5" stroke-dasharray="4 3" vector-effect="non-scaling-stroke"/>${parts}</svg>`;
}

/** Full-size templates of shaped parts (ADR-040), one tile per page, in millimetres. */
function templatesBlock(data: OutputData): string {
  const templates = profileTemplates(data.model.panels);
  if (!templates.length) return '';
  const mm = pt('mm');
  const path = (points: readonly (readonly [number, number])[]) =>
    `<polygon points="${points.map(([x, y]) => `${x},${y}`).join(' ')}" fill="none" stroke="#000" stroke-width="0.5"/>`;
  const list = table(
    [
      pt('Piesă'),
      pt('Buc.'),
      pt('Semifabricat'),
      pt('Puncte (mm, de la colțul stânga-sus)'),
      pt('Foi'),
    ],
    templates.map(
      (tp) =>
        `<tr>${cell(partRo(tp.label))}${cell(tp.quantity, 'n')}${cell(`${tp.w} × ${tp.h}`, 'n')}${cell(tp.points.map(([x, y]) => `${x},${y}`).join(' · '), 'drill')}${cell(tp.tiles.length, 'n')}</tr>`,
    ),
  );
  const pages = templates
    .flatMap((tp) =>
      tp.tiles.map((tile) => {
        const heading = pt('Șablon {part} — foaia {i} din {n} (coloana {col}, rândul {row})', {
          part: partRo(tp.label),
          i: tile.row * tp.cols + tile.col + 1,
          n: tp.tiles.length,
          col: tile.col + 1,
          row: tile.row + 1,
        });
        const marks = [
          [0, 0],
          [PAGE.w, 0],
          [0, PAGE.h],
          [PAGE.w, PAGE.h],
        ]
          .map(
            ([dx, dy]) =>
              `<path d="M${tile.x0 + dx! - 4} ${tile.y0 + dy!}h8M${tile.x0 + dx!} ${tile.y0 + dy! - 4}v8" stroke="#000" stroke-width="0.25" fill="none"/>`,
          )
          .join('');
        return `<div class="template"><h3>${e(heading)}</h3><svg width="${PAGE.w}mm" height="${PAGE.h}mm" viewBox="${tile.x0} ${tile.y0} ${PAGE.w} ${PAGE.h}"><rect x="0" y="0" width="${tp.w}" height="${tp.h}" fill="none" stroke="#777" stroke-width="0.3" stroke-dasharray="2 1.5"/>${path(tp.points)}${tp.holes.map(path).join('')}${marks}<g transform="translate(${tile.x0 + 8} ${tile.y0 + PAGE.h - 10})"><path d="M0 0h100M0 -3v6M100 -3v6" stroke="#000" stroke-width="0.4" fill="none"/><text x="50" y="-4" font-size="3.5" text-anchor="middle">100 ${e(mm)}</text></g></svg></div>`;
      }),
    )
    .join('');
  return block(
    pt('Șabloane la scară 1:1'),
    note(
      pt(
        'Tipăriți la 100% (fără „potrivire în pagină”) și verificați bara de 100 mm. Foile se suprapun {overlap} mm: lipiți-le după marcaje. Linia punctată este semifabricatul din lista de piese.',
        { overlap: OVERLAP },
      ),
    ) +
      list +
      pages,
  );
}

/**
 * The whole page. `jobs` and `results` are the sheet layout of `data.jobs()`. Null when the design has errors: nothing
 * is printed (ADR-008).
 */
export function printSheetHtml(
  data: OutputData,
  jobs: NestJob[],
  results: NestResult[],
  now = new Date(),
): string | null {
  if (data.blocked) return null;
  const { cutRows: rows, project } = data;
  const b = data.model.bounds;
  const mm = pt('mm');
  const pieceNames = pieceNamesOf(data);
  const partNames = project ? pieceNames : undefined;
  const bands = bandMetersFromRows(rows);
  const sections: string[] = [];

  sections.push(
    `<header><h1>${e(data.title)}</h1><p>${e(
      `${pt('Fișă de debitare')}${project ? ` · ${pt('proiect')}` : ''} · ${now.toLocaleDateString(PRINT_DATE_LOCALE[getPrintLang()])} · ${pt('gabarit {w} × {h} × {d} mm', { w: b.w, h: b.h, d: b.d })}`,
    )}</p>${note(
      pt(
        'Dimensiuni finite, în mm. Cantul este marcat (L = pe lungime, l = pe lățime), nu scăzut din dimensiuni. Fibra urmează lungimea la plăcile cu fibră. Tăietură {kerf} mm.',
        { kerf: data.kerf },
      ),
    )}</header>`,
  );

  sections.push(
    project
      ? block(
          pt('Piese în proiect'),
          table(
            [pt('Piesă'), pt('Buc.'), pt('Poziție x / y / z'), pt('Rotire')],
            project.items.map(
              (i) =>
                `<tr>${cell(printPieceName(i.design))}${cell(i.quantity, 'n')}${cell(`${i.position.x} / ${i.position.y} / ${i.position.z}`, 'n')}${cell(`${i.rotationY}°`, 'n')}</tr>`,
            ),
          ),
        )
      : block(pt('Vedere frontală'), frontView(data), 'front'),
  );

  const parts = [...new Set(rows.map((r) => r.materialId))].map((mid) => {
    const list = rows.filter((r) => r.materialId === mid);
    const first = list[0]!;
    const band = boardBandRo(list);
    const guide = boardBandGuideRo(list);
    const caption = `${printBoardName(first.materialName)} — ${printNumber(areaM2(rows, mid), 2)} m²${
      bands.get(mid) ? `, ${pt('cant {m} m', { m: printNumber(bands.get(mid)!, 1) })}` : ''
    }${first.grain ? `, ${pt('fibră pe lungime')}` : ''}${band ? `; ${band}` : ''}${guide ? `; ${guide}` : ''}`;
    return table(
      [
        pt('Denumire'),
        pt('Gros.'),
        pt('Lungime'),
        pt('Lățime'),
        pt('Buc.'),
        pt('Cant L'),
        pt('Cant l'),
        pt('Găurire'),
      ],
      list.map(
        (r) =>
          `<tr>${cell([...new Set(r.labels.map((l) => printedPartLabel(l, partNames)))].join(', '))}${[
            r.thickness,
            r.length,
            r.width,
            r.quantity,
            r.edgesL,
            r.edgesW,
          ]
            .map((v) => cell(v, 'n'))
            .join('')}${cell(drillingRo(r.drilling), 'drill')}</tr>`,
      ),
      caption,
    );
  });
  sections.push(
    block(
      pt('Listă de piese'),
      (rows.some((r) => hasPinNote(r.drilling)) ? note(pinWarningRo()) : '') + parts.join(''),
    ),
  );

  if (data.hardware.length)
    sections.push(
      block(
        pt('Feronerie'),
        table(
          [pt('Buc.'), pt('Articol'), pt('Dimensiune'), pt('Notă')],
          data.hardware.map((h) => {
            const ro = hardwareRo(h);
            return `<tr>${cell(h.quantity, 'n')}${cell(ro.item)}${cell(h.sizeMm ? `${h.sizeMm} ${mm}` : '', 'n')}${cell(ro.note ?? '')}</tr>`;
          }),
        ) +
          note(
            pt(
              'Șuruburile și elementele de îmbinare nu sunt incluse, în afara îmbinărilor cu șuruburi numite în proiect (șuruburile le alegeți dvs.).',
            ),
          ),
      ),
    );

  const warnings = data.model.diagnostics.filter((d) => d.severity === 'warning');
  if (warnings.length)
    sections.push(
      block(
        pt('De verificat'),
        `<ul>${warnings.map((w) => `<li>${e(warningText(w.message, pieceNames))}</li>`).join('')}</ul>`,
      ),
    );

  sections.push(templatesBlock(data));

  const material = (id: string) => data.materials.find((m) => m.id === id);
  const buy = results.map((r, i) => {
    const job = jobs[i]!;
    const n = r.stats.sheetsUsed - r.stats.leftoversUsed;
    const m = material(r.materialId);
    return `<tr>${cell(!r.valid ? '—' : r.unplaced.length ? pt('{n} (incomplet)', { n }) : n, 'n')}${cell(printBoardName(job.materialName))}${cell(`${job.sheet.length} × ${job.sheet.width}`, 'n')}${cell(`${m ? sheetOf(m).trim : job.trim} ${mm}`, 'n')}${cell(r.valid ? `${Math.round(r.stats.utilisation * 100)}%` : pt('invalid'), 'n')}</tr>`;
  });
  const labelOf = (key: string) => {
    const label = rows.find((r) => r.panelIds[0] === key)?.labels[0];
    return label ? partRo(label) : '';
  };
  const drawings = results.flatMap((r, i) =>
    r.valid
      ? r.sheets.map(
          (s) =>
            `<div class="sheet"><h3>${e(`${printBoardName(jobs[i]!.materialName)} — ${pt('placa {i} din {n}', { i: s.index + 1, n: r.sheets.length })}`)}</h3>${sheetSvg(s, material(r.materialId)?.color ?? '#ddd', labelOf)}</div>`,
        )
      : [],
  );
  sections.push(
    block(
      pt('Plan de debitare'),
      note(
        pt('Așezare euristică pentru tăieturi cap la cap; nu garantează numărul minim de plăci.'),
      ) +
        table([pt('Plăci'), pt('Material'), pt('Format'), pt('Margine'), pt('Utilizare')], buy) +
        drawings.join(''),
      'plan',
    ),
  );

  return `<!doctype html><html lang="${getPrintLang()}"><head><meta charset="utf-8"><title>${e(data.title)}</title><style>${CSS}</style></head><body>${sections.join('')}</body></html>`;
}
