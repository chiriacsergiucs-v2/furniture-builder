import {
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type KeyboardEvent,
  type ReactNode,
} from 'react';
import {
  areaM2,
  bandMetersFromRows,
  boardBands,
  boardBandText,
  lengthsList,
  boughtMark,
  boughtRows,
  toCut,
  drillingOnScreen,
  hasPinNote,
  pinWarning,
} from '@furniture-builder/core/cutlist';
import { t, tr, formatNumber } from '@furniture-builder/i18n';
import type { FixingPart } from '@furniture-builder/core/fasteners';
import { useDesign, type Tab } from '../store/designStore';
import { Sheets } from './Sheets';
import { useBought } from './useBought';
import { BoughtList } from './BoughtList';
import { withoutRunParts } from '@furniture-builder/core/shopping';
import { FastenerCounts } from './Fasteners';
import { ShoppingList } from './Shopping';
import { Assembly } from './Assembly';
import { useView, ViewOverride } from '../store/useView';
import { ownedSize } from '@furniture-builder/core/owned';
import { askText } from './Confirm';
import { GuidanceTip, InfoTip, rovingKeys, rovingTab } from './controls';
import { Icon } from './icons';
import { cutlistCsvRo } from '@furniture-builder/core/ro';
import {
  regencyBought,
  regencyOrderXlsx,
  regencySolidLeftOut,
  regencyUncarried,
  regencyUnmapped,
} from '@furniture-builder/core/regencyOrder';
import { printPieceNames } from '@furniture-builder/core/catalog/printName';
import { download, fileName } from './shell/files';
import { useUi } from '../store/uiStore';
import { captureStill } from '../viewer/renderBridge';
import { mayRepair, problemPanels } from '@furniture-builder/core/repairs';
import { useProblem } from '../store/problemStore';
import { PHONE, useMediaQuery } from '../store/useMediaQuery';
import { HardwareItemCell } from './HardwareProduct';

export function Output() {
  const tab = useDesign((s) => s.tab);
  const setTab = useDesign((s) => s.setTab);
  const toggleTab = useDesign((s) => s.toggleTab);
  const resultsOpen = useDesign((s) => s.resultsOpen);
  // Phones keep the results collapsed until a tab is tapped, so the views stay main (ADR-091).
  const phone = useMediaQuery(PHONE);
  const open = !phone || resultsOpen;
  const view = useView();
  const errors = view.diagnostics.filter((d) => d.severity === 'error').length;
  const warnings = view.diagnostics.length - errors;
  const parts = view.cutRows.reduce((n, r) => n + r.quantity, 0);
  // Short labels keep the five tabs in one row on a phone (ADR-114); `name` is the full accessible name.
  const tabs: { id: Tab; label: string; name?: string; badge?: number; kind?: string }[] = [
    { id: 'parts', label: t('Parts'), badge: parts || undefined, kind: 'neutral' },
    { id: 'sheets', label: t('Sheets') },
    { id: 'hardware', label: t('Hardware') },
    { id: 'assembly', label: t('Assembly') },
    { id: 'shopping', label: t('Shopping'), name: t('Shopping list') },
    {
      id: 'checks',
      label: t('Checks'),
      // The badge's number is said with what it counts (ADR-258).
      name: errors
        ? t('Checks: {n|# problem|# problems}', { n: errors })
        : warnings
          ? t('Checks: {n} to check', { n: warnings })
          : undefined,
      badge: errors || warnings || undefined,
      kind: errors ? 'error' : 'warning',
    },
  ];
  return (
    <section className={`output ${open ? '' : 'collapsed'}`} aria-label={t('Results')}>
      {/* Arrow keys and one Tab stop, as every tablist (ADR-202, ADR-260). */}
      <div className="tabs" role="tablist" aria-label={t('Results')} onKeyDown={rovingKeys}>
        {tabs.map((b, i) => (
          <button
            key={b.id}
            role="tab"
            type="button"
            tabIndex={rovingTab(open && tab === b.id, i, open && tabs.some((x) => x.id === tab))}
            id={`tab-${b.id}`}
            aria-label={b.name}
            aria-selected={open && tab === b.id}
            aria-expanded={phone ? open && tab === b.id : undefined}
            aria-controls={open && tab === b.id ? `panel-${b.id}` : undefined}
            className={open && tab === b.id ? 'on' : ''}
            onClick={() => (phone ? toggleTab(b.id) : setTab(b.id))}
          >
            {b.label}
            {b.badge ? <span className={`badge ${b.kind}`}>{b.badge}</span> : null}
          </button>
        ))}
      </div>
      {open && (
        <div
          role="tabpanel"
          id={`panel-${tab}`}
          aria-labelledby={`tab-${tab}`}
          className="tabpanel"
        >
          {tab === 'parts' && <Parts />}
          {tab === 'sheets' && <Sheets />}
          {tab === 'hardware' && <Hardware />}
          {tab === 'assembly' && <Assembly />}
          {tab === 'shopping' && <ShoppingList />}
          {tab === 'checks' && <Checks />}
        </div>
      )}
    </section>
  );
}

