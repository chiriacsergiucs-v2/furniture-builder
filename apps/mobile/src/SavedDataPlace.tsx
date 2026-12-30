// ADR-326: Saved data (ADR-133): what the phone holds, the backup .zip, restoring one and the reminder (ADR-141).
import { REMINDER_DAYS } from '@furniture-builder/core/backupReminder';
import { imageIdsOf } from '@furniture-builder/core/surface';
import { dateLocale, t } from '@furniture-builder/i18n';
import { useState } from 'react';
import {
  autoBackupSupported,
  autoFolder,
  chooseAutoFolder,
  runAutoBackup,
  stopAutoBackup,
} from './autoBackup';
import { Button } from './Button';
import { phone } from './device';
import { Choice, Heading, Line, Note, Page, Row, Status } from './form';
import type { PlaceProps } from './places';
import { confirm } from './projectFields';
import { LAST_BACKUP_KEY, REMINDER_KEY, reminderDays } from './savedData';

export default function SavedDataPlace({
  backUp,
  restore,
  busy,
  design,
  past,
  future,
}: PlaceProps) {
  const [folder, setFolder] = useState(autoFolder);
  const [said, setSaid] = useState('');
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
      {autoBackupSupported ? (
        <>
          <Heading>{t('Automatic backup folder')}</Heading>
          <Note>
            {t(
              'A backup .zip is written there when the app is opened or left, if something changed. One file a day is kept.',
            )}
          </Note>
          {!!folder && <Note>{decodeURIComponent(folder)}</Note>}
          <Row>
            <Button
              label={folder ? t('Change the folder') : t('Choose a folder')}
              onPress={() =>
                void chooseAutoFolder().then(async (chosen) => {
                  if (chosen === 'failed')
                    setSaid(
                      t('Not saved. Phone storage failed; changes are lost if the app is closed.'),
                    );
                  if (chosen !== 'ok') return;
                  setFolder(autoFolder());
                  setSaid(
                    (await runAutoBackup()) === 'failed'
                      ? t('The automatic backup could not be written to the chosen folder.')
                      : '',
                  );
                })
              }
            />
            {!!folder && (
              <Button
                label={t('Turn off')}
                onPress={() => {
                  if (stopAutoBackup()) setFolder(undefined);
                }}
              />
            )}
          </Row>
        </>
      ) : (
        <Note>{t('An automatic backup folder is available on Android only.')}</Note>
      )}
      <Button
        label={t('Clean up unused pictures')}
        onPress={() => {
          try {
            const ids = phone.unusedImages(imageIdsOf([design, ...past, ...future]));
            if (!ids.length) return setSaid(t('No unused pictures on this device.'));
            confirm(
              t(
                'Delete {n|# picture|# pictures} that no saved piece, project or template uses? This cannot be undone.',
                { n: ids.length },
              ),
              t('Delete pictures'),
              () =>
                setSaid(
                  phone.removeImages(ids)
                    ? t('{n|# unused picture|# unused pictures} deleted.', { n: ids.length })
                    : t('The pictures could not be deleted.'),
                ),
            );
          } catch {
            setSaid(t('Pictures could not be read on this phone.'));
          }
        }}
      />
      <Status text={said || undefined} />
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
