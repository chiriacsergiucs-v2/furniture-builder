// ADR-161: under a shopping line, the seller product of a hardware or run part line with the seller units bought per
// item, or an added item's quantity.
import { validPer } from '@furniture-builder/core/design';
import {
  hardwareOffers,
  refOf,
  runPartOffers,
  type SellerCatalog,
} from '@furniture-builder/core/sellers';
import type { ShopLine } from '@furniture-builder/core/shopping';
import type { HardwareProduct } from '@furniture-builder/core/types';
import { t, tr } from '@furniture-builder/i18n';
import { useCallback, useState } from 'react';
import { StyleSheet, Text, TextInput, View } from 'react-native';
import { Button } from './Button';
import { ProductPicker } from './ProductPicker';
import { themed } from './theme';

export function SellerLine(props: {
  line: ShopLine;
  /** The added item's quantity changes here (`ownsItem`). */
  own: boolean;
  onLink: (hp: HardwareProduct | undefined) => void;
  onQuantity: (quantity: number) => void;
}) {
  const styles = useStyles();
  const { line: l } = props;
  const [open, setOpen] = useState(false);
  const [bad, setBad] = useState(false);
  const { hardwareKind, sizeMm, runKey } = l;
  const worktop = !!l.worktop || /worktop/i.test(l.label);
  const offers = useCallback(
    (c: SellerCatalog[], q: string) =>
      runKey ? runPartOffers(c, worktop, q) : hardwareOffers(c, hardwareKind, sizeMm, q),
    [hardwareKind, sizeMm, runKey, worktop],
  );
  const item = tr(l.label);

  if (l.itemIndex !== undefined) {
    if (!props.own) return null;
    return (
      <View style={styles.row}>
        <Text style={styles.note}>{t('Quantity')}</Text>
        <TextInput
          // Made again from a new stored quantity, so leaving the field never saves the old one.
          key={l.quantity}
          accessibilityLabel={t('Quantity of {item}', { item })}
          keyboardType="number-pad"
          defaultValue={String(l.quantity)}
          onEndEditing={(e) => {
            const text = e.nativeEvent.text.trim();
            // An empty box is not 0: 0 removes the product.
            const v = text === '' ? NaN : Number(text);
            const ok = Number.isInteger(v) && v >= 0 && v <= 9999;
            setBad(!ok);
            if (ok && v !== l.quantity) props.onQuantity(v);
          }}
          style={[styles.input, bad && styles.invalid]}
        />
        <Button
          label={t('Remove')}
          name={`${t('Remove')}: ${item}`}
          onPress={() => props.onQuantity(0)}
        />
        {bad && (
          <Text accessibilityRole="alert" style={styles.error}>
            {t('Whole number from {min} to {max}.', { min: 0, max: 9999 })}
          </Text>
        )}
      </View>
    );
  }
  if (!runKey && !l.productKey) return null;
  return (
    <View style={styles.row}>
      {l.product && (
        <Text style={styles.note}>{t('Seller product: {name}', { name: l.product.name })}</Text>
      )}
      <Button
        label={t('Product')}
        name={t('Product for {item}', { item })}
        onPress={() => setOpen(true)}
      />
      {l.product && (
        <>
          <Text style={styles.note}>{t('Seller units per item')}</Text>
          <TextInput
            key={l.per}
            accessibilityLabel={t('Seller units per item for {item}', { item })}
            keyboardType="decimal-pad"
            defaultValue={String(l.per ?? 1)}
            onEndEditing={(e) => {
              const v = Number(e.nativeEvent.text.trim().replace(',', '.'));
              const ok = validPer(v);
              setBad(!ok);
              if (ok && v !== (l.per ?? 1) && l.product) props.onLink({ ...l.product, per: v });
            }}
            style={[styles.input, bad && styles.invalid]}
          />
          <Button
            label={t('Unlink')}
            name={`${t('Unlink')}: ${item}`}
            onPress={() => props.onLink(undefined)}
          />
          {bad && (
            <Text accessibilityRole="alert" style={styles.error}>
              {t('A number above 0, for example 1 or 0.5.')}
            </Text>
          )}
        </>
      )}
      {open && (
        <ProductPicker
          title={t('Product for {item}', { item })}
          hint={
            runKey
              ? t(
                  'Boards and worktops first. A product priced per piece or per metre prices this part instead of its board.',
                )
              : t(
                  'Products of this kind first (runners of the same length first). The price counts 1 seller unit per item until you change it.',
                )
          }
          offers={offers}
          onClose={() => setOpen(false)}
          onPick={(o) => {
            setOpen(false);
            props.onLink({ ...refOf(o), per: l.per ?? 1 });
          }}
        />
      )}
    </View>
  );
}

const useStyles = themed((colours) =>
  StyleSheet.create({
    row: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 8 },
    note: { fontSize: 12, color: colours.muted },
    error: { fontSize: 14, color: colours.error },
    input: {
      minHeight: 48,
      minWidth: 72,
      borderRadius: 10,
      borderWidth: 1,
      borderColor: colours.control,
      backgroundColor: colours.card,
      paddingHorizontal: 10,
      fontSize: 16,
      color: colours.ink,
    },
    invalid: { borderColor: colours.error },
  }),
);