/** The next step of an empty result: the editor opens the piece list. */
function AddPieceButton() {
  return (
    <button type="button" className="btn primary" onClick={() => useUi.getState().askAddPiece()}>
      <Icon name="plus" className="sm" />
      {t('Add a piece')}
    </button>
  );
}

/** The less used exports behind one button; Escape, a pick or a click outside closes it. */
function ExportMenu({ children }: { children: ReactNode }) {
  const ref = useRef<HTMLDetailsElement>(null);
  useEffect(() => {
    const onClick = (e: MouseEvent) => {
      if (ref.current?.open && !ref.current.contains(e.target as Node))
        ref.current.removeAttribute('open');
    };
    document.addEventListener('click', onClick);
    return () => document.removeEventListener('click', onClick);
  }, []);
  const close = () => {
    ref.current?.removeAttribute('open');
    ref.current?.querySelector('summary')?.focus();
  };
  return (
    <details
      className="menu export-menu"
      ref={ref}
      onKeyDown={(e) => {
        if (e.key !== 'Escape' || !ref.current?.open) return;
        e.preventDefault();
        e.stopPropagation();
        close();
      }}
    >
      <summary className="btn outline">
        <Icon name="upload" />
        {t('Export')}
        <Icon name="chevron-down" className="sm" />
      </summary>
      <div
        className="menu-items"
        onClick={(e) => {
          if ((e.target as Element).closest('button')) close();
        }}
      >
        {children}
      </div>
    </details>
  );
}

