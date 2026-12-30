/**
 * Wording for what goes to the panel shop: printed sheets and the parts CSV (ADR-020), in the print language
 * (ADR-157): Romanian by default, Russian or English when chosen. Romanian text is the key of `pt()`. Pure
 * functions, no UI imports.
 */
import {
  boughtCount,
  baseLabel,
  boardBands,
  boardBandText,
  hasPinNote,
  noteWith,
  type CutRow,
} from './cutlist';
import { dataSource, recordedMessage } from '@furniture-builder/i18n';
import {
  getPrintLang,
  printBoardName,
  printBuiltInName,
  printHardwareName,
  pt,
  WARNING_RO,
  type PrintKey,
  printCsvSep,
} from '@furniture-builder/i18n/print';
import { tenthsText } from './materials';
import { csvCell } from './prices';
import type { EdgeBand, EdgeBandKind, HardwareItem } from './types';

/** Generated part names (English, as the generators name them) in Romanian. */
const PART = {
  'Left side': 'Lateral stânga',
  'Right side': 'Lateral dreapta',
  Top: 'Capac',
  Bottom: 'Bază',
  Back: 'Spate',
  Plinth: 'Plintă',
  Divider: 'Despărțitor',
  'Infill panel': 'Panou de închidere',
  'Fixed shelf': 'Raft fix',
  Shelf: 'Raft',
  'Adjustable shelf': 'Raft mobil',
  Door: 'Ușă',
  'Door left': 'Ușă stânga',
  'Door right': 'Ușă dreapta',
  'Drawer front': 'Front sertar',
  'Drawer side': 'Lateral sertar',
  'Drawer back': 'Spate sertar',
  'Drawer inner front': 'Față interioară sertar',
  'Drawer bottom': 'Fund sertar',
  Worktop: 'Blat',
  'Left gable': 'Picior lateral stânga',
  'Right gable': 'Picior lateral dreapta',
  'Modesty panel': 'Panou de modestie',
  'Blind panel': 'Panou orb',
  'Top rail front': 'Traversă sus față',
  'Top rail back': 'Traversă sus spate',
  'Sliding door': 'Ușă glisantă',
  'Lift-up flap': 'Clapă rabatabilă sus',
  'Drop-down flap': 'Clapă rabatabilă jos',
  'Dishwasher front': 'Front mașină de spălat vase',
  'Fridge door front': 'Front ușă frigider',
  'Cover panel': 'Panou de capăt',
  Filler: 'Completare',
  'Common top': 'Capac comun',
  'Common bottom': 'Bază comună',
  Crown: 'Cornișă',
  Pelmet: 'Pazie inferioară',
  'Ceiling filler': 'Completare până la tavan',
  'Table top': 'Blat masă',
  Seat: 'Șezut',
  'Seat slat': 'Șipcă șezut',
  'Table top slat': 'Șipcă blat',
  'Front leg left': 'Picior față stânga',
  'Front leg right': 'Picior față dreapta',
  'Back post left': 'Montant spătar stânga',
  'Back post right': 'Montant spătar dreapta',
  'Rail front': 'Tăblie față',
  'Rail back': 'Tăblie spate',
  'Rail left': 'Tăblie stânga',
  'Rail right': 'Tăblie dreapta',
  'Stretcher front': 'Legătură față',
  'Stretcher back': 'Legătură spate',
  'Stretcher left': 'Legătură stânga',
  'Stretcher right': 'Legătură dreapta',
  'Stretcher middle': 'Legătură mijloc',
  'Lower shelf': 'Raft jos',
  'Back panel': 'Panou spătar',
  'Back rail top': 'Traversă spătar sus',
  'Back rail bottom': 'Traversă spătar jos',
  'Back slat': 'Șipcă spătar',
  Headboard: 'Tăblie cap',
  Footboard: 'Tăblie picioare',
  'Side panel': 'Panou lateral',
  'Side rail left': 'Lonjeron stânga',
  'Side rail right': 'Lonjeron dreapta',
  'Slat ledger left': 'Șipcă suport stânga',
  'Slat ledger right': 'Șipcă suport dreapta',
  Slat: 'Șipcă',
  'Centre rail': 'Lonjeron central',
  'Centre leg': 'Picior central',
  'Guard rail left': 'Balustradă stânga',
  'Guard rail right': 'Balustradă dreapta',
  'Ladder stile left': 'Montant scară stânga',
  'Ladder stile right': 'Montant scară dreapta',
  'Ladder rung': 'Treaptă scară',
} satisfies Record<string, string>;

