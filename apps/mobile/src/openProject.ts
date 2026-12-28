// The project last opened on Projects: the Catalog adds to it, and an import or a new project asks Projects to show it.
import type { Project } from '@furniture-builder/core/projectDoc';
import { phone } from './device';

const KEY = 'open-project';

export const rememberProject = (id: string) => {
  phone.saveSetting(KEY, id);
};

export function openedProject(): Project | undefined {
  const id = phone.setting(KEY);
  return id ? phone.load().projects.find((x) => x.key === id)?.project : undefined;
}

let wanted: string | undefined;

/** Projects opens this one when it is next shown. */
export const wantProject = (id: string | undefined) => {
  wanted = id;
};

export const wantedProject = () => wanted;
