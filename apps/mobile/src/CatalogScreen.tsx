// The Catalog (ADR-032): templates with search and filters, brands from the decor list and highlights, plus the
// templates made or edited on this phone (ADR-034). Seller pictures are a web opt-in (ADR-161) and are not here.
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { BackHandler, FlatList, Pressable, ScrollView, View } from 'react-native';
import {
  catalogFamilies,
  functionLabel,
  FUNCTIONS,
  insertable,
  ROOM_LABEL,
  ROOMS,
  setSafetyConfirmed,
  isSafetyConfirmed,
  type FunctionGroup,
  type Room,
} from '@furniture-builder/core/catalog';
import { decorBrands, usesBrand } from '@furniture-builder/core/catalog/decorBrands';
import {
  mergeCatalog,
  type LocalTemplate,
  type ViewFamily,
} from '@furniture-builder/core/catalog/local';
import type { Design } from '@furniture-builder/core/types';
import { t, tr } from '@furniture-builder/i18n';
import { Button } from './Button';
import {
  draftOf,
  filterFamilies,
  highlighted,
  matches,
  NO_FILTER,
  nextRevision,
  patchVariant,
  variantFacts,
  type Filter,
} from './catalogData';
import { confirm, FamilyView } from './CatalogFamily';
import { phone } from './device';
import { Choices, Head, Note, Picture, TextField, useForm } from './wizardForm';
import { leave } from './leaveGuard';
import { copyOf } from './library';
import type { PlaceProps } from './places';
import { TemplateDesign } from './TemplateDesign';
import { TemplateFiles } from './TemplateFiles';
import { SaveTemplateForm, TemplateEditor } from './TemplateForms';
import { useAnnounce } from './useAnnounce';

type Source = 'templates' | 'brands' | 'highlights';
type Page =
  | { kind: 'list' }
  | { kind: 'family'; id: string }
  | { kind: 'save' }
  | { kind: 'edit' }
  | { kind: 'design'; variantId: string };

const SAFETY = 'safety-confirmed';

/** A template being edited, kept while the app runs so leaving the screen does not lose it. */
let kept: { draft: LocalTemplate; base: string } | undefined;

function readTemplates(): { locals: LocalTemplate[]; failed: boolean } {
  try {
    return { locals: phone.templates(), failed: false };
  } catch {
    return { locals: [], failed: true };
  }
}