type PartName = keyof typeof PART;

/** The same part names in Russian. */
const PART_RU: Record<PartName, string> = {
  'Left side': 'Боковина левая',
  'Right side': 'Боковина правая',
  Top: 'Крышка',
  Bottom: 'Дно',
  Back: 'Задняя стенка',
  Plinth: 'Цоколь',
  Divider: 'Перегородка',
  'Infill panel': 'Панель глухая вкладная',
  'Fixed shelf': 'Полка неподвижная',
  Shelf: 'Полка',
  'Adjustable shelf': 'Полка съёмная',
  Door: 'Дверца',
  'Door left': 'Дверца левая',
  'Door right': 'Дверца правая',
  'Drawer front': 'Фасад ящика',
  'Drawer side': 'Боковина ящика',
  'Drawer back': 'Задняя стенка ящика',
  'Drawer inner front': 'Передняя стенка ящика',
  'Drawer bottom': 'Дно ящика',
  Worktop: 'Столешница',
  'Left gable': 'Опора боковая левая',
  'Right gable': 'Опора боковая правая',
  'Modesty panel': 'Царга передняя (экран)',
  'Blind panel': 'Глухая панель',
  'Top rail front': 'Царга верхняя передняя',
  'Top rail back': 'Царга верхняя задняя',
  'Sliding door': 'Дверь-купе',
  'Lift-up flap': 'Фасад подъёмный',
  'Drop-down flap': 'Фасад откидной',
  'Dishwasher front': 'Фасад посудомоечной машины',
  'Fridge door front': 'Фасад двери холодильника',
  'Cover panel': 'Панель торцевая',
  Filler: 'Планка-заполнитель',
  'Common top': 'Крышка общая',
  'Common bottom': 'Дно общее',
  Crown: 'Карниз',
  Pelmet: 'Планка нижняя (подсветка)',
  'Ceiling filler': 'Планка до потолка',
  'Table top': 'Столешница стола',
  Seat: 'Сиденье',
  'Seat slat': 'Рейка сиденья',
  'Table top slat': 'Рейка столешницы',
  'Front leg left': 'Ножка передняя левая',
  'Front leg right': 'Ножка передняя правая',
  'Back post left': 'Стойка спинки левая',
  'Back post right': 'Стойка спинки правая',
  'Rail front': 'Царга передняя',
  'Rail back': 'Царга задняя',
  'Rail left': 'Царга левая',
  'Rail right': 'Царга правая',
  'Stretcher front': 'Проножка передняя',
  'Stretcher back': 'Проножка задняя',
  'Stretcher left': 'Проножка левая',
  'Stretcher right': 'Проножка правая',
  'Stretcher middle': 'Проножка средняя',
  'Lower shelf': 'Полка нижняя',
  'Back panel': 'Панель спинки',
  'Back rail top': 'Перекладина спинки верхняя',
  'Back rail bottom': 'Перекладина спинки нижняя',
  'Back slat': 'Рейка спинки',
  Headboard: 'Изголовье',
  Footboard: 'Изножье',
  'Side panel': 'Панель боковая',
  'Side rail left': 'Царга боковая левая',
  'Side rail right': 'Царга боковая правая',
  'Slat ledger left': 'Брусок под ламели левый',
  'Slat ledger right': 'Брусок под ламели правый',
  Slat: 'Ламель',
  'Centre rail': 'Царга центральная',
  'Centre leg': 'Ножка центральная',
  'Guard rail left': 'Бортик левый',
  'Guard rail right': 'Бортик правый',
  'Ladder stile left': 'Тетива лестницы левая',
  'Ladder stile right': 'Тетива лестницы правая',
  'Ladder rung': 'Ступенька лестницы',
};

