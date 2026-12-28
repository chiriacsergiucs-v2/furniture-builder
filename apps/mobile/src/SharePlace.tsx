// ADR-326: share links (ADR-138, ADR-143): a link for the open piece, and opening someone's link as a copy.
import { shareIdFrom, shareLink, SHARE_KEY, type ShareLink } from '@furniture-builder/core/account';
import { buildModel } from '@furniture-builder/core/build';
import type { Design } from '@furniture-builder/core/types';
import { t, tr } from '@furniture-builder/i18n';
import { useState } from 'react';
import { Share } from 'react-native';
import { useAccount } from './account';
import { asNewPiece, readShared, saveToAccount } from './accountItems';
import { Button } from './Button';
import { phone } from './device';
import { Heading, Input, Line, Note, Page, Row, Status } from './form';
import type { PlaceProps } from './places';
import { WEB_APP_URL } from './onlineConfig';
import { useRequest } from './useRequest';

const online = () => import('./online/backend');

/** The share id of a pasted link or bare id. */
function idOf(text: string): string | null {
  const value = text.trim();
  const at = value.indexOf(SHARE_KEY);
  return shareIdFrom(at < 0 ? `${SHARE_KEY}${value}` : value.slice(at));
}

export default function SharePlace({ design, addPiece, go }: PlaceProps) {
  const [user] = useAccount();
  const request = useRequest();
  const [links, setLinks] = useState<ShareLink[]>();
  const [pasted, setPasted] = useState('');
  const [shared, setShared] = useState<{ name: string; design: Design }>();

  const list = async (record: string) => {
    const b = (await online()).backend();
    setLinks((await b.listShares()).filter((s) => s.recordId === record && !s.stoppedAt));
  };
  const show = () =>
    request.run(async () => {
      const link = phone.accountLink(user!.id, design.id);
      if (link) await list(link.remoteId);
      else setLinks([]);
    });
  const make = () =>
    request.run(async () => {
      const { backend, shareId } = await online();
      // The latest version goes to the account first.
      const saved = await saveToAccount(backend(), user!.id, design, phone);
      if (!saved.ok) return request.say(saved.error, true);
      await backend().createShare(saved.remoteId, shareId());
      await list(saved.remoteId);
    });
  const stop = (id: string) =>
    request.run(async () => {
      await (await online()).backend().stopShare(id);
      const link = phone.accountLink(user!.id, design.id);
      if (link) await list(link.remoteId);
    });
  const open = () =>
    request.run(async () => {
      setShared(undefined);
      const id = idOf(pasted);
      if (!id)
        return request.say(t('This link no longer works. Ask the owner for a new one.'), true);
      const read = await readShared((await online()).backend(), id);
      if (!read.ok) return request.say(read.error, true);
      setShared(read);
    });
  const bounds = shared && buildModel(shared.design).bounds;

  return (
    <Page>
      <Status text={request.message?.text} error={request.message?.error} />
      <Heading>{t('Share link: {name}', { name: tr(design.name) })}</Heading>
      {user ? (
        <>
          <Note>
            {t(
              'Anyone with the link can open a copy of the latest saved version. Your item never changes. Stop sharing turns a link off.',
            )}
          </Note>
          <Row>
            <Button label={t('Make a link')} disabled={request.busy} onPress={() => void make()} />
            <Button label={t('Show links')} disabled={request.busy} onPress={() => void show()} />
          </Row>
          {links?.map((s) => {
            const url = shareLink(WEB_APP_URL, s.id);
            return (
              <Row key={s.id}>
                <Line>{url}</Line>
                <Button
                  label={t('Send link')}
                  onPress={() =>
                    void request.run(async () => {
                      await Share.share({ message: url });
                    })
                  }
                />
                <Button
                  label={t('Stop sharing')}
                  disabled={request.busy}
                  onPress={() => void stop(s.id)}
                />
              </Row>
            );
          })}
        </>
      ) : (
        <>
          <Note>{t('Sign in to share a link.')}</Note>
          <Row>
            <Button label={t('Sign in')} onPress={() => go('account')} />
          </Row>
        </>
      )}

      <Heading>{t('Open a shared link')}</Heading>
      <Input
        label={t('Share link')}
        value={pasted}
        onChangeText={setPasted}
        autoCapitalize="none"
        autoCorrect={false}
      />
      <Row>
        <Button
          label={t('Open')}
          disabled={request.busy || !pasted.trim()}
          onPress={() => void open()}
        />
      </Row>
      {shared && bounds && (
        <>
          <Line>{`${shared.name}: ${bounds.w} × ${bounds.h} × ${bounds.d} mm`}</Line>
          <Row>
            <Button
              label={t('Open a copy')}
              onPress={() => {
                if (!addPiece(asNewPiece(shared.design)))
                  request.say(t('That file could not be saved on this device.'), true);
              }}
            />
            <Button label={t('Cancel')} onPress={() => setShared(undefined)} />
          </Row>
        </>
      )}
    </Page>
  );
}
