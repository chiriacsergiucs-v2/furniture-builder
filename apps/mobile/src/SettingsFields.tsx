// ADR-326: the fields Settings is built from.
import { t } from '@furniture-builder/i18n';
import { useState, type ReactNode } from 'react';
import { Alert } from 'react-native';
import { Button } from './Button';
import type { Edit } from './edit';
import { Commit, Input, Note } from './form';
import { ranged } from './pieceSettings';

/** Applies an edit, or shows why not. `round` changes with each try, so a refused text goes back to the stored one. */
export type Apply = (edit: Edit) => void;

export function Mm(props: {
  label: string;
  value: number;
  min: number;
  max: number;
  round: number;
  apply: Apply;
  edit: (v: number) => Edit;
  /** False for a count or an angle. */
  mm?: boolean;
}) {
  return (
    <Commit
      key={`${props.value}:${props.round}`}
      label={props.mm === false ? props.label : `${props.label}, mm`}
      value={String(props.value)}
      number
      onCommit={(text) => props.apply(ranged(text, props.min, props.max, props.edit))}
    />
  );
}

/** A part of a long screen, opened on demand. */
export function Fold({ title, children }: { title: string; children: ReactNode }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <Button label={title} name={title} toggle on={open} onPress={() => setOpen(!open)} />
      {open && children}
    </>
  );
}

/** A native confirm before something is removed. */
export function confirmRemove(message: string, label: string, run: () => void) {
  Alert.alert(message, undefined, [
    { text: t('Cancel'), style: 'cancel' },
    { text: label, style: 'destructive', onPress: run },
  ]);
}

/** How many matches are listed; a longer list is narrowed by typing. */
const SHOWN = 30;

/** One choice out of a long list: opened on demand, searched by text. */
export function Picker<T extends { id: string }>(props: {
  title: string;
  items: T[];
  text: (item: T) => string;
  noneLabel: string;
  onPick: (item: T | undefined) => void;
}) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  if (!open) return <Button label={props.title} onPress={() => setOpen(true)} />;
  const q = query.trim().toLowerCase();
  const found = props.items.filter((x) => props.text(x).toLowerCase().includes(q));
  const pick = (item: T | undefined) => {
    setOpen(false);
    setQuery('');
    props.onPick(item);
  };
  return (
    <>
      <Input label={props.title} value={query} onChangeText={setQuery} />
      <Button label={props.noneLabel} onPress={() => pick(undefined)} />
      {found.slice(0, SHOWN).map((x) => (
        <Button key={x.id} label={props.text(x)} onPress={() => pick(x)} />
      ))}
      {found.length > SHOWN && (
        <Note>{t('{n} more; type to narrow the list', { n: found.length - SHOWN })}</Note>
      )}
      <Button label={t('Cancel')} onPress={() => setOpen(false)} />
    </>
  );
}