const isPart = (s: string): s is PartName => Object.prototype.hasOwnProperty.call(PART, s);

/**
 * "Drawer 2 side" → "Lateral sertar"; "Base cabinet: Left side" → "Base cabinet: Lateral stânga"; in Russian
 * "Боковина ящика", in English "Drawer side". Unknown labels pass through.
 */
export function partRo(label: string): string {
  const i = label.lastIndexOf(': ');
  if (i >= 0) return `${label.slice(0, i)}: ${partRo(label.slice(i + 2))}`;
  const base = baseLabel(label);
  if (!isPart(base)) return label;
  const lang = getPrintLang();
  return lang === 'ru' ? PART_RU[base] : lang === 'en' ? base : PART[base];
}

/** `pinWarning` in the print language. */
export const pinWarningRo = (): string =>
  pt(
    'Pozițiile găurilor pentru suporți de raft s-au schimbat: plăcile găurite după o listă de piese mai veche nu se vor potrivi cu găurile noi.',
  );

/** Drilling summary in the print language (pin rows and handle holes). */
export function drillingRo(text: string): string {
  if (!text) return '';
  return noteWith(text, {
    left: pt('fața stângă (văzută din față):'),
    right: pt('fața dreaptă (văzută din față):'),
    oneFace: pt(', o față'),
    rows: (rows, holes, d, edge) =>
      pt('{rows} rânduri × {holes|# gaură|# găuri} ø{d}, la {edge} mm de margini', {
        rows,
        holes,
        d,
        edge,
      }),
    rowsUneven: (rows, holes, d, rear, front) =>
      pt(
        '{rows} rânduri × {holes|# gaură|# găuri} ø{d}, la {rear} mm de marginea din spate și {front} mm de marginea din față',
        { rows, holes, d, rear, front },
      ),
    at: (at) => pt(', la {at} mm de marginea de jos', { at }),
    atEvery: (at, pitch) =>
      pt(', la {at} mm de marginea de jos, din {pitch} în {pitch} mm', { at, pitch }),
    cutOut: (w, h, u, v) =>
      pt('decupaj {w} × {h} mm la {u}/{v} mm de la stânga/jos', { w, h, u, v }),
    placedCutOut: (what, w, d, x, z) =>
      pt('decupaj {what} {w} × {d} mm, la {x} mm de stânga și {z} mm de față', {
        what: what === 'sink' ? pt('chiuvetă') : pt('plită'),
        w,
        d,
        x,
        z,
      }),
    profile: (w, h) => pt('profil {w} × {h} mm, desenat de tine', { w, h }),
    rounded: (s) => pt('cant rotunjit R{s} mm', { s }),
    bevelled: (s) => pt('cant teșit {s} mm', { s }),
    fixings: (list) => pt('găuri de fixare la {list} mm, orientativ, din valorile tale', { list }),
    sinkCutOut: (w, d) => pt('decupaj chiuvetă {w} × {d} mm', { w, d }),
    hobCutOut: (w, d) => pt('decupaj plită {w} × {d} mm', { w, d }),
    mitre: pt('îmbinare la 45°'),
    butt: (other) => pt('îmbinare cap la cap cu {other}', { other }),
    handleHoles: (d) => pt('găuri mâner ø{d} la', { d }),
    handleHole: (d) => pt('gaură mâner ø{d} la', { d }),
    fromLeftBottom: pt('mm de la stânga/jos'),
    template: (n) => pt('tăiere după șablon ({n} puncte)', { n }),
  });
}