function Parts() {
  const view = useView();
  const project = useDesign((s) => s.project);
  const setHighlight = useDesign((s) => s.setHighlight);
  const highlight = useDesign((s) => s.highlight);
  // The rows still to cut: parts the user owns are left out of the list, the CSV, the print and the sheets (ADR-271).
  const rows = view.cutRows;
  const setOwned = useDesign((s) => s.setOwnedParts);
  // A shared item's preview is read-only: it never marks the open design's parts.
  const readOnly = useContext(ViewOverride) !== null;
  const keyOf = useMemo(
    () => new Map(view.cutRows.map((r, i) => [r, view.owned.cutKeys[i]])),
    [view.cutRows, view.owned.cutKeys],
  );
  const ownedCount = view.owned.owned.reduce((n, e) => n + e.owned, 0);
  // One "I own some of these…" button above the list shows each row's own button, so the rows carry no repeated
  // button by default (mobile review F24, G-707, user pick 2026-12-09 "Show once per list"); a row already marked keeps
  // its "Change owned…".
  const [owning, setOwning] = useState(false);
  // The parts list is one tab stop across its tables (A-A11Y-13): the row last focused, else the first.
  const [activeRow, setActiveRow] = useState<string>();
  // One part is marked at once; several ask how many (0 clears the mark).
  const askOwned = async (key: string) => {
    const total = view.owned.totals[key] ?? 0;
    const have = Math.min(view.owned.marks[key] ?? 0, total);
    if (total <= 1) return void setOwned(key, have ? 0 : 1, view.owned.marks);
    const answer = await askText(
      t('How many of these {n} parts do you own? 0 clears it.', { n: total }),
      String(have || total),
      t('Mark as owned'),
    );
    if (answer === null) return;
    const n = /^\d+$/.test(answer.trim()) ? Number(answer.trim()) : -1;
    if (n < 0 || n > total) {
      useUi.getState().setNotice({
        ok: false,
        text: t('Enter a whole number from 0 to {n}.', { n: total }),
      });
      return;
    }
    setOwned(key, n, view.owned.marks);
  };
  const blocked = view.diagnostics.some((d) => d.severity === 'error');
  const byMat = useMemo(() => {
    const m = new Map<string, typeof rows>();
    for (const r of rows) m.set(r.materialId, [...(m.get(r.materialId) ?? []), r]);
    return [...m.entries()];
  }, [rows]);
  // No board names its edge band yet: the summary says so once instead of under every board.
  const allUnnamed = useMemo(() => {
    const bs = byMat.map(([, list]) => boardBands(list));
    return bs.some((b) => b.unnamed) && bs.every((b) => !b.bands.length && !b.fronts.length);
  }, [byMat]);
  const tabRow = rows.some((r) => r.panelIds[0] === activeRow)
    ? activeRow
    : byMat[0]?.[1][0]?.panelIds[0];
  const total = rows.reduce((n, r) => n + r.quantity, 0);
  const { bought, ready, failed } = useBought(
    view.mode === 'project' && !readOnly ? project : null,
  );
  // Totals are of what is cut; the bought parts stay listed.
  const cut = useMemo(() => toCut(rows, bought), [rows, bought]);
  const bands = useMemo(() => bandMetersFromRows(cut), [cut]);
  const boughtInOrder = regencyBought(view.cutRows, bought);
  const noRegencyCode = regencyUnmapped(view.cutRows);
  const notCarried = regencyUncarried(view.cutRows);
  const solidLeftOut = regencySolidLeftOut(view.cutRows);

  const setPrinting = useUi((s) => s.setPrinting);
  const printWith = useUi((s) => s.printWith);
  // The last render only when it was made of what is open now; else the 3D still or the front view (ADR-260).
  const lastRender = useUi((s) => s.lastRender);
  const lastRenderOf = useUi((s) => s.lastRenderOf);
  const shownId = useDesign((s) => (s.project && !s.editingItemId ? s.project.id : s.design.id));
  const render = lastRenderOf === shownId ? lastRender : null;
  // A project with nothing in it has nothing to save, print or render (layout review V16).
  const empty = useDesign(
    (s) => !!s.project && !s.editingItemId && !s.project.items.length && !s.project.models?.length,
  );
  const why = blocked ? t('Fix the problems listed under Checks first') : undefined;

  if (empty)
    return (
      <div className="parts">
        <div className="empty center">
          <Icon name="project" />
          <p>{t('Add a piece to see its parts.')}</p>
          {!readOnly && <AddPieceButton />}
        </div>
      </div>
    );

  return (
    <div className="parts">
      <div className="out-actions">
        <button
          type="button"
          className="btn primary"
          disabled={blocked || !ready}
          title={why ?? t('Download the parts list as CSV (in the print language)')}
          onClick={() =>
            download(
              `${fileName(view.title)}-parts.csv`,
              cutlistCsvRo(
                view.cutRows,
                // Project labels start with the piece name, printed in the print language (ADR-212).
                view.mode === 'project' && project
                  ? printPieceNames(project.items.map((i) => i.design))
                  : undefined,
                bought,
              ),
              'text/csv;charset=utf-8',
            )
          }
        >
          <Icon name="download" />
          {t('Download CSV')}
        </button>
        <button
          type="button"
          className="btn outline"
          disabled={blocked || !ready}
          title={why ?? t('Print the cutting sheet (in the print language, A4) or save it as PDF')}
          onClick={() => setPrinting(true)}
        >
          <Icon name="printer" />
          {t('Print')}
        </button>
        <ExportMenu>
          <button
            type="button"
            className="btn outline"
            disabled={blocked || !ready}
            title={
              why ??
              t('Download the parts as a Regency cutting order (xlsx, Regency template columns)')
            }
            onClick={() =>
              download(
                `${fileName(view.title)}-regency.xlsx`,
                regencyOrderXlsx(
                  view.cutRows,
                  view.mode === 'project' && project
                    ? printPieceNames(project.items.map((i) => i.design))
                    : undefined,
                  bought,
                ),
                'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
              )
            }
          >
            <Icon name="download" />
            {t('Regency order')}
          </button>
          <button
            type="button"
            className="btn outline"
            disabled={blocked}
            title={
              why ??
              t('Print one page for your client: a picture, the pieces and the estimated price')
            }
            onClick={() =>
              // The last render of this session, else a still of the open 3D view, else the front view (ADR-206).
              printWith('client', { client: render ?? captureStill() })
            }
          >
            <Icon name="printer" />
            {t('Client sheet')}
          </button>
          {/* Render lives beside Client sheet, whose picture it makes (user 2026-12-07). */}
          <button
            type="button"
            className="btn outline"
            title={t('Render a photo-quality picture. Best on a laptop; a phone may be slow.')}
            onClick={() => useUi.getState().setRenderOpen(true)}
          >
            <Icon name="camera" />
            {t('Render')}
          </button>
        </ExportMenu>
      </div>
      {blocked && (
        <p className="alert error blocked">
          <Icon name="alert-circle" className="sm" />
          <span>
            {view.mode === 'project'
              ? t('This project has problems (see Checks). Fix them before cutting.')
              : t('This design has problems (see Checks). Fix them before cutting.')}
          </span>
        </p>
      )}
      <p className="summary">
        {t('{total|# part|# parts} in {n|# material|# materials}.', { total, n: byMat.length })}
        {ownedCount > 0 && ` ${t('{n} owned, not cut.', { n: ownedCount })}`}
        {allUnnamed && t(' Edge bands are not named yet.')}{' '}
        <InfoTip label={t('About the parts list')} align="start">
          {t('Sizes are finished sizes; edges marked for banding.')}
        </InfoTip>
      </p>
      {failed && <p className="hint warn">{t('Seller products could not be loaded.')}</p>}
      {!blocked && boughtInOrder > 0 && (
        <p className="hint warn">
          {t(
            'Regency order: {n|# part is|# parts are} bought, not cut; marked in the name column.',
            {
              n: boughtInOrder,
            },
          )}
        </p>
      )}
      {!blocked && noRegencyCode > 0 && (
        <p className="hint warn">
          {t(
            'Regency order: {n|# row has|# rows have} banded edges without a Regency code; those edge cells stay empty.',
            { n: noRegencyCode },
          )}
        </p>
      )}
      {!blocked && notCarried > 0 && (
        <p className="hint warn">
          {t(
            'Regency order: {n|# row has|# rows have} holes, cut-outs, joints or a shaped outline that the file does not carry.',
            { n: notCarried },
          )}
        </p>
      )}
      {!blocked && solidLeftOut > 0 && (
        <p className="hint warn">
          {t(
            'Regency order: {n|# solid-timber part is|# solid-timber parts are} left out; see “Solid timber to buy” below.',
            { n: solidLeftOut },
          )}
        </p>
      )}
      {rows.some((r) => hasPinNote(r.drilling)) && <p className="hint warn">{pinWarning()}</p>}
      {!!view.fixings?.tooShort && (
        <p className="hint warn">
          {t(
            '{n|# joint is|# joints are} shorter than twice your distance from each end: no drilling positions there.',
            { n: view.fixings.tooShort },
          )}
        </p>
      )}
      {!!view.fixings?.backsNotDrawn && (
        <p className="hint warn">
          {t(
            '{n|# back is|# backs are} too small for your distance from the edges, or not a rectangle: no drilling positions there.',
            { n: view.fixings.backsNotDrawn },
          )}
        </p>
      )}
      {!readOnly && rows.length > 0 && (
        <button
          type="button"
          className="btn sm ghost own-toggle"
          aria-pressed={owning}
          onClick={() => setOwning(!owning)}
        >
          {owning ? t('Done marking owned parts') : t('I own some of these…')}
        </button>
      )}
      {byMat.map(([mid, list]) => {
        const name = tr(list[0].materialName);
        // Said once in the summary when no board names its band yet (G-059), else per board.
        const bandText = allUnnamed ? null : boardBandText(list);
        return (
          <table key={mid} className="cut">
            <caption>
              <strong>{name}</strong>
              <span>
                {t('{n} m²', { n: formatNumber(areaM2(cut, mid), 2) })}
                {bands.get(mid)
                  ? t(', {n} m edge band', { n: formatNumber(bands.get(mid)!, 1) })
                  : ''}
                {list[0].grain ? t(', grain along length') : ''}
              </span>
              {bandText && <span className="band">{bandText}</span>}
            </caption>
            <thead>
              <tr>
                <th scope="col" className="num">
                  {t('Qty')}
                </th>
                <th scope="col" className="num">
                  {t('Length')}
                </th>
                <th scope="col" className="num">
                  {t('Width')}
                </th>
                <th scope="col">{t('Edges')}</th>
                <th scope="col">{t('Part')}</th>
              </tr>
            </thead>
            <tbody>
              {list.map((r) => {
                const on = r.panelIds.some((id) => highlight.includes(id));
                return (
                  <tr
                    key={r.panelIds[0]}
                    className={on ? 'on' : ''}
                    data-part-row
                    tabIndex={r.panelIds[0] === tabRow ? 0 : -1}
                    onKeyDown={partRowKeys}
                    onMouseEnter={() => setHighlight(r.panelIds)}
                    onMouseLeave={() => setHighlight([])}
                    onFocus={() => {
                      setActiveRow(r.panelIds[0]);
                      setHighlight(r.panelIds);
                    }}
                    onBlur={() => setHighlight([])}
                  >
                    <td className="num">{r.quantity}</td>
                    <td className="num">{r.length}</td>
                    <td className="num">{r.width}</td>
                    <td>
                      <EdgeMark l={r.edgesL} w={r.edgesW} />
                    </td>
                    <td className="labels">
                      {r.labels.map((l) => tr(l)).join(', ')}
                      {boughtMark(r, bought) && (
                        <span className="drill">
                          <strong>{boughtMark(r, bought)}</strong>
                        </span>
                      )}
                      {r.drilling && (
                        <span className="drill">
                          {t('Drill: {what}', { what: drillingOnScreen(r.drilling) })}
                        </span>
                      )}
                      <FixingSketch
                        part={r.panelIds
                          .map((id) => view.fixings?.parts.get(id))
                          .find((x) => x !== undefined)}
                      />
                      {!readOnly &&
                        keyOf.get(r) !== undefined &&
                        (owning || !!view.owned.marks[keyOf.get(r)!]) && (
                          <button
                            type="button"
                            className="btn sm ghost own-btn"
                            tabIndex={r.panelIds[0] === tabRow ? 0 : -1}
                            onClick={() => void askOwned(keyOf.get(r)!)}
                          >
                            {view.owned.marks[keyOf.get(r)!]
                              ? t('Change owned…')
                              : t('I own this…')}
                          </button>
                        )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        );
      })}
      {(view.owned.owned.length > 0 || view.owned.unmatched.length > 0) && (
        <section className="owned" aria-label={t('Already owned')}>
          <h3 className="list-head">{t('Already owned')}</h3>
          <ul>
            {view.owned.owned.map((e, i) => (
              <li key={`${e.key}:${i}`}>
                <span>
                  {t('{n} × {parts}, {size}, {board}', {
                    n: e.owned,
                    parts: e.row.labels.map((l) => tr(l)).join(', '),
                    size: ownedSize(e.key),
                    board: tr(e.row.materialName),
                  })}
                </span>
                {!readOnly && (
                  <>
                    <button
                      type="button"
                      className="btn sm ghost"
                      onClick={() => void askOwned(e.key)}
                    >
                      {t('Change owned…')}
                    </button>
                    <button
                      type="button"
                      className="btn sm ghost"
                      onClick={() => setOwned(e.key, 0, view.owned.marks)}
                    >
                      {t('Not owned')}
                    </button>
                  </>
                )}
              </li>
            ))}
            {view.owned.unmatched.map((u) => (
              <li key={u.key} className="hint warn">
                <span>
                  {t(
                    '{n|# part marked as owned matches|# parts marked as owned match} nothing now: {size}',
                    {
                      n: u.count,
                      size: ownedSize(u.key),
                    },
                  )}
                </span>
                {!readOnly && (
                  <button
                    type="button"
                    className="btn sm ghost"
                    onClick={() => setOwned(u.key, 0, view.owned.marks)}
                  >
                    {t('Clear')}
                  </button>
                )}
              </li>
            ))}
          </ul>
        </section>
      )}
      <Lengths bought={bought} />
    </div>
  );
}

/** ↑/↓ move between the rows of every parts table, Home and End go to the first and last (A-A11Y-13). */
function partRowKeys(e: KeyboardEvent<HTMLTableRowElement>) {
  // Keys pressed on a control inside the row stay with that control.
  if (e.target !== e.currentTarget || e.altKey || e.ctrlKey || e.metaKey) return;
  const list = e.currentTarget.closest('.parts');
  const all = [...(list?.querySelectorAll<HTMLTableRowElement>('tr[data-part-row]') ?? [])];
  const at = all.indexOf(e.currentTarget);
  const to =
    e.key === 'ArrowUp'
      ? Math.max(at - 1, 0)
      : e.key === 'ArrowDown'
        ? Math.min(at + 1, all.length - 1)
        : e.key === 'Home'
          ? 0
          : e.key === 'End'
            ? all.length - 1
            : null;
  if (to === null || at < 0) return;
  e.preventDefault();
  all[to].focus();
}

/** Solid timber bought in lengths (ADR-038): first-fit packing per section, a heuristic. */
function Lengths({ bought }: { bought: ReadonlySet<string> }) {
  const view = useView();
  const groups = useMemo(() => {
    const mats = new Map(view.materials.map((m) => [m.id, m]));
    // Bought run parts take no length; they are named under the list (G-759).
    return lengthsList(
      withoutRunParts(view.cutRows, bought),
      (id) => mats.get(id)?.lengths ?? [2400, 3000],
      view.kerf,
    );
  }, [view, bought]);
  const left = boughtRows(view.cutRows, bought).filter((r) => r.solid);
  if (!groups.length) return <BoughtList rows={left} />;
  return (
    <section className="lengths" aria-label={t('Solid timber lengths')}>
      <div className="info-row">
        <h3 className="list-head">{t('Solid timber to buy')}</h3>
        <GuidanceTip topic={t('solid timber lengths')}>
          {t(
            'Parts packed into the lengths you can buy, longest first, with a {kerf} mm saw cut between parts. A quick heuristic, not an optimum.',
            { kerf: view.kerf },
          )}
        </GuidanceTip>
      </div>
      {groups.map((g) => (
        <table key={`${g.materialId}|${g.section}`} className="cut">
          <caption>
            <strong>{tr(g.materialName)}</strong>
            <span>
              {t('section {section} mm, {n|# length|# lengths}', {
                section: g.section,
                n: g.bars.length,
              })}
            </span>
          </caption>
          <thead>
            <tr>
              <th scope="col" className="num">
                {t('Length')}
              </th>
              <th scope="col">{t('Cut into')}</th>
              <th scope="col" className="num">
                {t('Left over')}
              </th>
            </tr>
          </thead>
          <tbody>
            {g.bars.map((b, i) => (
              <tr key={i}>
                <td className="num">{b.stock}</td>
                <td className="labels">
                  {b.parts
                    .map((p) => `${p.length} (${p.labels.map((l) => tr(l)).join(' / ')})`)
                    .join(' + ')}
                </td>
                <td className="num">{b.waste}</td>
              </tr>
            ))}
            {g.tooLong.map((p, i) => (
              <tr key={`long-${i}`} className="too-long">
                <td className="num">—</td>
                <td className="labels">
                  {t('{length} ({part}) is longer than any length you buy', {
                    length: p.length,
                    part: p.labels.map((l) => tr(l)).join(' / '),
                  })}
                </td>
                <td />
              </tr>
            ))}
          </tbody>
        </table>
      ))}
    </section>
  );
}

/**
 * Drilling positions on a part's outline (ADR-209): dots where the user's fixings go, from their fastener and edge
 * distance, labelled guidance. The longer side is drawn across. No diameter, depth or screw (ADR-010).
 */
function FixingSketch({ part }: { part?: FixingPart }) {
  if (!part || !part.at.length) return null;
  const wide = part.u >= part.v;
  const W = wide ? part.u : part.v,
    H = wide ? part.v : part.u;
  const r = Math.max(W, H) / 60;
  return (
    <span className="fixing-sketch">
      <svg viewBox={`${-r * 2} ${-r * 2} ${W + r * 4} ${H + r * 4}`} aria-hidden="true">
        <rect x={0} y={0} width={W} height={H} className="outline" />
        {part.at.map(([u, v], i) => (
          <circle key={i} cx={wide ? u : v} cy={H - (wide ? v : u)} r={r} className="dot" />
        ))}
      </svg>
      <span className="hint">{t('Guidance: drilling positions from your values')}</span>
    </span>
  );
}

/** Small rectangle with the banded edges drawn heavy: long sides = length edges, short sides = width edges. */
function EdgeMark({ l, w }: { l: number; w: number }) {
  return (
    <span className="edgemark" title={t('Banded: {l} along length, {w} along width', { l, w })}>
      <svg viewBox="0 0 30 16" aria-hidden="true">
        <rect x="3" y="3" width="24" height="10" className="e-body" />
        <line x1="3" y1="3" x2="27" y2="3" className={l >= 1 ? 'e-on' : 'e-off'} />
        <line x1="3" y1="13" x2="27" y2="13" className={l >= 2 ? 'e-on' : 'e-off'} />
        <line x1="3" y1="3" x2="3" y2="13" className={w >= 1 ? 'e-on' : 'e-off'} />
        <line x1="27" y1="3" x2="27" y2="13" className={w >= 2 ? 'e-on' : 'e-off'} />
      </svg>
      <span className="e-text">{t('L{l} W{w}', { l, w })}</span>
    </span>
  );
}

function Hardware() {
  const items = useView().hardware;
  if (!items.length)
    return (
      <div className="hardware">
        <p className="empty center">
          <Icon name="box" />
          {t('No hardware needed yet. Add drawers, doors or a hanging rail.')}
        </p>
        <FastenerCounts />
      </div>
    );
  return (
    <div className="hardware">
      <div className="info-row end">
        <GuidanceTip topic={t('hardware counts')} align="end">
          {t(
            "Screws and connectors are counted below only as joints (guidance), except screwed joints a design names (their screws are your choice). Hinge and shelf-pin counts follow common guidance; the maker's datasheet decides.",
          )}
        </GuidanceTip>
      </div>
      <table className="cut items">
        <thead>
          <tr>
            <th scope="col" className="num">
              {t('Qty')}
            </th>
            <th scope="col">{t('Item')}</th>
            <th scope="col" className="num">
              {t('Size')}
            </th>
            <th scope="col">{t('Note')}</th>
          </tr>
        </thead>
        <tbody>
          {items.map((h, i) => (
            <tr key={i}>
              <td className="num">{h.quantity}</td>
              <td>
                <HardwareItemCell h={h} />
              </td>
              <td className="num">{h.sizeMm ? t('{n} mm', { n: h.sizeMm }) : ''}</td>
              <td className="note">{h.note ? tr(h.note) : h.note}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <FastenerCounts />
    </div>
  );
}

function Checks() {
  const view = useView();
  const diags = view.diagnostics;
  const select = useDesign((s) => s.select);
  const selectItem = useDesign((s) => s.selectItem);
  const productId = useDesign((s) => s.design.product.id);
  const setHighlight = useDesign((s) => s.setHighlight);
  const projectModel = useDesign((s) => s.projectModel);
  const projectId = useDesign((s) => s.project?.id);
  const showProblem = useProblem((s) => s.show);
  const go = (nodeId?: string) =>
    view.mode === 'project'
      ? selectItem(nodeId ?? null)
      : select(nodeId && nodeId !== productId ? nodeId : null);
  // An empty project has nothing to check yet: no "No problems found" over zero parts (G-059).
  if (!diags.length && view.mode === 'project' && !projectModel?.pieces.length)
    return (
      <div className="empty center">
        <Icon name="info" />
        <p>{t('Nothing to check yet. Add a piece first.')}</p>
        <AddPieceButton />
      </div>
    );
  if (!diags.length)
    return (
      <p className="empty ok center">
        <Icon name="check" />
        {t('No problems found. Parts fit, nothing overlaps, every size is a whole millimetre.')}
      </p>
    );
  const sorted = [...diags].sort((a, b) =>
    a.severity === b.severity ? 0 : a.severity === 'error' ? -1 : 1,
  );
  return (
    <ul className="checks">
      {sorted.map((d, i) => (
        <li key={i} className={d.severity}>
          <button
            type="button"
            onClick={() => {
              go(d.nodeId);
              // A project problem with a place (ADR-071): outline it on the plan, offer repairs, light its panels.
              if (view.mode === 'project' && projectModel && projectId && d.itemIds?.length) {
                setHighlight(problemPanels(projectModel, d));
                showProblem(d, projectId);
              } else setHighlight(d.panelIds ?? []);
            }}
          >
            <Icon
              name={d.severity === 'error' ? 'alert-circle' : 'alert-triangle'}
              className="sm"
            />
            <span>
              <span className="sev">{d.severity === 'error' ? t('Problem') : t('Check')}</span>
              {tr(d.message)}
              {view.mode === 'project' && d.itemIds?.length ? (
                <span className="check-more">
                  {mayRepair(d) ? t('Show on the plan and see repairs') : t('Show on the plan')}
                </span>
              ) : null}
            </span>
          </button>
        </li>
      ))}
    </ul>
  );
}