export default function CatalogScreen({ design, addPiece, reload }: PlaceProps) {
  const { colours, styles } = useForm();
  const [saved, setSaved] = useState(readTemplates);
  const [safety, setSafety] = useState(() => {
    setSafetyConfirmed(phone.setting(SAFETY) === 'yes');
    return isSafetyConfirmed();
  });
  const [source, setSource] = useState<Source>('templates');
  const [filter, setFilter] = useState<Filter>(NO_FILTER);
  const [page, setPage] = useState<Page>(() => (kept ? { kind: 'edit' } : { kind: 'list' }));
  const [editing, setEditing] = useState(kept);
  const [message, setMessage] = useState('');
  useAnnounce(message);
  const families = useMemo(() => mergeCatalog(catalogFamilies, saved.locals), [saved]);
  const family = page.kind === 'family' ? families.find((f) => f.id === page.id) : undefined;

  const edit = (next: typeof editing) => {
    kept = next;
    setEditing(next);
  };
  const refresh = () => {
    setSaved(readTemplates());
    // The Pieces tab lists the templates too.
    reload();
  };
  const toList = () => setPage({ kind: 'list' });
  const leaveEditor = () => {
    const drop = () => {
      edit(undefined);
      toList();
    };
    if (editing && JSON.stringify(editing.draft) !== editing.base)
      confirm(t('Discard the changes to this template?'), t('Discard'), drop);
    else drop();
  };

  // Android back leaves the page inside the catalog first.
  const back = useRef<() => boolean>(() => false);
  useLayoutEffect(() => {
    back.current = () => {
      if (page.kind === 'list') return false;
      if (page.kind === 'design') leave(() => setPage({ kind: 'edit' }));
      else if (page.kind === 'edit') leaveEditor();
      else toList();
      return true;
    };
  });
  useEffect(() => {
    // Added after the app's own listener, so it is asked first.
    let sub: { remove: () => void } | undefined;
    const timer = setTimeout(() => {
      sub = BackHandler.addEventListener('hardwareBackPress', () => back.current());
    }, 0);
    return () => {
      clearTimeout(timer);
      sub?.remove();
    };
  }, []);

  const take = (d: Design) => {
    if (!addPiece(d)) setMessage(t('The piece could not be saved on this phone.'));
  };
  const toggleSafety = (on: boolean) => {
    setSafetyConfirmed(on);
    phone.saveSetting(SAFETY, on ? 'yes' : 'no');
    setSafety(on);
  };
  const store = (template: LocalTemplate, done: string) => {
    if (!phone.saveTemplate(template)) {
      setMessage(t('The template could not be saved on this phone.'));
      return false;
    }
    refresh();
    setMessage(done);
    return true;
  };

  /**
   * "Save to template" (ADR-195): the draft with the edited design is saved once, as one revision. When it is not
   * valid or cannot be stored, the design stays in the draft, to be saved from the template's page.
   */
  const saveDesign = (variantId: string, d: Design) => {
    if (!editing) return;
    const i = editing.draft.family.variants.findIndex((v) => v.id === variantId);
    const draft = patchVariant(editing.draft, i, { design: { ...d, catalog: undefined } });
    const next = nextRevision(draft);
    const ok = store(
      next,
      t('Template “{name}” saved on this device.', { name: next.family.name }),
    );
    edit(ok ? { draft: next, base: JSON.stringify(next) } : { base: editing.base, draft });
    setPage({ kind: 'edit' });
  };

  if (page.kind === 'design' && editing)
    return (
      <TemplateDesign
        key={page.variantId}
        template={editing.draft}
        variantId={page.variantId}
        onSave={(d) => saveDesign(page.variantId, d)}
        onCancel={() => leave(() => setPage({ kind: 'edit' }))}
      />
    );

  if (page.kind !== 'list')
    return (
      <ScrollView
        // A new page starts at its top.
        key={page.kind}
        style={styles.fill}
        contentContainerStyle={styles.list}
        keyboardShouldPersistTaps="handled"
      >
        {page.kind !== 'edit' && <Button label={t('Back to the catalog')} onPress={toList} />}
        <View accessibilityLiveRegion="polite">{!!message && <Note>{message}</Note>}</View>
        {page.kind === 'family' && family && (
          <FamilyView
            // Safety changes what builds.
            key={`${family.id}-${safety}`}
            f={family}
            onlyHighlights={source === 'highlights'}
            onTake={take}
            onSafety={() => toggleSafety(true)}
            onEdit={() => {
              const draft = draftOf(family, saved.locals);
              if (!draft) return;
              edit({ draft, base: JSON.stringify(draft) });
              setMessage('');
              setPage({ kind: 'edit' });
            }}
            onKeepMine={(version) => {
              const mine = saved.locals.find((x) => x.id === family.localId);
              if (mine)
                store({ ...mine, seenShipped: version, updatedAt: new Date().toISOString() }, '');
            }}
            onRemove={() => {
              if (!family.localId || !phone.removeTemplate(family.localId))
                return setMessage(t('The template could not be removed from this phone.'));
              refresh();
              setMessage('');
              if (family.own) toList();
            }}
          />
        )}
        {page.kind === 'save' && (
          <SaveTemplateForm
            design={design}
            from={families.find((f) => f.id === design.catalog?.origin?.catalogId)}
            onCancel={toList}
            onSave={(template) => {
              const ok = store(
                template,
                t('Template “{name}” saved on this device.', { name: template.family.name }),
              );
              if (ok) setPage({ kind: 'family', id: template.family.id });
              return ok;
            }}
          />
        )}
        {page.kind === 'edit' && editing && (
          <TemplateEditor
            draft={editing.draft}
            design={design}
            onChange={(draft) => edit({ ...editing, draft })}
            onCancel={leaveEditor}
            onEditDesign={(variantId) => {
              setMessage('');
              setPage({ kind: 'design', variantId });
            }}
            onSave={() => {
              const next = nextRevision(editing.draft);
              const ok = store(
                next,
                t('Template “{name}” saved on this device.', { name: next.family.name }),
              );
              if (ok) {
                edit(undefined);
                setPage({ kind: 'family', id: next.family.id });
              }
              return ok;
            }}
          />
        )}
      </ScrollView>
    );

  const shown: ViewFamily[] =
    source === 'templates'
      ? filterFamilies(families, filter)
      : source === 'highlights'
        ? highlighted(families, filter.q)
        : [];
  const q = filter.q.trim().toLowerCase();

  const header = (
    <View style={styles.column}>
      <Choices<Source>
        label={t('Source')}
        value={source}
        options={[
          { value: 'templates', label: t('Templates') },
          { value: 'brands', label: t('Brands') },
          { value: 'highlights', label: t('Highlights') },
        ]}
        onChange={setSource}
      />
      <View accessibilityLiveRegion="polite">{!!message && <Note>{message}</Note>}</View>
      {saved.failed && (
        <Note tone="error">{t('Templates saved on this device could not be read.')}</Note>
      )}
      {source !== 'brands' && (
        <TextField
          label={t('Search the catalog')}
          value={filter.q}
          onChange={(x) => setFilter({ ...filter, q: x })}
        />
      )}
      {source === 'templates' && (
        <>
          <Choices<Room | 'all'>
            label={t('Room')}
            value={filter.room || 'all'}
            options={[
              { value: 'all', label: t('All rooms') },
              ...ROOMS.map((r) => ({ value: r, label: tr(ROOM_LABEL[r]) })),
            ]}
            onChange={(r) => setFilter({ ...filter, room: r === 'all' ? '' : r })}
          />
          <Choices<FunctionGroup | 'all'>
            label={t('Type')}
            value={filter.fn || 'all'}
            options={[
              { value: 'all', label: t('All types') },
              ...FUNCTIONS.map((x) => ({ value: x, label: functionLabel(x) })),
            ]}
            onChange={(x) => setFilter({ ...filter, fn: x === 'all' ? '' : x })}
          />
          <Button
            label={t('Ready to open')}
            toggle
            on={filter.ready}
            onPress={() => setFilter({ ...filter, ready: !filter.ready })}
          />
          <Button
            label={t('I check safety-regulated items myself')}
            toggle
            on={safety}
            onPress={() => toggleSafety(!safety)}
          />
          <Button
            label={t('Save this piece as a template')}
            onPress={() => {
              setMessage('');
              setPage({ kind: 'save' });
            }}
          />
          <TemplateFiles
            any={saved.locals.length > 0}
            onDone={(text) => {
              refresh();
              setMessage(text);
            }}
          />
          <Note>{t('{n|# family|# families}', { n: shown.length })}</Note>
        </>
      )}
      {source === 'brands' && <Brands design={design} onTake={take} />}
      {source !== 'brands' && shown.length === 0 && (
        <Note>
          {q
            ? t('Nothing matches “{query}”.', { query: filter.q })
            : source === 'highlights'
              ? t('Nothing highlighted yet. Mark a template as a highlight in Edit template.')
              : t('Nothing matches these filters.')}
        </Note>
      )}
    </View>
  );

  return (
    <FlatList
      data={shown}
      extraData={safety}
      keyExtractor={(f) => f.id}
      style={styles.fill}
      contentContainerStyle={styles.list}
      keyboardShouldPersistTaps="handled"
      ListHeaderComponent={header}
      renderItem={({ item: f }) => {
        const items = f.variants.filter(
          (v) => matches(f, v, q) && (source !== 'highlights' || v.highlight),
        );
        const first = items.find(insertable) ?? items[0];
        const facts = first && variantFacts(f, first);
        const count = t('{n|# item|# items}', { n: items.length });
        const own = f.localId ? (f.own ? t('Your template') : t('Edited on this device')) : '';
        return (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={[tr(f.name), count, own].filter(Boolean).join(', ')}
            onPress={() => {
              setMessage('');
              setPage({ kind: 'family', id: f.id });
            }}
            android_ripple={{ color: colours.line }}
            style={({ pressed }) => [styles.card, pressed && styles.pressed]}
          >
            {facts && <Picture svg={facts.svg} height={110} />}
            <Head>{tr(f.name)}</Head>
            <Note>{[count, own].filter(Boolean).join(' · ')}</Note>
          </Pressable>
        );
      }}
    />
  );
}

