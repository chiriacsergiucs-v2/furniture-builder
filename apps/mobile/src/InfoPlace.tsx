// ADR-326: Information and guides (ADR-158): the web app's feature tree, each domain opened on a tap.
import { t } from '@furniture-builder/i18n';
import { useState } from 'react';
import { FEATURES, type FeatureDomain } from '../../../src/ui/info/features';
import { Button } from './Button';
import { Line, Note, Page } from './form';

const count = (d: FeatureDomain): number =>
  (d.features?.length ?? 0) + (d.children ?? []).reduce((n, c) => n + count(c), 0);

function Domain({ d }: { d: FeatureDomain }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <Button label={`${t(d.name)} (${count(d)})`} on={open} onPress={() => setOpen(!open)} />
      {open && (
        <>
          {d.features?.map((f) => (
            <Line key={f.name}>
              {t(f.name)}
              {f.detail ? ` — ${t(f.detail)}` : ''}
            </Line>
          ))}
          {d.children?.map((c) => (
            <Domain key={c.name} d={c} />
          ))}
        </>
      )}
    </>
  );
}

export default function InfoPlace() {
  return (
    <Page>
      <Note>{t('What the web app can do. Not all of it is in this phone app yet.')}</Note>
      {FEATURES.map((d) => (
        <Domain key={d.name} d={d} />
      ))}
    </Page>
  );
}
