// ADR-326: Saved data (ADR-133): what the phone holds, the backup .zip, restoring one and the reminder (ADR-141).
import { REMINDER_DAYS } from '@furniture-builder/core/backupReminder';
import { dateLocale, t } from '@furniture-builder/i18n';
import { useState } from 'react';
import { Button } from './Button';
import { phone } from './device';
import { Choice, Line, Note, Page, Row, Status } from './form';
import type { PlaceProps } from './places';
import { LAST_BACKUP_KEY, REMINDER_KEY, reminderDays } from './savedData';

export default function SavedDataPlace({ backUp, restore, busy }: PlaceProps) {
  // Read on each render: a finished backup or restore renders the app again.
  const { designs, deleted, unreadable } = phone.load();
  const last = phone.setting(LAST_BACKUP_KEY);
  const [days, setDays] = useState(() => reminderDays(phone));
  const [failed, setFailed] = useState(false);
  return (
    <Page>
      <Line>{t('Pieces saved on this phone: {n}', { n: designs.length })}</Line>
      <Line>{t('In Recently deleted: {n}', { n: deleted.length })}</Line>
      {unreadable > 0 && (
        <Line>
          {t(
            '{n|# saved piece cannot be opened. It is still on this phone.|# saved pieces cannot be opened. They are still on this phone.}',
            { n: unreadable },
          )}
        </Line>
      )}
      <Line>
        {last
          ? t('Last backup from this phone: {when}', {
              when: new Date(last).toLocaleString(dateLocale()),
            })
          : t('No backup yet.')}
      </Line>
      <Row>
        <Button label={t('Back up now')} disabled={busy} onPress={backUp} />
        <Button label={t('Restore a .zip')} disabled={busy} onPress={restore} />
      </Row>
      <Note>{t('Restoring adds new copies; nothing saved is overwritten or deleted.')}</Note>
      <Choice
        label={t('Remind me to back up')}
        value={days}
        options={REMINDER_DAYS.map((d) => ({
          value: d as number,
          label: d ? t('Every {n} days', { n: d }) : t('Off'),
        }))}
        onChange={(d) => {
          const ok = phone.saveSetting(REMINDER_KEY, String(d));
          setFailed(!ok);
          if (ok) setDays(d);
        }}
      />
      <Status
        text={failed ? t('The setting could not be saved on this device.') : undefined}
        error
      />
    </Page>
  );
}