export function hardwareRo(h: Pick<HardwareItem, 'kind' | 'label' | 'note'>): {
  item: string;
  note: string;
} {
  const perDoor = /^(\d+) per door/.exec(h.note ?? '')?.[1];
  switch (h.kind) {
    case 'drawer-runner-pair':
      return {
        item: pt('Pereche glisiere cu bile, montaj lateral'),
        note: pt('joc {gap} mm pe parte', {
          gap: /(\d+(?:\.\d+)?) mm/.exec(h.note ?? '')?.[1] ?? '',
        }).trim(),
      };
    case 'hinge':
      return {
        // The diagonal corner's door needs another hinge than an overlay one (audit P1-11).
        item: h.label.includes('45° diagonal')
          ? pt('Balama pentru ușă de colț diagonală la 45° (de colț sau cu placă în unghi)')
          : pt('Balama aplicată, cupă 35 mm, soft-close, clip-on'),
        note: perDoor
          ? pt('{n} pe ușă (orientativ — verificați fișa tehnică)', { n: perDoor })
          : '',
      };
    case 'clothes-rail':
      return { item: pt('Bară haine'), note: pt('tăiată la lățimea golului') };
    case 'rail-support':
      return { item: pt('Suport bară haine'), note: '' };
    case 'shelf-pin':
      // The diagonal corner's shelves can be fixed (audit P1-44).
      return h.note?.startsWith('fixed shelves')
        ? { item: pt('Suport raft'), note: pt('4 pe raft fix') }
        : { item: pt('Suport raft (pin) ø5'), note: pt('4 pe raft mobil') };
    case 'handle': {
      const s = /(\d+) mm centres/.exec(h.label)?.[1];
      return { item: s ? pt('Mâner, {s} mm între găuri', { s }) : pt('Buton'), note: '' };
    }
    case 'push-latch':
      return {
        item: pt('Sistem push-to-open'),
        note: pt('balamale fără arc de închidere la uși'),
      };
    case 'wall-bracket':
      return {
        item: pt('Agățătoare reglabilă pentru corp suspendat'),
        note: pt(
          'câte una în colțurile de sus din spate (verificați fișa tehnică și tipul peretelui)',
        ),
      };
    case 'wall-rail':
      return {
        item: pt('Șină de perete pentru agățători'),
        // A run's shared rail and a corner's two rails (G-716) say where they go.
        note: h.note?.startsWith('one rail for')
          ? pt('o șină pentru corpurile suspendate alăturate; tăiată la lungimea șirului')
          : h.note?.startsWith('along the back wall')
            ? pt('pe peretele din spate; tăiată pe măsură unde se întâlnesc cele două șine')
            : h.note?.startsWith('along the side wall')
              ? pt('pe peretele lateral; tăiată pe măsură unde se întâlnesc cele două șine')
              : pt('tăiată la lățimea corpului'),
      };
    case 'wall-hanging':
      return {
        item: pt('Agățători de perete pentru corpul de colț: la alegerea dvs.'),
        note: pt('alegeți agățătorile, câte și unde, după fișa tehnică și tipul peretelui'),
      };
    case 'wall-cover-fixing':
      return {
        item: pt('Ancorare prin placarea peretelui: la alegere'),
        note: pt(
          'alegeți prinderile, câte și unde, după placare și peretele din spate (orientativ)',
        ),
      };
    case 'corner-hinge':
      return {
        item: pt('Set balama de colț (leagă cele două uși)'),
        note: pt('verificați setul și balamalele înlocuite în fișa tehnică'),
      };
    case 'wall-fixing':
      return {
        item: pt('Prindere anti-răsturnare în perete'),
        note: pt('alegeți diblurile după tipul peretelui (orientativ)'),
      };
    case 'floor-fixing':
      return {
        item: pt('Prindere de sine stătătoare: în podea sau tavan'),
        note: pt('alegeți prinderea după tipul podelei sau al tavanului (orientativ)'),
      };
    case 'infill-fixing':
      return {
        item: pt('Prindere panou de închidere: la alegere'),
        note: pt('alegeți dibluri de lemn, șuruburi sau adeziv'),
      };
    case 'appliance':
      return {
        item: h.label.replace(/^Built-in /, pt('Electrocasnic încorporat: ')),
        note: pt('verificați nișa după desenul de montaj al aparatului'),
      };
    case 'front-fixing':
      // A fixed (false) front comes with no appliance, so nothing supplies its fixing (audit P1-43).
      if (h.label === 'Fixing for the fixed (false) front')
        return {
          item: pt('Prindere pentru front fix (fals)'),
          note: pt('alegeți cleme sau colțare pentru frontul de la chiuvetă'),
        };
      return {
        item: pt('Kit prindere front'),
        note: pt('de obicei livrat cu aparatul — verificați desenul de montaj'),
      };
    case 'sliding-track':
      return {
        item: pt('Șină uși glisante, sus și jos'),
        note: pt('verificați sistemul glisant în fișa tehnică'),
      };
    case 'flap-stay': {
      const fitting = /^Flap fitting: (.+)$/.exec(h.label)?.[1];
      return {
        item: fitting ? pt('Mecanism clapă: {s}', { s: fitting }) : pt('Mecanism clapă'),
        note: pt('alegeți după greutatea și înălțimea frontului (fișa tehnică)'),
      };
    }
    case 'purchased':
      return { item: h.label, note: h.note ?? '' };
    case 'screws':
      return {
        item: pt('Șuruburi pentru PAL'),
        note: pt('{note} — alegeți tipul, lungimea și numărul (orientativ)', {
          note: h.note ?? '',
        }).trim(),
      };
  }
}

