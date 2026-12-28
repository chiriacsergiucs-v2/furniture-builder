// Choosing a catalog item from inside a project (ADR-326): to add it as a piece, or to put it in a piece's place
// (ADR-098). The families, pictures and checks are the Catalog's own.
import {
  catalogFamilies,
  insertable,
  insertVariant,
  isSafetyConfirmed,
  setSafetyConfirmed,
} from '@furniture-builder/core/catalog';
import { mergeCatalog, type ViewFamily } from '@furniture-builder/core/catalog/local';
import type { ProjectItem } from '@furniture-builder/core/projectDoc';
import { ownWidth, placeKind, replaceOptions } from '@furniture-builder/core/replace';
import type { Design } from '@furniture-builder/core/types';
import { t, tr } from '@furniture-builder/i18n';
import { useMemo, useState } from 'react';
import { View } from 'react-native';
import { Button } from './Button';
import { filterFamilies, NO_FILTER, variantFacts } from './catalogData';
import { Item } from './CatalogFamily';
import { phone } from './device';
import { Head, Note, Picture, TextField, useForm } from './wizardForm';

const SHOWN = 8;

export function useFamilies(): ViewFamily[] {
  const [families] = useState(() => {
    setSafetyConfirmed(phone.setting('safety-confirmed') === 'yes');
    let locals: ReturnType<typeof phone.templates> = [];
    try {
      locals = phone.templates();
    } catch {
      // The built-in templates still work; the Catalog says the phone's own could not be read.
    }
    return mergeCatalog(catalogFamilies, locals);
  });
  return families;
}

export function CatalogPick(props: { into: string; onPick: (d: Design) => void }) {
  const { styles } = useForm();
  const families = useFamilies();
  const [q, setQ] = useState('');
  const [open, setOpen] = useState<string>();
  const [count, setCount] = useState(SHOWN);
  const [safety, setSafety] = useState(isSafetyConfirmed);
  const found = useMemo(() => filterFamilies(families, { ...NO_FILTER, q }), [families, q]);
  const family = families.find((f) => f.id === open);
  return (
    <View style={styles.column}>
      {family ? (
        <>
          <Button label={t('Back to the catalog')} onPress={() => setOpen(undefined)} />
          <Head>{tr(family.name)}</Head>
          {family.variants.map((v) => (
            <Item
              key={`${family.id}-${v.id}-${safety}`}
              f={family}
              v={v}
              project={{ name: props.into, add: props.onPick }}
              onSafety={() => {
                setSafetyConfirmed(true);
                phone.saveSetting('safety-confirmed', 'yes');
                setSafety(true);
              }}
            />
          ))}
        </>
      ) : (
        <>
          <TextField label={t('Search the catalog')} value={q} onChange={setQ} />
          {found.slice(0, count).map((f) => {
            const v = f.variants.find(insertable);
            const facts = v && variantFacts(f, v);
            return (
              <View key={f.id} style={styles.card}>
                {facts && <Picture svg={facts.svg} height={90} />}
                <Button
                  label={tr(f.name)}
                  name={t('Open {name}', { name: tr(f.name) })}
                  onPress={() => setOpen(f.id)}
                />
              </View>
            );
          })}
          {!found.length && <Note>{t('Nothing matches “{query}”.', { query: q })}</Note>}
          {found.length > count && (
            <Button label={t('Show more')} onPress={() => setCount(count + SHOWN)} />
          )}
        </>
      )}
    </View>
  );
}

/** "Replace…" (ADR-098): the items that stand the same way, at the same width until other widths are shown. */
export function ReplacePick(props: {
  item: ProjectItem;
  onPick: (design: Design, families: ViewFamily[], name: string) => void;
}) {
  const { styles } = useForm();
  const families = useFamilies();
  const [others, setOthers] = useState(false);
  const [count, setCount] = useState(SHOWN);
  const width = useMemo(() => ownWidth(props.item.design), [props.item.design]);
  const stacked = placeKind(props.item) === 'above';
  const options = useMemo(() => replaceOptions(props.item, families), [props.item, families]);
  const shown = others ? options : options.filter((o) => o.sameWidth);
  return (
    <View style={styles.column}>
      <Note>
        {others
          ? t('Items that stand the same way.')
          : t('Items that stand the same way and are {width} mm wide.', { width })}
      </Note>
      {!stacked && (
        <Button
          label={t('Show other widths')}
          toggle
          on={others}
          onPress={() => setOthers(!others)}
        />
      )}
      {!shown.length && (
        <Note>
          {others
            ? t('No catalog item stands the same way.')
            : stacked
              ? t('No catalog item has the same width.')
              : t(
                  'No catalog item has the same width. Switch on “Show other widths” to see the rest.',
                )}
        </Note>
      )}
      {shown.slice(0, count).map((o) => {
        const facts = variantFacts(o.family, o.variant);
        const name = `${tr(o.family.name)}: ${tr(o.variant.name)}`;
        return (
          <View key={`${o.family.id}:${o.variant.id}`} style={styles.card}>
            {facts && <Picture svg={facts.svg} height={90} />}
            <Button
              label={name}
              onPress={() => {
                const d = insertVariant(o.family, o.variant);
                if (d) props.onPick(d, families, name);
              }}
            />
            <Note>{t('{w} × {h} × {d} mm', { w: o.w, h: o.h, d: o.d })}</Note>
            {!o.sameWidth && <Note>{t('Neighbours may need moving.')}</Note>}
          </View>
        );
      })}
      {shown.length > count && (
        <Button label={t('Show more')} onPress={() => setCount(count + SHOWN)} />
      )}
    </View>
  );
}
