// Catalog › Highlights: the shipped wardrobe walls with a TV (N476). Each is a project template of separate pieces
// (ADR-060); a tap makes a project from it, saves it on this device and opens it, as a room preset does (ADR-210).
// With a project open, "Add to project" puts the wall's pieces right of the project's own (insertTemplate, ADR-123;
// G-668, user pick 2026-12-08 "Add beside Create").
import { useMemo, useRef, useState } from 'react';
import { t, tr } from '@furniture-builder/i18n';
import { TV_OPENING, TV_WALL, tvWallPresets, type TvWallPreset } from '../core/catalog/tvWalls';
import { projectFromTemplate } from '../core/projectTemplate';
import type { Project } from '../core/projectDoc';
import { useDesign } from '../store/designStore';
import { saveProject } from '../store/libraryStore';
import { Icon } from './icons';

/** Whether a wardrobe wall matches the catalog search (lower-case `q`; empty matches all). */
const tvWallMatches = (p: TvWallPreset, q: string) =>
  !q ||
  [p.name, p.summary, tr(p.name), tr(p.summary), 'tv', 'bedroom', 'wardrobe wall'].some((s) =>
    s.toLowerCase().includes(q),
  );

export function useTvWalls(q: string): TvWallPreset[] {
  const all = useMemo(() => tvWallPresets(), []);
  return useMemo(() => all.filter((p) => tvWallMatches(p, q)), [all, q]);
}

export function TvWalls({ presets, onDone }: { presets: TvWallPreset[]; onDone: () => void }) {
  const openProject = useDesign((s) => s.openProject);
  const projectOpen = useDesign((s) => s.project !== null);
  const insertTemplate = useDesign((s) => s.insertTemplate);
  const saving = useRef(false);
  const [error, setError] = useState<string | null>(null);
  // One tap makes one project; a retry after a failed save saves the same project again (ADR-193, ADR-248).
  const made = useRef<{ id: string; project: Project } | null>(null);
  const use = async (pr: TvWallPreset) => {
    if (saving.current) return;
    saving.current = true;
    try {
      const p =
        made.current?.id === pr.id
          ? made.current.project
          : projectFromTemplate(pr.template, tr(pr.name));
      made.current = { id: pr.id, project: p };
      await saveProject(p);
      made.current = null;
      setError(null);
      openProject(p);
      onDone();
    } catch {
      saving.current = false;
      setError(t('The project could not be saved in this browser’s storage.'));
    }
  };
  const add = (pr: TvWallPreset) => {
    const tpl = { ...pr.template, name: tr(pr.name) };
    if (!insertTemplate(tpl).length) return;
    onDone();
  };
  if (presets.length === 0) return null;
  const size = `${TV_WALL.width} × ${TV_WALL.height} × ${TV_WALL.depth}`;
  const tv = `${TV_OPENING.width} × ${TV_OPENING.height}`;
  return (
    <section className="catalog-group highlights" aria-label={t('Wardrobe walls with TV')}>
      <h2 className="group-head">{t('Wardrobe walls with TV')}</h2>
      <p className="sub">
        {projectOpen
          ? t(
              'For a bedroom wall: separate wardrobes around an open TV area. Each one opens as a new project or joins the open one.',
            )
          : t(
              'For a bedroom wall: separate wardrobes around an open TV area. Each one opens as a new project.',
            )}
      </p>
      <ul className="home-list" aria-label={t('Wardrobe walls with TV')}>
        {presets.map((pr) => (
          <li key={pr.id}>
            <button
              type="button"
              className="row-btn"
              aria-label={t('Create project {name}', { name: tr(pr.name) })}
              onClick={() => void use(pr)}
            >
              <span className="glyph">
                <Icon name="project" />
              </span>
              <span>
                <strong>{tr(pr.name)}</strong>
                <span className="sub">{tr(pr.summary)}</span>
                <span className="sub num">
                  {t('{n|# piece|# pieces}', { n: pr.template.items.length })}
                  {t(', {size} mm, TV area {tv} mm', { size, tv })}
                </span>
              </span>
              <Icon name="chevron-right" className="chev sm" />
            </button>
            {projectOpen && (
              <button
                type="button"
                className="btn sm outline tv-wall-add"
                aria-label={t('Add {name} to the open project', { name: tr(pr.name) })}
                onClick={() => add(pr)}
              >
                {t('Add to project')}
              </button>
            )}
          </li>
        ))}
      </ul>
      {error && (
        <p className="alert error" role="alert">
          {error}
        </p>
      )}
    </section>
  );
}
