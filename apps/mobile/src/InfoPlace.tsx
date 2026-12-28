// Information and guides (ADR-158): what the app can do, as a tree of domains, the same tree as the web app's.
import { FEATURES, type FeatureDomain } from '@furniture-builder/core/features';
import { t } from '@furniture-builder/i18n';
import { useState } from 'react';
import { View } from 'react-native';
import { Button } from './Button';
import { Line, Note, Page, Row } from './form';
import type { PlaceProps } from './places';

function count(d: FeatureDomain): number {
  return (d.features?.length ?? 0) + (d.children ?? []).reduce((n, c) => n + count(c), 0);
}

function Domain({ d, adrs }: { d: FeatureDomain; adrs: boolean }) {
  const [open, setOpen] = useState(false);
  return (
    <View style={{ gap: 6 }}>
      <Button label={`${t(d.name)} (${count(d)})`} on={open} onPress={() => setOpen(!open)} />
      {open && (
        <View style={{ gap: 6, paddingLeft: 12 }}>
          {d.features?.map((f) => (
            <View key={f.name}>
              <Line>{t(f.name)}</Line>
              {!!f.detail && <Note>{t(f.detail)}</Note>}
              {adrs && <Note>{f.adrs.join(', ')}</Note>}
            </View>
          ))}
          {d.children?.map((c) => (
            <Domain key={c.name} d={c} adrs={adrs} />
          ))}
        </View>
      )}
    </View>
  );
}

export default function InfoPlace({ go }: PlaceProps) {
  const [adrs, setAdrs] = useState(false);
  const total = FEATURES.reduce((n, d) => n + count(d), 0);
  return (
    <Page>
      <Note>
        {t('What this version of the app can do: {n|# feature|# features}, grouped by domain.', {
          n: total,
        })}
      </Note>
      <Row>
        <Button label={t('Third-party licences')} onPress={() => go('licences')} />
        {/* Not translated, as the page it opens (user 2026-10-29). */}
        <Button label="Gaps" onPress={() => go('gaps')} />
        <Button label={t('Show ADR numbers')} toggle on={adrs} onPress={() => setAdrs(!adrs)} />
      </Row>
      {FEATURES.map((d) => (
        <Domain key={d.name} d={d} adrs={adrs} />
      ))}
    </Page>
  );
}
