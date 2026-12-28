// The Gaps page (ADR-101) as the web app's `src/ui/Gaps.tsx`: the ledger built into this version, with search, status
// and rating filters, and the user's marks on this phone. Not translated (user 2026-10-29).
import {
  decisionsText,
  filterGaps,
  gapCounts,
  gapMarksFile,
  hasConflict,
  isMarked,
  parseGaps,
  RATING_KEYS,
  RATING_LABEL,
  RATING_SCALE,
  ratingCounts,
  readGapMarksFile,
  STATUS_KINDS,
  STATUS_LABEL,
  type Gap,
  type GapMark,
  type GapRating,
  type GapStatusKind,
  type RatingFilter,
  type RatingKey,
} from '@furniture-builder/core/gaps';
import { useMemo, useState } from 'react';
import { FlatList, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import ledger from '../../../docs/adr/GAPS.md';
import { Button } from './Button';
import { phone } from './device';
import { pickText, shareText } from './deviceOutput';
import { readGapMarks } from './gapMarks';
import { themed } from './theme';
import { useAnnounce } from './useAnnounce';

const GAPS = parseGaps(ledger);
const IDS = new Set(GAPS.map((g) => g.id));
const actionable = (g: Gap) => g.kind === 'open' || g.kind === 'adr';
const SAVE_FAILED = 'Your mark could not be saved on this device.';

function readMarks(): { marks: Record<string, GapMark>; ready: boolean } {
  try {
    return { marks: readGapMarks(phone.gapMarkRows()), ready: true };
  } catch {
    // Unread marks are not changed, so a tap never writes over a stored note.
    return { marks: {}, ready: false };
  }
}

export default function GapsPlace() {
  const { colours, styles } = useTheme();
  const [{ marks, ready }, setStored] = useState(readMarks);
  const [message, setMessage] = useState(
    ready ? '' : 'Your marks could not be read on this device, so they cannot be changed.',
  );
  const [query, setQuery] = useState('');
  const [kinds, setKinds] = useState<GapStatusKind[]>(['open']);
  const [ratings, setRatings] = useState<RatingFilter>({});
  const [open, setOpen] = useState<string>();
  useAnnounce(message);
  const counts = useMemo(() => gapCounts(GAPS), []);
  const levels = useMemo(() => ratingCounts(filterGaps(GAPS, query, kinds)), [query, kinds]);
  const shown = useMemo(() => filterGaps(GAPS, query, kinds, ratings), [query, kinds, ratings]);
  const markedCount = GAPS.filter((g) => actionable(g) && isMarked(marks[g.id])).length;

  const change = (gapId: string, patch: Partial<Pick<GapMark, 'decision' | 'note'>>) => {
    const old = marks[gapId] ?? { gapId, decision: null, note: '', updatedAt: '' };
    const mark: GapMark = { ...old, ...patch, updatedAt: new Date().toISOString() };
    setStored({ marks: { ...marks, [gapId]: mark }, ready });
    setMessage(phone.saveGapMarks([mark]) ? '' : SAVE_FAILED);
  };
  const toggleKind = (k: GapStatusKind) =>
    setKinds((ks) => (ks.includes(k) ? ks.filter((x) => x !== k) : [...ks, k]));
  const toggleRating = (k: RatingKey, l: GapRating) =>
    setRatings((r) => {
      const now = r[k] ?? [];
      return { ...r, [k]: now.includes(l) ? now.filter((x) => x !== l) : [...now, l] };
    });
  const share = async (name: string, text: string, failed: string) => {
    setMessage('');
    try {
      if (!(await shareText(name, text))) setMessage('This phone cannot share files.');
    } catch {
      setMessage(failed);
    }
  };
  const importMarks = async () => {
    setMessage('');
    try {
      const picked = await pickText();
      if (!picked) return;
      if ('tooLarge' in picked) return setMessage('That file is too large to import (over 20 MB).');
      const r = readGapMarksFile(picked.text, IDS, readGapMarks(phone.gapMarkRows()));
      if (r.problem) return setMessage(r.problem);
      if (r.apply.length && !phone.saveGapMarks(r.apply))
        return setMessage('The marks could not be saved on this device.');
      setStored(readMarks());
      setMessage(
        `Imported ${r.apply.length} ${r.apply.length === 1 ? 'mark' : 'marks'}, kept ${r.kept} (yours are newer), skipped ${r.skipped}.`,
      );
    } catch {
      setMessage('The file could not be read.');
    }
  };

  const header = (
    <View style={styles.head}>
      <Text style={styles.note}>
        {`${GAPS.length} gaps in the ledger built into this version of the app: things asked for or implied that were not built. Marks stay on this device; Share decisions gives the text to send to Claude, who updates the ledger.`}
      </Text>
      <Text style={styles.note}>
        {`${STATUS_KINDS.map((k) => `${STATUS_LABEL[k]}: ${counts[k]}`).join(' · ')} · Marked by you: ${markedCount}`}
      </Text>
      <TextInput
        accessibilityLabel="Search the gaps"
        placeholder="Search, e.g. G-012, drawer, ADR-072"
        placeholderTextColor={colours.muted}
        value={query}
        onChangeText={setQuery}
        autoCorrect={false}
        style={styles.input}
      />
      <View style={styles.row}>
        {STATUS_KINDS.map((k) => (
          <Button
            key={k}
            label={`${STATUS_LABEL[k]} (${counts[k]})`}
            toggle
            on={kinds.includes(k)}
            onPress={() => toggleKind(k)}
          />
        ))}
      </View>
      {RATING_KEYS.map((k) => (
        <View key={k} style={styles.row}>
          <Text style={styles.note}>{RATING_LABEL[k]}</Text>
          {RATING_SCALE.map((l) => (
            <Button
              key={l}
              label={`${l} (${levels[k][l]})`}
              name={`${RATING_LABEL[k]} ${l} (${levels[k][l]})`}
              toggle
              on={!!ratings[k]?.includes(l)}
              onPress={() => toggleRating(k, l)}
            />
          ))}
        </View>
      ))}
      <View style={styles.row}>
        <Button
          label="Clear filters"
          onPress={() => {
            setQuery('');
            setKinds(['open']);
            setRatings({});
          }}
        />
        <Button
          label={`Share decisions (${markedCount})`}
          disabled={!markedCount}
          onPress={() =>
            void share(
              'gap-decisions.txt',
              decisionsText(GAPS, marks),
              'The decisions could not be shared.',
            )
          }
        />
        <Button
          label="Export marks"
          disabled={!ready}
          onPress={() => {
            const now = new Date().toISOString();
            void share(
              `gap-marks-${now.slice(0, 10)}.json`,
              JSON.stringify(gapMarksFile(Object.values(marks), now), null, 2),
              'The marks could not be shared.',
            );
          }}
        />
        <Button label="Import marks" disabled={!ready} onPress={() => void importMarks()} />
      </View>
      <View accessibilityLiveRegion="polite">
        {!!message && <Text style={styles.text}>{message}</Text>}
      </View>
      <Text style={styles.note}>{`${shown.length} of ${GAPS.length} shown`}</Text>
    </View>
  );

  return (
    <FlatList
      data={shown}
      keyExtractor={(g) => g.id}
      // The header is an element, not a component, so the search field keeps its focus.
      ListHeaderComponent={header}
      contentContainerStyle={styles.list}
      keyboardShouldPersistTaps="handled"
      extraData={[marks, open]}
      renderItem={({ item: g }) => (
        <GapRow
          gap={g}
          mark={marks[g.id]}
          ready={ready}
          open={open === g.id}
          onToggle={() => setOpen(open === g.id ? undefined : g.id)}
          onChange={(p) => change(g.id, p)}
        />
      )}
    />
  );
}

function GapRow({
  gap: g,
  mark,
  ready,
  open,
  onToggle,
  onChange,
}: {
  gap: Gap;
  mark: GapMark | undefined;
  ready: boolean;
  open: boolean;
  onToggle: () => void;
  onChange: (patch: Partial<Pick<GapMark, 'decision' | 'note'>>) => void;
}) {
  const { styles } = useTheme();
  const decide = (d: 'acknowledge' | 'adr') =>
    onChange({ decision: mark?.decision === d ? null : d });
  const ratings = RATING_KEYS.flatMap((k) => (g[k] ? [`${RATING_LABEL[k]}: ${g[k]}`] : []));
  const fields: [string, string][] = [
    ['Status', g.status],
    ['Origin', g.origin],
    ['Missing', g.missing],
    ['Request', g.request],
    ['Questions', g.questions],
    ['Suggested pick', g.pick],
    ['Conflicts', g.conflicts],
    ...g.notes.map((n): [string, string] => ['Note', n]),
  ];
  return (
    <View style={styles.item}>
      <Pressable
        accessibilityRole="button"
        accessibilityState={{ expanded: open }}
        onPress={onToggle}
      >
        <Text style={styles.title}>{`${g.id} ${g.title}`}</Text>
        <Text style={styles.note}>
          {[
            g.status,
            mark?.decision === 'acknowledge' && 'You: acknowledge',
            mark?.decision === 'adr' && 'You: make ADR',
            ...ratings,
            hasConflict(g) && `Conflicts: ${g.conflicts}`,
          ]
            .filter(Boolean)
            .join(' · ')}
        </Text>
        {!!g.issue && <Text style={styles.text}>{`Issue: ${g.issue}`}</Text>}
        {!!g.fix && <Text style={styles.text}>{`Fix: ${g.fix}`}</Text>}
      </Pressable>
      {open && (
        <>
          {fields.map(
            ([label, value], i) =>
              !!value && (
                <Text key={i} style={styles.text}>
                  {`${label}: ${value}`}
                </Text>
              ),
          )}
          {actionable(g) && (
            <>
              <View style={styles.row}>
                <Button
                  label="Acknowledge"
                  toggle
                  on={mark?.decision === 'acknowledge'}
                  disabled={!ready}
                  onPress={() => decide('acknowledge')}
                />
                <Button
                  label="Make ADR"
                  toggle
                  on={mark?.decision === 'adr'}
                  disabled={!ready}
                  onPress={() => decide('adr')}
                />
              </View>
              <TextInput
                accessibilityLabel="Your note"
                placeholder="Your note"
                multiline
                value={mark?.note ?? ''}
                editable={ready}
                onChangeText={(note) => onChange({ note })}
                style={styles.input}
              />
            </>
          )}
        </>
      )}
    </View>
  );
}

const useTheme = themed((colours) => ({
  colours,
  styles: StyleSheet.create({
    list: { padding: 16 },
    head: { gap: 8 },
    row: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 8 },
    item: {
      gap: 6,
      paddingVertical: 10,
      borderBottomWidth: StyleSheet.hairlineWidth,
      borderColor: colours.line,
    },
    title: { fontSize: 15, fontWeight: '700', color: colours.ink },
    text: { fontSize: 14, color: colours.ink },
    note: { fontSize: 13, color: colours.muted },
    input: {
      minHeight: 48,
      borderRadius: 10,
      borderWidth: 1,
      borderColor: colours.control,
      backgroundColor: colours.card,
      paddingHorizontal: 10,
      fontSize: 16,
      color: colours.ink,
    },
  }),
}));
