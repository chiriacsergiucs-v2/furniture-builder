// ADR-326: pictures and 3D models kept on this phone, as rows in the web app's `images` and `models` shapes, so a
// backup carries them both ways. Every rule of what a row may hold is the shared one. No expo or react-native here.
import { decodeRow, encodeRow } from '@furniture-builder/core/backup';
import {
  modelRowProblems,
  type ModelFormat,
  type ModelSize,
} from '@furniture-builder/core/model3d';
import { imageRowProblems } from '@furniture-builder/core/surface';

export interface StoredImage {
  id: string;
  name: string;
  type: string;
  width: number;
  height: number;
  bytes: ArrayBuffer;
  createdAt: string;
}

export interface StoredModel {
  id: string;
  name: string;
  format: ModelFormat;
  bytes: ArrayBuffer;
  size: ModelSize;
  triangles: number;
  createdAt: string;
}

/**
 * The 3D models the phone keeps, in bytes of their files together. A software limit of this app, not a spec: a backup
 * holds them as text and a phone reads at most 100 MB of it (`importBackup.ts`).
 */
export const MAX_STORED_MODELS = 60 * 1024 * 1024;

function read<T>(text: string | undefined, problems: (x: unknown) => string[]): T | undefined {
  if (text === undefined) return undefined;
  try {
    const row = decodeRow(text);
    return problems(row).length ? undefined : (row as T);
  } catch {
    return undefined;
  }
}

export const readImage = (text: string | undefined): StoredImage | undefined =>
  read<StoredImage>(text, imageRowProblems);

export const readModel = (text: string | undefined): StoredModel | undefined =>
  read<StoredModel>(text, modelRowProblems);

export const rowText = (row: StoredImage | StoredModel): string => encodeRow(row);
