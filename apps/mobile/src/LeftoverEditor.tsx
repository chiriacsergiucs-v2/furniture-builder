// The leftover pieces of each board laid out (ADR-302, a project's ADR-317), and a project's leftovers of boards no
// piece uses, moved to one that is (G-714). As `src/ui/Sheets.tsx`.
import { t, tr } from '@furniture-builder/i18n';
import { MAX_LEFTOVERS } from '@furniture-builder/core/design';
import { leftoverKeyLabel } from '@furniture-builder/core/projectDoc';
import type { Leftover, Material } from '@furniture-builder/core/types';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { Button } from './Button';
import { Choice, Commit, Heading, Line, Note, Row, Status } from './form';
import { newLeftover, parseSide, sideProblem } from './leftovers';

/** Why a change was refused; undefined when it was made. */
export type LeftoverChange = string | undefined;

export function LeftoverEditor(props: {
  boards: Material[];
  project: boolean;
  listOf: (m: Material) => Leftover[];
  orphans: { key: string; list: Leftover[] }[];
  save: (materialId: string, list: Leftover[]) => LeftoverChange;
  move: (from: string, to: string) => LeftoverChange;
  /** Takes back the last change; absent when there is none. */
  undo?: () => void;
}) {
  const { boards, orphans } = props;
  const [open, setOpen] = useState<string>();
  const [target, setTarget] = useState<Record<string, string>>({});
  const [problem, setProblem] = useState<{ at: string; text: string }>();
  const done = (at: string, text: LeftoverChange) =>
    setProblem(text === undefined ? undefined : { at, text });
  const nameOf = (m: Material) => t('{name}, {t} mm', { name: tr(m.name), t: m.thickness });
  if (!boards.length && !orphans.length) return null;

  return (
    <View style={styles.wrap}>
      <Heading>{t('Leftovers')}</Heading>
      <Note>
        {props.project
          ? t(
              "Pieces of this board you already have, for the whole project. Parts go on them first; only full sheets are bought. A piece's own leftovers count only when it is laid out alone.",
            )
          : t(
              'Pieces of this board you already have. Parts go on them first; only full sheets are bought.',
            )}
      </Note>
      {!!props.undo && (
        <Row>
          <Button
            label={t('Undo')}
            onPress={() => {
              setProblem(undefined);
              props.undo!();
            }}
          />
        </Row>
      )}
      {boards.map((m) => {
        const list = props.listOf(m);
        const shown = open === m.id;
        const side = (i: number, key: 'length' | 'width', label: string) => (
          <Commit
            key={`${m.id}-${i}-${key}-${list[i]![key]}`}
            label={label}
            number
            value={String(list[i]![key])}
            onCommit={(text) => {
              const n = parseSide(text, m);
              done(
                m.id,
                n === null
                  ? sideProblem(m)
                  : props.save(
                      m.id,
                      list.map((x, k) => (k === i ? { ...x, [key]: n } : x)),
                    ),
              );
            }}
          />
        );
        return (
          <View key={m.id} style={styles.wrap}>
            <Row>
              <Button
                label={`${nameOf(m)} · ${t('{n|# leftover|# leftovers}', { n: list.length })}`}
                toggle
                on={shown}
                onPress={() => setOpen(shown ? undefined : m.id)}
              />
            </Row>
            {shown && (
              <>
                {list.map((_, i) => (
                  <View key={i} style={styles.wrap}>
                    {side(
                      i,
                      'length',
                      m.grain
                        ? t('Leftover {n} length, along the grain', { n: i + 1 })
                        : t('Leftover {n} length', { n: i + 1 }),
                    )}
                    {side(i, 'width', t('Leftover {n} width', { n: i + 1 }))}
                    <Row>
                      <Button
                        label={t('Remove leftover {n}', { n: i + 1 })}
                        onPress={() =>
                          done(
                            m.id,
                            props.save(
                              m.id,
                              list.filter((_x, k) => k !== i),
                            ),
                          )
                        }
                      />
                    </Row>
                  </View>
                ))}
                <Note>{sideProblem(m)}</Note>
                <Row>
                  <Button
                    label={t('Add leftover')}
                    disabled={list.length >= MAX_LEFTOVERS}
                    onPress={() => done(m.id, props.save(m.id, [...list, newLeftover(m)]))}
                  />
                </Row>
              </>
            )}
            <Status error text={problem?.at === m.id ? problem.text : undefined} />
          </View>
        );
      })}
      {orphans.length > 0 && (
        <>
          <Heading>{t('Leftovers of boards no piece uses')}</Heading>
          <Note>
            {t(
              'A board was renamed or removed, so these leftovers are not laid out. Move them to a board the project uses.',
            )}
          </Note>
          {orphans.map(({ key, list }) => {
            const { name, thickness } = leftoverKeyLabel(key);
            const board = thickness === null ? name : t('{name}, {t} mm', { name, t: thickness });
            const to = boards.find((m) => m.id === target[key])?.id ?? boards[0]?.id;
            return (
              <View key={key} style={styles.wrap}>
                <Line>{t('{board}: {n|# leftover|# leftovers}', { board, n: list.length })}</Line>
                {to !== undefined && (
                  <>
                    <Choice
                      label={t('Move to board')}
                      value={to}
                      options={boards.map((m) => ({ value: m.id, label: nameOf(m) }))}
                      onChange={(id) => setTarget({ ...target, [key]: id })}
                    />
                    <Row>
                      <Button label={t('Move')} onPress={() => done(key, props.move(key, to))} />
                    </Row>
                  </>
                )}
                <Status error text={problem?.at === key ? problem.text : undefined} />
              </View>
            );
          })}
        </>
      )}
    </View>
  );
}

const styles = StyleSheet.create({ wrap: { gap: 6 } });
