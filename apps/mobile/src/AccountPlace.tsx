// ADR-326: the optional account (ADR-136): sign in, save the open piece, open account pieces, export, delete.
// Opening this place sends nothing until a button is pressed; signed in, it also checks the session.
import type { AccountUser, RemoteRecord, ShareLink } from '@furniture-builder/core/account';
import { t, tr } from '@furniture-builder/i18n';
import { useEffect, useState } from 'react';
import { Alert } from 'react-native';
import { useAccount } from './account';
import { accountExport, asNewPiece, pieceOf, saveToAccount } from './accountItems';
import { Button } from './Button';
import { phone, saveBackup } from './device';
import { Heading, Input, Line, Note, Page, Row, Status } from './form';
import type { PlaceProps } from './places';
import { PrivacyNotice } from './PrivacyNotice';
import { useRequest } from './useRequest';

const online = () => import('./online/backend');

export default function AccountPlace(props: PlaceProps) {
  const [user, remember] = useAccount();
  const [privacy, setPrivacy] = useState(false);
  return (
    <Page>
      {user ? (
        <SignedIn {...props} user={user} forget={() => remember(null)} />
      ) : (
        <SignIn remember={remember} />
      )}
      <Button label={t('Privacy notice')} on={privacy} onPress={() => setPrivacy(!privacy)} />
      {privacy && <PrivacyNotice />}
    </Page>
  );
}

function SignIn({ remember }: { remember: (user: AccountUser) => void }) {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const request = useRequest();
  const send = (create: boolean) =>
    request.run(async () => {
      const b = (await online()).backend();
      const r = await (create ? b.signUp : b.signInWithPassword)(email.trim(), password);
      if (!r.ok) return request.say(r.error, true);
      remember(r.user);
    });
  const ready = !request.busy && !!email.trim() && !!password;
  return (
    <>
      <Line>
        {t(
          'Sign in to save your pieces and templates to your account. Everything still works on this device without an account.',
        )}
      </Line>
      <Input
        label={t('Email')}
        value={email}
        onChangeText={setEmail}
        keyboardType="email-address"
        autoCapitalize="none"
        autoCorrect={false}
        autoComplete="email"
      />
      <Input
        label={t('Password')}
        value={password}
        onChangeText={setPassword}
        secureTextEntry
        autoCapitalize="none"
        autoComplete="current-password"
      />
      <Status text={request.message?.text} error={request.message?.error} />
      <Row>
        <Button label={t('Sign in')} disabled={!ready} onPress={() => void send(false)} />
        <Button label={t('Create account')} disabled={!ready} onPress={() => void send(true)} />
      </Row>
      <Note>{t('Google sign-in and a password reset are in the web app.')}</Note>
      <Note>
        {t('Your sign-in is kept on this device so the app opens signed in, offline too.')}
      </Note>
    </>
  );
}