/** The band's material in the print language; ABS, PVC and PP read the same in every language. */
const bandKindText = (k: EdgeBandKind): string => {
  switch (k) {
    case 'abs':
      return 'ABS';
    case 'pvc':
      return 'PVC';
    case 'pp':
      return 'PP';
    case 'melamine':
      return pt('melamină');
    case 'veneer':
      return pt('furnir');
    case 'other':
      return pt('alt tip');
  }
  return k;
};

/** "ABS 0,8 × 22 mm, H1145" — the band on printed sheets and the parts CSV (ADR-077); "0.8" in English. */
export const bandRo = (b: EdgeBand) =>
  `${bandKindText(b.kind)} ${tenthsText(b.thickness, getPrintLang() === 'en' ? '.' : ',')} × ${b.width} ${pt('mm')}${b.code ? `, ${b.code}` : ''}`;

/** "cant ABS 0,8 × 22 mm · fronturi ABS 2 × 22 mm" for a board's printed header; null when nothing is banded. */
export const boardBandRo = (rows: CutRow[]) =>
  boardBandText(rows, {
    prefix: pt('cant '),
    band: bandRo,
    fronts: pt('fronturi'),
    unnamed: pt('nespecificat'),
    someUnnamed: pt('unele piese: nespecificat'),
  });

/**
 * The band to print after a part's name (ADR-188, ADR-329): only when its board's parts carry more than one band, so
 * the caption alone cannot say which part gets which. Empty otherwise.
 */
export const rowBandRo = (rows: CutRow[]): ((r: CutRow) => string) => {
  const { bands, unnamed } = boardBands(rows);
  const mixed = bands.length + (unnamed ? 1 : 0) > 1;
  return (r) =>
    mixed && r.band && !r.bandFront && (r.edgesL || r.edgesW)
      ? ` (${pt('cant ')}${bandRo(r.band)})`
      : '';
};

