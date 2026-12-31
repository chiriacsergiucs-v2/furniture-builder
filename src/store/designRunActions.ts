import { SCHEMA_VERSION } from '@furniture-builder/core/design';
import { withOwned } from '@furniture-builder/core/owned';
import {
  applyFinish,
  applyMaterial,
  putPartBoard,
  putProjectPartBoard,
  withoutPartBoard,
  putRoleBoards,
  RUN_ROLES,
  type RunRole,
  roleName,
  type MaterialRole,
} from '@furniture-builder/core/finish';
import { withCommonBand, withCommonPanel } from '@furniture-builder/core/common';
import { withSharedSides } from '@furniture-builder/core/shared';
import {
  connect,
  connectionCheck,
  connectWall,
  disconnect,
  disconnectWall,
  isConnected,
  wallAgainst,
  wallsOf,
} from '@furniture-builder/core/connections';
import { applyStyle } from '@furniture-builder/core/styles';
import {
  withHob,
  withoutHob,
  withoutRunHandle,
  withoutRunPart,
  withoutRunRequest,
  withoutSink,
  withRunHandle,
  withRunRequest,
  withRunSettings,
  withSink,
  withSuggestedRunParts,
  withWorktopEdge,
  withWorktopJoint,
} from '@furniture-builder/core/projectRuns';
import { t } from '@furniture-builder/i18n';
import type { State, StoreHelpers } from './designState';

type RunActions = Pick<
  State,
  | 'applyStyle'
  | 'suggestRunParts'
  | 'removeRunPart'
  | 'setRunRequest'
  | 'removeRunRequest'
  | 'setRunHandle'
  | 'removeRunHandle'
  | 'setSink'
  | 'removeSink'
  | 'setHob'
  | 'removeHob'
  | 'setWorktopJoint'
  | 'setWorktopEdge'
  | 'setRunSettings'
  | 'applyMaterial'
  | 'setCommon'
  | 'setCommonBand'
  | 'setShared'
  | 'fillRoom'
  | 'setConnected'
  | 'setAgainstWall'
  | 'clearPartBoard'
  | 'setOwnedParts'
  | 'applyFinish'
>;