function SignedIn({
  design,
  addPiece,
  user,
  forget,
}: PlaceProps & { user: AccountUser; forget: () => void }) {
  const request = useRequest();
  const [pieces, setPieces] = useState<RemoteRecord[]>();
  const [links, setLinks] = useState<(ShareLink & { name: string })[]>([]);
  const [typed, setTyped] = useState<string>();

  const load = async () => {
    const b = (await online()).backend();
    // Offline this throws and the account stays; a session that ended gives none.
    if (!(await b.currentUser())) return forget();
    const [records, shares] = await Promise.all([b.listRecords(), b.listShares()]);
    setPieces(records.filter((r) => r.kind === 'design' && !r.deletedAt));
    const names = new Map(records.map((r) => [r.id, r.name]));
    setLinks(
      shares.filter((s) => !s.stoppedAt).map((s) => ({ ...s, name: names.get(s.recordId) ?? '' })),
    );
  };
  useEffect(() => {
    void request.run(load);
    // Once, when the place opens.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const save = () =>
    request.run(async () => {
      const r = await saveToAccount((await online()).backend(), user.id, design, phone);
      if (!r.ok) return request.say(r.error, true);
      await load();
      request.say(
        r.keptBoth
          ? t('The account’s copy had changed, so both are kept.')
          : t('“{name}” is saved to your account.', { name: tr(design.name) }),
      );
    });
  const open = (record: RemoteRecord) => {
    const stored = pieceOf(record.body);
    if (!stored)
      return request.say(
        t('“{name}” could not be updated from your account. Update the app.', {
          name: record.name,
        }),
        true,
      );
    const copy = asNewPiece(stored);
    // Linked first: saving it again then updates this record.
    phone.saveAccountLink(user.id, copy.id, record.id, record.revision);
    if (!addPiece(copy)) request.say(t('That file could not be saved on this device.'), true);
  };
  const stop = (id: string) =>
    request.run(async () => {
      await (await online()).backend().stopShare(id);
      await load();
    });
  const exportData = () =>
    request.run(async () => {
      const zip = await accountExport((await online()).backend(), user);
      const name = await saveBackup(zip.name, zip.bytes);
      if (name !== null) request.say(t('Your data was saved.'));
    });
  const signOut = () =>
    Alert.alert(
      t('Sign out of {email}? Your designs stay on this device.', { email: user.email }),
      undefined,
      [
        { text: t('Cancel'), style: 'cancel' },
        {
          text: t('Sign out'),
          onPress: () =>
            void request.run(async () => {
              try {
                await (await online()).backend().signOut();
              } finally {
                forget();
              }
            }),
        },
      ],
    );
  const deleteAccount = () =>
    request.run(async () => {
      const r = await (await online()).backend().deleteAccount();
      if (!r.ok) return request.say(r.error, true);
      forget();
    });

  const onPhone = phone.linkedRecords(user.id);
  return (
    <>
      <Line>{user.email}</Line>
      <Note>
        {t('This phone does not upload by itself: save each piece to your account when you want.')}
      </Note>
      <Status text={request.message?.text} error={request.message?.error} />
      <Row>
        <Button
          label={t('Save “{name}” to account', { name: tr(design.name) })}
          disabled={request.busy}
          onPress={() => void save()}
        />
        <Button label={t('Retry')} disabled={request.busy} onPress={() => void request.run(load)} />
      </Row>

      <Heading>{t('In your account')}</Heading>
      {pieces?.map((r) => (
        <Row key={r.id}>
          <Line>{r.name}</Line>
          {onPhone.has(r.id) ? (
            <Note>{t('on this phone')}</Note>
          ) : (
            <Button
              label={t('Open')}
              name={`${t('Open')}: ${r.name}`}
              disabled={request.busy}
              onPress={() => open(r)}
            />
          )}
        </Row>
      ))}

      {links.length > 0 && <Heading>{t('Shared links')}</Heading>}
      {links.map((s) => (
        <Row key={s.id}>
          <Line>{s.name || t('Item')}</Line>
          <Button
            label={t('Stop sharing')}
            name={`${t('Stop sharing')}: ${s.name}`}
            disabled={request.busy}
            onPress={() => void stop(s.id)}
          />
        </Row>
      ))}

      <Heading>{t('Your data')}</Heading>
      <Row>
        <Button
          label={t('Export my data')}
          disabled={request.busy}
          onPress={() => void exportData()}
        />
        <Button label={t('Sign out')} disabled={request.busy} onPress={signOut} />
        <Button label={t('Delete my account')} onPress={() => setTyped('')} />
      </Row>
      {typed !== undefined && (
        <>
          <Line>
            {t(
              'This deletes your account, every item saved in it and every share link, at once. It cannot be undone. Your designs on this device stay. Type your email to confirm.',
            )}
          </Line>
          <Input
            label={t('Your email')}
            value={typed}
            onChangeText={setTyped}
            keyboardType="email-address"
            autoCapitalize="none"
            autoCorrect={false}
          />
          <Row>
            <Button
              label={t('Delete my account')}
              disabled={request.busy || typed.trim() !== user.email}
              onPress={() => void deleteAccount()}
            />
            <Button label={t('Cancel')} onPress={() => setTyped(undefined)} />
          </Row>
        </>
      )}
    </>
  );
}