/** "ABS 0,8 × 22 mm: grosime ±0,1 mm, …" — the guidance the user typed on a band (ADR-301); null when none. */
const bandGuideRo = (b: EdgeBand): string | null => {
  const mm = (v: number) => `${tenthsText(v, getPrintLang() === 'en' ? '.' : ',')} ${pt('mm')}`;
  const parts = [
    b.thicknessTolerance ? pt('grosime ±{v}', { v: mm(b.thicknessTolerance) }) : '',
    b.widthTolerance ? pt('lățime ±{v}', { v: mm(b.widthTolerance) }) : '',
    b.overhang ? pt('surplus de tăiat {v} pe parte', { v: mm(b.overhang) }) : '',
    b.edgebander ? pt('mașina de cantuit: {s}', { s: b.edgebander }) : '',
  ].filter(Boolean);
  return parts.length ? `${bandRo(b)}: ${parts.join(', ')}` : null;
};

/**
 * The tolerances and edgebander settings the user typed on a board's bands (ADR-301), for the printed sheet, labelled
 * guidance; null when none is filled.
 */
export const boardBandGuideRo = (rows: CutRow[]): string | null => {
  const b = boardBands(rows);
  const list = [
    ...b.bands.map(bandGuideRo),
    ...b.fronts.map((f) => {
      const g = bandGuideRo(f);
      return g && `${pt('fronturi')} ${g}`;
    }),
  ].filter(Boolean);
  return list.length
    ? pt('cant, după fișa dvs. (orientativ): {list}', { list: list.join(' · ') })
    : null;
};

/** The CSV header in Romanian (ADR-020); `csvHeaders()` gives it in the print language. */
export const CSV_HEADERS_RO = [
  'Denumire',
  'Material',
  'Grosime',
  'Lungime',
  'Lățime',
  'Buc.',
  'Cant L',
  'Cant l',
  'Tip cant',
  'Fibră',
  'Găurire',
] as const satisfies readonly PrintKey[];

const csvHeaders = (): string[] => CSV_HEADERS_RO.map((h) => pt(h));

/**
 * Parts CSV for panel shops: semicolon-separated (Romanian Excel's list separator), comma-separated in English (G-306), UTF-8 with BOM so
 * diacritics and Cyrillic open correctly, formula-leading cells escaped. Sizes are finished sizes (ADR-009).
 * Words in the print language (ADR-157). `pieceNames` maps a stored piece name to its printed name
 * (`printPieceNames`, ADR-212): the `Piece:` prefix of each label is swapped for it.
 */
/**
 * A part label in the print language, with the `Piece:` prefix swapped for the piece's printed name (ADR-212); shared by
 * the parts CSV and the cutting sheet, so both name a piece the same way (ADR-260).
 */
export function printedPartLabel(l: string, pieceNames?: ReadonlyMap<string, string>): string {
  if (pieceNames)
    for (const [stored, printed] of pieceNames)
      if (l.startsWith(`${stored}: `)) return `${printed}: ${partRo(l.slice(stored.length + 2))}`;
  return partRo(l);
}

/**
 * A printed row's name, led by its bought mark when some of its parts are bought as their product (G-759): the row
 * stays, so nothing is missed, and the mark says not to cut them.
 */
export function boughtNameRo(name: string, r: CutRow, bought?: ReadonlySet<string>): string {
  const n = boughtCount(r, bought);
  if (!n) return name;
  const mark =
    n === r.quantity
      ? pt('CUMPĂRAT, NU SE DEBITEAZĂ')
      : pt('{n} din {total} CUMPĂRATE, NU SE DEBITEAZĂ', { n, total: r.quantity });
  return `${mark}: ${name}`;
}

/** A bought row as a line of the list under a printed layout. */
export const boughtLineRo = (r: CutRow, pieceNames?: ReadonlyMap<string, string>): string =>
  `${r.quantity} × ${[...new Set(r.labels.map((l) => printedPartLabel(l, pieceNames)))].join(', ')}, ${r.length} × ${r.width} × ${r.thickness} ${pt('mm')}, ${printBoardName(r.materialName)}`;

