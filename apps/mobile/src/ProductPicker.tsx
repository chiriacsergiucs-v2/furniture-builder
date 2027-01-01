// Seller products to pick from (ADR-161, ADR-291): the best matches first, a search, kind chips, and the price as the
// seller states it with the export date. No pictures and no seller pages: they are on the seller's site.
import { formatMoney } from '@furniture-builder/core/prices';
import type { Offer, SellerCatalog } from '@furniture-builder/core/sellers';
import type { ProductKind, SellerProduct } from '@furniture-builder/core/sellers/types';
import { t } from '@furniture-builder/i18n';
import { useDeferredValue, useMemo, useState } from 'react';
import { FlatList, Modal, StyleSheet, Text, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Button } from './Button';
import { offerKinds } from './sellerShopping';
import { themed } from './theme';
import { useSellerCatalogs } from './useSellerCatalogs';
import { ErrorText } from './ErrorText';
import { useAnnounceChange } from './useAnnounce';
import { useReducedMotion } from './useReducedMotion';

const perText = (u: SellerProduct['u']) =>
  ({
    piece: t('per piece'),
    m: t('per m'),
    m2: t('per m²'),
    pack: t('per pack'),
    set: t('per set'),
  })[u];

const kindText = (k: ProductKind) =>
  ({
    board: t('Boards'),
    worktop: t('Worktops'),
    'edge-band': t('Edge bands'),
    hinge: t('Hinges'),
    runner: t('Runners'),
    'push-latch': t('Push latches'),
    'flap-stay': t('Flap stays'),
    'shelf-pin': t('Shelf pins'),
    'wall-bracket': t('Wall brackets'),
    handle: t('Handles'),
    leg: t('Legs'),
    other: t('Other'),
  })[k];

const stockText = (s: SellerProduct['s']) =>
  ({
    in: t('In stock'),
    out: t('Out of stock'),
    order: t('On order'),
    preorder: t('Pre-order'),
    online: t('Online only'),
    other: '',
  })[s];

/** "2800 × 2070 × 18 mm", "43 × 2 mm": only the sizes the seller states. */
function sizesText(p: SellerProduct): string {
  if (p.k === 'edge-band')
    return p.w && p.t ? t('{w} × {t} mm', { w: p.w, t: (p.t / 10).toString() }) : '';
  const s = [p.l, p.w, p.t].filter((v): v is number => v !== undefined);
  if (p.L) s.push(p.L);
  return s.length ? t('{size} mm', { size: s.join(' × ') }) : '';
}

/** Mounted while open; nothing changes until "Use this". */
export function ProductPicker(props: {
  title: string;
  /** What is shown first and why. */
  hint: string;
  offers: (cats: SellerCatalog[], query: string) => Offer[];
  onPick: (o: Offer) => void;
  onClose: () => void;
}) {
  const { colours, styles } = useTheme();
  const { offers } = props;
  const { cats, retry } = useSellerCatalogs(true);
  const [query, setQuery] = useState('');
  const [kind, setKind] = useState<ProductKind>();
  // A search over every product: typing stays ahead of the list.
  const searched = useDeferredValue(query);
  const all = useMemo(
    () => (cats && cats !== 'error' ? offers(cats, searched) : []),
    [cats, offers, searched],
  );
  const kinds = useMemo(() => offerKinds(all), [all]);
  const active = kind && kinds.includes(kind) ? kind : undefined;
  const list = active ? all.filter((o) => o.p.k === active) : all;
  const found = t('{n|# product|# products}', { n: list.length });
  useAnnounceChange(found);
  const reduced = useReducedMotion();
  return (
    <Modal visible animationType={reduced ? 'none' : 'slide'} onRequestClose={props.onClose}>
      <SafeAreaView style={styles.fill}>
        <FlatList
          data={list}
          keyExtractor={(o) => `${o.seller.id}:${o.p.id}`}
          keyboardShouldPersistTaps="handled"
          contentContainerStyle={styles.list}
          ListHeaderComponent={
            <View style={styles.head}>
              <Text accessibilityRole="header" style={styles.title}>
                {props.title}
              </Text>
              <Button label={t('Close')} onPress={props.onClose} />
              <Text style={styles.note}>{props.hint}</Text>
              <TextInput
                accessibilityLabel={t('Search products')}
                placeholder={t('name, code or maker')}
                placeholderTextColor={colours.muted}
                value={query}
                onChangeText={setQuery}
                autoCorrect={false}
                style={styles.input}
              />
              {kinds.length > 1 && (
                <View style={styles.row}>
                  <Button label={t('All kinds')} on={!active} onPress={() => setKind(undefined)} />
                  {kinds.map((k) => (
                    <Button
                      key={k}
                      label={kindText(k)}
                      on={active === k}
                      onPress={() => setKind(k)}
                    />
                  ))}
                </View>
              )}
              {list.length > 0 && (
                <Text accessibilityLiveRegion="polite" style={styles.note}>
                  {found}
                </Text>
              )}
              {cats === null && <Text style={styles.note}>{t('Loading seller products…')}</Text>}
              {cats === 'error' && (
                <>
                  <ErrorText>{t('Seller products could not be loaded.')}</ErrorText>
                  <Button label={t('Retry')} onPress={retry} />
                </>
              )}
              {cats && cats !== 'error' && !list.length && (
                <Text style={styles.note}>{t('No product matches.')}</Text>
              )}
            </View>
          }
          renderItem={({ item: o }) => (
            <View style={styles.item}>
              <Text style={styles.name}>{o.p.n}</Text>
              <Text style={styles.note}>
                {[o.p.m, o.p.code, sizesText(o.p), stockText(o.p.s)].filter(Boolean).join(' · ')}
              </Text>
              <Text style={styles.name}>
                {t('{price} {currency} {per}', {
                  price: formatMoney(o.p.p),
                  currency: o.seller.currency,
                  per: perText(o.p.u),
                })}
              </Text>
              <Text style={styles.note}>
                {t('{seller}, {date}', { seller: o.seller.name, date: o.seller.extracted })}
              </Text>
              <View style={styles.row}>
                <Button
                  label={t('Use this')}
                  name={`${t('Use this')}: ${o.p.n}`}
                  onPress={() => props.onPick(o)}
                />
              </View>
            </View>
          )}
        />
      </SafeAreaView>
    </Modal>
  );
}

const useTheme = themed((colours) => ({
  colours,
  styles: StyleSheet.create({
    fill: { flex: 1, backgroundColor: colours.page },
    list: { padding: 16 },
    head: { gap: 8 },
    row: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
    item: {
      gap: 4,
      paddingVertical: 10,
      borderBottomWidth: StyleSheet.hairlineWidth,
      borderColor: colours.line,
    },
    title: { fontSize: 17, fontWeight: '700', color: colours.ink },
    name: { fontSize: 15, color: colours.ink },
    note: { fontSize: 13, color: colours.muted },
    error: { fontSize: 14, color: colours.error },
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
