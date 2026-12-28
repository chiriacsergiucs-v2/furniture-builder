// ADR-326: the boards of a piece and the person's decor and band lists (web Settings, ADR-049, ADR-212). Only what
// their own files hold is offered; nothing is filled in (ADR-010).
import {
  BAND_COLUMNS,
  DECOR_COLUMNS,
  parseBandList,
  parseDecorList,
} from '@furniture-builder/core/materials';
import { kerfOf } from '@furniture-builder/core/design';
import type { Design } from '@furniture-builder/core/types';
import { t } from '@furniture-builder/i18n';
import { useRef, useState } from 'react';
import { Alert } from 'react-native';
import { Button } from './Button';
import { phone, pickText } from './device';
import { Commit, Heading, Line, Note, Status } from './form';
import { addBoard, setKerf } from './pieceSettings';
import { BoardFields } from './SettingsBoard';
import type { Apply } from './SettingsFields';

export function Boards({ design, round, apply }: { design: Design; round: number; apply: Apply }) {
  const [lists, setLists] = useState(() => ({ decors: phone.decors(), bands: phone.bands() }));
  const reread = () => setLists({ decors: phone.decors(), bands: phone.bands() });
  const { decors, bands } = lists;

  return (
    <>
      <Heading>{t('Boards, sheets and saw cut')}</Heading>
      <Commit
        key={`${design.id}:kerf:${kerfOf(design)}:${round}`}
        label={`${t('Saw cut (kerf)')}, mm`}
        value={String(kerfOf(design))}
        number
        onCommit={(text) => apply(setKerf(design, text))}
      />
      {design.materials.map((m) => (
        <BoardFields
          key={`${design.id}:${m.id}`}
          design={design}
          material={m}
          decors={decors}
          bands={bands}
          round={round}
          apply={apply}
        />
      ))}
      <Button label={t('Add a board')} onPress={() => apply(addBoard(design))} />

      <ListFile
        table="decors"
        current={
          decors.length
            ? t('Decor list: {list}, {n|# decor|# decors}.', {
                list: decors[0]!.list,
                n: decors.length,
              })
            : t('Decor list: none.')
        }
        columns={t(
          'Import your own CSV with the columns {columns} (whole mm, #rrggbb) to choose decors on the boards.',
          { columns: DECOR_COLUMNS },
        )}
        has={decors.length > 0}
        onDone={reread}
      />
      <ListFile
        table="bands"
        current={
          bands.length
            ? t('Band list: {list}, {n|# band|# bands}.', {
                list: bands[0]!.list,
                n: bands.length,
              })
            : t('Band list: none.')
        }
        columns={t(
          'Import your own CSV with the columns {columns} (thickness in mm with one decimal, width whole mm, #rrggbb; decor optional) to pick bands in each board’s edge band.',
          { columns: BAND_COLUMNS },
        )}
        has={bands.length > 0}
        onDone={reread}
      />
    </>
  );
}

/** Import a list from a CSV file, or remove the one kept. */
/** Far above a maker's decor list; more freezes the screen. */
const MAX_LIST_ROWS = 10_000;

function ListFile(props: {
  table: 'decors' | 'bands';
  current: string;
  columns: string;
  has: boolean;
  onDone: () => void;
}) {
  const decor = props.table === 'decors';
  const [message, setMessage] = useState<{ ok: boolean; text: string }>();
  const working = useRef(false);

  const importFile = async () => {
    if (working.current) return;
    working.current = true;
    setMessage(undefined);
    let name = '';
    try {
      const picked = await pickText();
      if (picked.kind === 'cancelled') return;
      name = picked.name;
      if (picked.kind === 'too-large')
        return setMessage({ ok: false, text: t('That file is too large to import (over 20 MB).') });
      const parsed = decor ? parseDecorList(picked.text, name) : parseBandList(picked.text, name);
      const rows = 'decors' in parsed ? parsed.decors : parsed.bands;
      const problems = parsed.problems.slice(0, 4).join(' ');
      if (rows.length > MAX_LIST_ROWS)
        return setMessage({ ok: false, text: t('That list is too long to import.') });
      if (!rows.length)
        return setMessage({
          ok: false,
          text: decor
            ? t('No decors imported. {problems}', { problems })
            : t('No bands imported. {problems}', { problems }),
        });
      if (!phone.replaceList(props.table, rows))
        return setMessage({
          ok: false,
          text: decor
            ? t('The decor list could not be saved on this device.')
            : t('The band list could not be saved on this device.'),
        });
      props.onDone();
      const done = decor
        ? t('{n|# decor|# decors} imported from {file}.', { n: rows.length, file: name })
        : t('{n|# band|# bands} imported from {file}.', { n: rows.length, file: name });
      const skipped = parsed.problems.length
        ? ` ${t('{n|# row|# rows} skipped: {problems}', { n: parsed.problems.length, problems })}`
        : '';
      setMessage({ ok: !skipped, text: done + skipped });
    } catch {
      setMessage({ ok: false, text: t('{file} could not be read.', { file: name }) });
    } finally {
      working.current = false;
    }
  };

  const removeList = () =>
    Alert.alert(
      decor
        ? t('Remove the decor list from this device? Boards keep their names, colours and labels.')
        : t('Remove the band list from this device? Boards keep the bands already picked.'),
      undefined,
      [
        { text: t('Cancel'), style: 'cancel' },
        {
          text: t('Remove list'),
          style: 'destructive',
          onPress: () => {
            if (phone.replaceList(props.table, [])) {
              setMessage(undefined);
              props.onDone();
            } else
              setMessage({
                ok: false,
                text: decor
                  ? t('The decor list could not be removed on this device.')
                  : t('The band list could not be removed on this device.'),
              });
          },
        },
      ],
    );

  return (
    <>
      <Line>{props.current}</Line>
      {!props.has && <Note>{props.columns}</Note>}
      <Button
        label={decor ? t('Import decor list (CSV)') : t('Import band list (CSV)')}
        onPress={() => void importFile()}
      />
      {props.has && (
        <Button
          label={decor ? t('Remove decor list') : t('Remove band list')}
          onPress={removeList}
        />
      )}
      <Status text={message?.text} error={message && !message.ok} />
    </>
  );
}