/** `bought`: panel ids of run parts bought as their product; their rows are marked (G-759). */
export function cutlistCsvRo(
  rows: CutRow[],
  pieceNames?: ReadonlyMap<string, string>,
  bought?: ReadonlySet<string>,
): string {
  const label = (l: string) => printedPartLabel(l, pieceNames);
  const lines = [
    csvHeaders(),
    ...rows.map((r) => [
      boughtNameRo([...new Set(r.labels.map(label))].join(' / '), r, bought),
      printBoardName(r.materialName),
      r.thickness,
      r.length,
      r.width,
      r.quantity,
      r.edgesL,
      r.edgesW,
      r.edgesL || r.edgesW ? (r.band ? bandRo(r.band) : pt('nespecificat')) : '',
      r.grain ? pt('pe lungime') : pt('nu'),
      [drillingRo(r.drilling), hasPinNote(r.drilling) ? pinWarningRo() : '']
        .filter(Boolean)
        .join('; '),
    ]),
  ];
  const sep = printCsvSep();
  return '﻿' + lines.map((l) => l.map((c) => csvCell(c)).join(sep)).join('\r\n') + '\r\n';
}

/**
 * The params that hold a message of the core, not a name the user typed: a reason, a kind, a word, a rule text, a face
 * of a piece (and the two sides of the "cannot join" messages). Names are never looked up, so a piece called "top"
 * stays "top".
 */
const MESSAGE_PARAMS = new Set(['reason', 'kind', 'what', 'text', 'face']);
const JOIN_KEYS = new Set(['a {a} cannot join a {b}; only sides join', 'a {a} cannot join a {b}']);
const isMessageParam = (key: string, name: string): boolean =>
  MESSAGE_PARAMS.has(name) || (JOIN_KEYS.has(key) && (name === 'a' || name === 'b'));

/**
 * A warning's message in the print language (ADR-265, D18-F6). The message was made by `t()` from a key in
 * `WARNING_RO`; its key and params are looked up and the Romanian text for that key is printed with the params, a
 * param that is itself such a message (a reason) the same way, and a data word (a part label) is taken back to its
 * English text and printed in the print language (G-516). A message with no entry is printed as it is, in the
 * app language; `tests/warning-print.test.tsx` keeps that from happening for the warnings the core makes.
 */
export function warningText(message: string, pieceNames?: ReadonlyMap<string, string>): string {
  const rec = recordedMessage(message);
  if (!rec || !Object.hasOwn(WARNING_RO, rec.key)) return message;
  const params = rec.params
    ? Object.fromEntries(
        Object.entries(rec.params).map(([k, v]) => [
          k,
          typeof v !== 'string' ? v : printedParam(v, isMessageParam(rec.key, k), pieceNames),
        ]),
      )
    : undefined;
  return pt(WARNING_RO[rec.key as keyof typeof WARNING_RO], params);
}

/**
 * One param of a warning in the print language (G-521). A message inside it (a reason, a numbered piece name) is printed
 * the same way. A message param that is a built-in hardware name (`{what}` of hardware-to-choose) gets its print entry.
 * A data param is taken back to its English text and printed as a piece (`pieceNames`: stored name → printed name,
 * `printPieceNames`), a built-in board, a built-in hardware name or a part label; a name the user typed prints as typed.
 */
function printedParam(
  v: string,
  message: boolean,
  pieceNames: ReadonlyMap<string, string> | undefined,
): string {
  const rec = recordedMessage(v);
  if (rec && Object.hasOwn(WARNING_RO, rec.key)) return warningText(v, pieceNames);
  const s = dataSource(v);
  if (message) return printHardwareName(s);
  return pieceNames?.get(s) ?? printBuiltInName(s) ?? partRo(s);
}