/** One brand per manufacturer of the imported decor list (ADR-210), with the saved pieces that use it. */
function Brands({ design, onTake }: { design: Design; onTake: (d: Design) => void }) {
  const { styles } = useForm();
  const [data] = useState(() => ({
    brands: decorBrands(phone.decors()),
    pieces: phone.load().designs,
  }));
  const [picked, setPicked] = useState<string>();
  const brand = data.brands.find((b) => b.key === picked);
  const pieces = brand ? data.pieces.filter((d) => usesBrand(d, brand)) : [];
  if (!data.brands.length)
    return (
      <Note>{t('No brands yet. They come from the decor list of an imported web backup.')}</Note>
    );
  return (
    <View style={styles.column}>
      <Choices
        label={t('Brands from your decor list')}
        value={picked}
        options={data.brands.map((b) => ({
          value: b.key,
          label: t('{brand} ({n})', { brand: b.label, n: b.decors.length }),
        }))}
        onChange={setPicked}
      />
      {brand?.decors.map((d) => (
        <View key={d.id} style={styles.row}>
          <View
            accessibilityElementsHidden
            importantForAccessibility="no-hide-descendants"
            style={{ width: 24, height: 24, borderRadius: 4, backgroundColor: d.color }}
          />
          <Note>{`${d.code} ${d.name} · ${d.thickness} ${t('mm')}`}</Note>
        </View>
      ))}
      {brand && <Head>{t('Pieces with these boards')}</Head>}
      {brand && pieces.length === 0 && <Note>{t('Nothing saved on this device yet.')}</Note>}
      {pieces.map((d) => (
        <Button
          key={d.id}
          label={t('Add a copy of {name}', { name: tr(d.name) })}
          on={d.id === design.id}
          onPress={() => onTake(copyOf(d))}
        />
      ))}
    </View>
  );
}