/** The run, material and common-panel actions, split out of designStore.ts. */
export function runActions(h: StoreHelpers): RunActions {
  const { set, get, commit, commitApplied, commitProject } = h;
  return {
    applyStyle: (id, style, scope) => {
      const p = get().project;
      if (!p) return { applied: [], skipped: [] };
      const r = applyStyle(p, id, style, scope, get().selectedItemIds);
      return commitApplied(p, r, t('Apply style {name}', { name: style.name }), [
        'boardsLocked',
        'constructionLocked',
      ]);
    },
    suggestRunParts: () => {
      const p = get().project;
      if (!p) return;
      commitProject(withSuggestedRunParts(p));
    },
    removeRunPart: (id) => {
      const p = get().project;
      if (!p?.runParts?.some((r) => r.id === id)) return;
      commitProject(withoutRunPart(p, id));
    },
    setRunRequest: (r) => {
      const p = get().project;
      if (p) commitProject(withRunRequest(p, r));
    },
    removeRunRequest: (key) => {
      const p = get().project;
      if (p?.runRequests) commitProject(withoutRunRequest(p, key));
    },
    setRunHandle: (rh) => {
      const p = get().project;
      if (p) commitProject(withRunHandle(p, rh));
    },
    removeRunHandle: (id) => {
      const p = get().project;
      if (p?.runHandles) commitProject(withoutRunHandle(p, id));
    },
    setSink: (sk) => {
      const p = get().project;
      if (p) commitProject(withSink(p, sk));
    },
    removeSink: (id) => {
      const p = get().project;
      if (p?.sinks) commitProject(withoutSink(p, id));
    },
    setHob: (hb) => {
      const p = get().project;
      if (p) commitProject(withHob(p, hb));
    },
    removeHob: (id) => {
      const p = get().project;
      if (p?.hobs) commitProject(withoutHob(p, id));
    },
    setWorktopJoint: (j) => {
      const p = get().project;
      if (p) commitProject(withWorktopJoint(p, j));
    },
    setWorktopEdge: (e) => {
      const p = get().project;
      if (p) commitProject(withWorktopEdge(p, e));
    },
    setRunSettings: (patch) => {
      const p = get().project;
      if (p) commitProject(withRunSettings(p, patch));
    },
    applyMaterial: (id, allRoles, board, scope, panelId, band, force) => {
      const p = get().project;
      const roles = allRoles.filter((r): r is MaterialRole => !RUN_ROLES.includes(r as RunRole));
      if (!id || !p || get().editingItemId === id) {
        // The open piece: one part, or every role it has parts for.
        const d = get().design;
        if (scope === 'part') {
          if (!panelId) return { applied: [], skipped: [] };
          const why = commit(putPartBoard(d, panelId, board, band));
          return why ? { applied: [], skipped: [why] } : { applied: [panelId], skipped: [] };
        }
        const r = putRoleBoards(d, roles, board, band, force);
        const why = r.applied.length ? commit(r.design) : null;
        return {
          applied: r.applied.length && !why ? [d.name] : [],
          skipped: [...r.skipped.map(roleName), ...(why ? [why] : [])],
        };
      }
      if (scope === 'part') {
        const put = panelId ? putProjectPartBoard(p, id, panelId, board, band) : undefined;
        if (!put) return { applied: [], skipped: [] };
        const why = commitProject(put.project, t('Apply material'));
        return why ? { applied: [], skipped: [why] } : { applied: [put.label], skipped: [] };
      }
      const r = applyMaterial(p, id, allRoles, board, scope, get().selectedItemIds, band, force);
      return commitApplied(p, r, t('Apply material'), ['boardsLocked']);
    },
    setCommon: (kind, on) => {
      const p = get().project;
      const ids = get().selectedItemIds.filter((id) => p?.items.some((i) => i.id === id));
      if (!p || ids.length < 2) return t('Select two or more items standing side by side.');
      const res = withCommonPanel(p, ids, kind, on);
      if (res.reason !== null) return res.reason;
      commitProject(res.project, kind === 'top' ? t('Common top') : t('Common bottom'));
      return '';
    },
    setCommonBand: (commonId, band) => {
      const p = get().project;
      if (p) commitProject(withCommonBand(p, commonId, band), t('Edge band'));
    },
    setShared: (on) => {
      const p = get().project;
      const ids = get().selectedItemIds.filter((id) => p?.items.some((i) => i.id === id));
      if (!p || ids.length < 2) return t('Select two or more items standing side by side.');
      const res = withSharedSides(p, ids, on);
      if (res.reason !== null) return res.reason;
      commitProject(res.project, t('Shared sides'));
      return '';
    },
    fillRoom: (mix) => {
      const p = get().project;
      if (!p || !mix.items.length) return [];
      commitProject({ ...p, items: [...p.items, ...mix.items] }, t('Fill the room'));
      const ids = mix.items.map((i) => i.id);
      get().selectItems(ids);
      return ids;
    },
    setConnected: (on) => {
      const p = get().project;
      const ids = get().selectedItemIds.filter((id) => p?.items.some((i) => i.id === id));
      if (!p || ids.length !== 2) return t('Select exactly two pieces standing side by side.');
      const [a, b] = ids;
      if (on) {
        // The kind the check finds: side by side, in the corner or stacked (ADR-207).
        const { reason, kind } = connectionCheck(p, a, b, get().projectModel?.pieces);
        if (reason) return reason;
        if (!isConnected(p, a, b)) commitProject(connect(p, a, b, kind), t('Connect'));
      } else if (isConnected(p, a, b)) commitProject(disconnect(p, a, b), t('Disconnect'));
      return '';
    },
    setAgainstWall: (id, on) => {
      const p = get().project;
      if (!p || !p.items.some((i) => i.id === id)) return t('No project is open.');
      if (!on) {
        const next = disconnectWall(p, id);
        if (next !== p) commitProject(next, t('Off the wall'));
        return '';
      }
      if (wallsOf(p, id).length) return '';
      const { wall, reason } = wallAgainst(p, id, get().projectModel?.pieces);
      if (wall === null) {
        if (reason) set({ notice: reason });
        return reason ?? '';
      }
      commitProject(connectWall(p, id, wall), t('Against the wall'));
      return '';
    },
    setOwnedParts: (key, count, marks) => {
      const p = get().project;
      // The project's marks in the project view; a piece open for editing, and a single piece, keep their own.
      if (p && !get().editingItemId) {
        const owned = withOwned(marks ?? p.ownedParts, key, count);
        const { ownedParts: _was, ...rest } = p;
        void _was;
        return commitProject(owned ? { ...rest, ownedParts: owned } : rest, t('Owned parts'));
      }
      const d = get().design;
      const owned = withOwned(marks ?? d.ownedParts, key, count);
      const { ownedParts: _was, ...rest } = d;
      void _was;
      return commit({
        ...rest,
        schemaVersion: SCHEMA_VERSION,
        ...(owned ? { ownedParts: owned } : {}),
      });
    },
    clearPartBoard: (id, panelId) => {
      const p = get().project;
      if (!id || !p || get().editingItemId === id) return get().setPartMaterial(panelId, null);
      return commitProject(
        {
          ...p,
          items: p.items.map((i) =>
            i.id === id ? { ...i, design: withoutPartBoard(i.design, panelId) } : i,
          ),
        },
        t('Clear part board'),
      );
    },
    applyFinish: (id, role, board, scope) => {
      const p = get().project;
      if (!p) return { applied: [], skipped: [] };
      const r = applyFinish(p, id, role, board, scope, get().selectedItemIds);
      return commitApplied(p, r, t('Apply finish'), ['boardsLocked']);
    },
  };
}
