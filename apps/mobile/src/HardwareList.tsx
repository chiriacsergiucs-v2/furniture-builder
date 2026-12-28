// The hardware list (ADR-074, N502), following the web app's Hardware tab: a line takes a seller product, and the
// joints counted from the model become rows to buy with the user's fasteners, labelled guidance (ADR-010).
import {
  GUIDANCE,
  JOINT_BY_ID,
  plural,
  type FastenerChoice,
  type FastenerCount,
} from '@furniture-builder/core/fasteners';
import { hardwareOffers, refOf, type SellerCatalog } from '@furniture-builder/core/sellers';
import { hardwareProductKey } from '@furniture-builder/core/shopping';
import type { HardwareItem, HardwareProduct } from '@furniture-builder/core/types';
import { t, tr } from '@furniture-builder/i18n';
import { useCallback, useState, type ReactElement } from 'react';
import { FlatList, StyleSheet, Text, View } from 'react-native';
import { Button } from './Button';
import type { OutputData } from './outputData';
import { ProductPicker } from './ProductPicker';
import { themed } from './theme';

type Choose = (key: string, hp: HardwareProduct, itemId?: string) => void;

/** `choose` absent: the list is only shown. */
export function HardwareList(props: { data: OutputData; header: ReactElement; choose?: Choose }) {
  const styles = useStyles();
  const { data, choose } = props;
  const items = data.project?.items ?? [];
  // Which piece of a project takes the chosen product; undefined: every piece.
  const [scope, setScope] = useState<string>();
  const itemId = items.some((i) => i.id === scope) ? scope : undefined;
  return (
    <FlatList
      data={data.hardware}
      keyExtractor={(h, i) => `${hardwareProductKey(h)}-${i}`}
      ListHeaderComponent={
        <View>
          {props.header}
          {data.hardware.length > 0 && (
            <View style={styles.block}>
              <Text style={styles.note}>
                {t(
                  "Screws and connectors are counted below only as joints (guidance), except screwed joints a design names (their screws are your choice). Hinge and shelf-pin counts follow common guidance; the maker's datasheet decides.",
                )}
              </Text>
              {choose && items.length > 1 && (
                <>
                  <Text style={styles.note}>{t('A chosen product is used in')}</Text>
                  <View style={styles.wrap}>
                    <Button
                      label={t('All pieces')}
                      on={!itemId}
                      onPress={() => setScope(undefined)}
                    />
                    {items.map((i) => (
                      <Button
                        key={i.id}
                        label={tr(i.design.name)}
                        on={itemId === i.id}
                        onPress={() => setScope(i.id)}
                      />
                    ))}
                  </View>
                </>
              )}
            </View>
          )}
        </View>
      }
      ListEmptyComponent={
        <Text style={[styles.note, styles.block]}>
          {t('No hardware needed yet. Add drawers, doors or a hanging rail.')}
        </Text>
      }
      ListFooterComponent={<FastenerRows {...data.fasteners} />}
      renderItem={({ item }) => (
        <HardwareRow
          item={item}
          linked={data.hardwareProducts?.[hardwareProductKey(item)]}
          choose={choose && ((key, hp) => choose(key, hp, itemId))}
        />
      )}
    />
  );
}

function HardwareRow({
  item: h,
  linked,
  choose,
}: {
  item: HardwareItem;
  linked?: HardwareProduct;
  choose?: (key: string, hp: HardwareProduct) => void;
}) {
  const styles = useStyles();
  const [open, setOpen] = useState(false);
  const offers = useCallback(
    (c: SellerCatalog[], q: string) => hardwareOffers(c, h.kind, h.sizeMm, q),
    [h.kind, h.sizeMm],
  );
  const item = tr(h.label);
  return (
    <View style={styles.row}>
      <View style={styles.main}>
        <Text style={styles.name}>{item}</Text>
        {h.sizeMm ? <Text style={styles.note}>{t('{n} mm', { n: h.sizeMm })}</Text> : null}
        {h.note ? <Text style={styles.note}>{tr(h.note)}</Text> : null}
        {linked && (
          <Text style={styles.note}>{t('Seller product: {name}', { name: linked.name })}</Text>
        )}
        {choose && (
          <View style={styles.wrap}>
            <Button
              label={t('Product')}
              name={t('Choose a product for {item}', { item })}
              onPress={() => setOpen(true)}
            />
          </View>
        )}
      </View>
      <Text style={styles.count}>{h.quantity}</Text>
      {open && choose && (
        <ProductPicker
          title={t('Product for {item}', { item })}
          hint={t(
            'Products of this kind first (runners of the same length first). The price counts 1 seller unit per item until you change it.',
          )}
          offers={offers}
          onClose={() => setOpen(false)}
          onPick={(o) => {
            setOpen(false);
            choose(hardwareProductKey(h), { ...refOf(o), per: linked?.per ?? 1 });
          }}
        />
      )}
    </View>
  );
}

function FastenerRows({ counts, choices }: { counts: FastenerCount[]; choices: FastenerChoice[] }) {
  const styles = useStyles();
  const shown = counts.filter((c) => c.count > 0);
  if (!shown.length) return null;
  return (
    <View style={styles.block}>
      <Text accessibilityRole="header" style={styles.head}>
        {t('Fasteners — guidance')}
      </Text>
      <Text style={styles.note}>
        {tr(GUIDANCE)}.{' '}
        {t('The fastener and how many per joint are yours: set them under Settings › Fasteners.')}
      </Text>
      {shown.map((c) => {
        const j = JOINT_BY_ID.get(c.joint)!;
        const pick = choices.find((x) => x.joint === c.joint);
        return (
          <View key={c.joint} accessible style={styles.fastener}>
            <Text style={styles.name}>{`${tr(j.title)}: ${plural(c.count, j)}`}</Text>
            <Text style={styles.note}>
              {pick
                ? `${t('{name}, {per} per {one}', { name: pick.name, per: pick.per, one: tr(j.one) })}${c.joint === 'shelf-pin' ? t(' (bought instead of the scheduled shelf pins)') : ''}`
                : t('choose your fastener')}
            </Text>
            {pick && (
              <Text style={styles.name}>
                {`${t('To buy')}: ${t('{n} pcs', { n: c.count * pick.per })}`}
              </Text>
            )}
          </View>
        );
      })}
    </View>
  );
}

const useStyles = themed((colours) =>
  StyleSheet.create({
    block: { paddingHorizontal: 16, paddingVertical: 8, gap: 6 },
    wrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
    row: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 10,
      paddingHorizontal: 16,
      paddingVertical: 10,
      borderBottomWidth: StyleSheet.hairlineWidth,
      borderColor: colours.line,
    },
    main: { flex: 1, gap: 2 },
    fastener: { gap: 2, paddingVertical: 6 },
    head: { fontSize: 17, fontWeight: '700', color: colours.ink },
    name: { fontSize: 15, color: colours.ink },
    note: { fontSize: 13, color: colours.muted },
    count: {
      minWidth: 36,
      textAlign: 'right',
      fontSize: 15,
      fontWeight: '700',
      fontVariant: ['tabular-nums'],
      color: colours.ink,
    },
  }),
);
