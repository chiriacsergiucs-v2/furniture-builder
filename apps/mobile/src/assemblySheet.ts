// ADR-326: the assembly sheet (ADR-174) as one HTML page, following `PrintAssembly` in `src/ui/Assembly.tsx`: the
// project's order of pieces (ADR-178), then each piece's front view and steps, in the print language (ADR-157). The
// phone takes no step pictures. No screen code.
import {
  assemblySteps,
  boxTitle,
  fastenerLines,
  hardwareLine,
  partName,
  prepLines,
  projectAssemblyOrder,
  projectOrderPrint,
  stepInstruction,
  stepTitle,
  type StepPart,
} from '@furniture-builder/core/assembly';
import { printPieceName } from '@furniture-builder/core/catalog/printName';
import { escapeHtml as e } from '@furniture-builder/core/escapeHtml';
import { buildProjectModel } from '@furniture-builder/core/projectModel';
import type { Design, FurnitureModel, Material } from '@furniture-builder/core/types';
import { getPrintLang, PRINT_DATE_LOCALE, pt } from '@furniture-builder/i18n/print';
import type { OutputData } from './outputData';
import { block, frontView, htmlPage, note } from './printPage';

interface Piece {
  design: Design;
  model: FurnitureModel;
  materials: Material[];
  /** Linked copies (ADR-111) are listed once. */
  times: number;
}

function piecesOf(data: OutputData): { pieces: Piece[]; order: string } {
  const { project, design } = data;
  if (!project)
    return {
      pieces: design ? [{ design, model: data.model, materials: data.materials, times: 1 }] : [],
      order: '',
    };
  const built = buildProjectModel(project);
  const pieces: Piece[] = [];
  const linked = new Map<string, Piece>();
  for (const pc of built.pieces) {
    const link = pc.item.linkId;
    const have = link ? linked.get(link) : undefined;
    if (have) {
      have.times += pc.item.quantity;
      continue;
    }
    const piece = {
      design: pc.item.design,
      model: pc.model,
      materials: pc.item.design.materials,
      times: pc.item.quantity,
    };
    if (link) linked.set(link, piece);
    pieces.push(piece);
  }
  const stages = projectAssemblyOrder(project, built);
  if (!stages.length) return { pieces, order: '' };
  const sheet = projectOrderPrint(stages);
  const items = sheet.stages.map(
    (s) => `<li><strong>${e(s.title)}</strong>: ${e(s.lines.join(', '))}</li>`,
  );
  return { pieces, order: block(sheet.heading, `<ol>${items.join('')}</ol>`) };
}

const lines = (list: string[]) => list.map((x) => `<div>${e(x)}</div>`).join('');

/** Null when the design has errors: nothing is printed (ADR-008). */
export function assemblySheetHtml(data: OutputData, now = new Date()): string | null {
  if (data.blocked) return null;
  const mm = pt('mm');
  const row = (p: StepPart) =>
    `${p.quantity} × ${partName(p.label, 'print')} — ${p.size[0]} × ${p.size[1]} × ${p.size[2]} ${mm}`;
  const { pieces, order } = piecesOf(data);
  const sections = [
    `<header><h1>${e(data.title)}</h1><p>${e(
      `${pt('Fișă de asamblare')}${data.project ? ` · ${pt('proiect')}` : ''} · ${now.toLocaleDateString(PRINT_DATE_LOCALE[getPrintLang()])}`,
    )}</p>${note(
      pt(
        'Îndrumare: ordinea rezultă din pozițiile pieselor; îmbinările, elementele de fixare și găurirea sunt alegerea dumneavoastră.',
      ),
    )}</header>`,
    order,
  ];
  for (const piece of pieces) {
    const rows = assemblySteps(piece.model, piece.design.assembly).map((s) => {
      const parts = [
        lines(prepLines(s, 'print')),
        lines(s.parts.map(row)),
        ...s.boxes.map(
          (b) => `<div><strong>${e(boxTitle(b, 'print'))}</strong>${lines(b.parts.map(row))}</div>`,
        ),
        lines(s.again.map(row)),
      ];
      const fixings = [
        ...fastenerLines(s, data.fasteners.choices, 'print'),
        ...s.hardware.map((h) => hardwareLine(h, 'print')),
      ];
      return `<tr><td><strong>${e(`${s.n}. ${stepTitle(s, 'print')}`)}</strong><div class="do">${e(stepInstruction(s, 'print'))}</div></td><td>${parts.join('')}</td><td>${lines(fixings)}</td></tr>`;
    });
    const head = [pt('Pas'), pt('Părți'), pt('Îmbinări și feronerie')]
      .map((h) => `<th>${e(h)}</th>`)
      .join('');
    sections.push(
      block(
        `${printPieceName(piece.design)}${piece.times > 1 ? ` × ${piece.times}` : ''}`,
        `${frontView(piece.model, piece.materials)}<table><thead><tr>${head}</tr></thead><tbody>${rows.join('')}</tbody></table>`,
        'piece',
      ),
    );
  }
  return htmlPage(data.title, sections);
}
