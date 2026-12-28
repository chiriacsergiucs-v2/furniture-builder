// ADR-326: the assistant (ADR-239, ADR-240): the switch, the consent, the chat, the preview and Apply / Discard.
// Nothing is sent while switched off, signed out or before the consent.
import { parseReply, type ChatTurn } from '@furniture-builder/core/assistant';
import { t } from '@furniture-builder/i18n';
import { useState } from 'react';
import { useAccount } from './account';
import { ASSISTANT_MAX_TEXT, assistantRequest, previewPlan, type Preview } from './assistantNative';
import { Button } from './Button';
import { phone } from './device';
import { Input, Line, Note, Page, Row, Status } from './form';
import type { PlaceProps } from './places';
import { useRequest } from './useRequest';

const online = () => import('./online/backend');

const ON_KEY = 'assistant';
const consentKey = (user: string) => `assistant-consent:${user}`;

type Turn = ChatTurn | { role: 'error'; text: string };

/** The conversation belongs to one account and one piece (A24-011); kept while the app runs. */
let kept: { key: string; lines: Turn[] } = { key: '', lines: [] };

export default function AssistantPlace({ design, update, go }: PlaceProps) {
  const [user] = useAccount();
  const key = `${user?.id}:${design.id}`;
  if (kept.key !== key) kept = { key, lines: [] };
  const [enabled, setEnabled] = useState(() => phone.setting(ON_KEY) === '1');
  const [consented, setConsented] = useState(
    () => !!user && phone.setting(consentKey(user.id)) === '1',
  );
  const [lines, setLines] = useState(kept.lines);
  const [preview, setPreview] = useState<Preview>();
  const [text, setText] = useState('');
  const request = useRequest();

  const say = (line: Turn) => {
    kept.lines = [...kept.lines, line];
    setLines(kept.lines);
  };
  const turnOn = (on: boolean) => {
    phone.saveSetting(ON_KEY, on ? '1' : null);
    setEnabled(on);
  };
  const send = () =>
    request.run(async () => {
      const message = text.trim();
      if (!message || !enabled || !consented || !user) return;
      const history = kept.lines
        .filter((l): l is ChatTurn => l.role !== 'error' && !!l.text.trim())
        .slice(-20)
        .map((l) => ({ role: l.role, text: l.text.slice(0, ASSISTANT_MAX_TEXT) }));
      setText('');
      setPreview(undefined);
      say({ role: 'user', text: message });
      const res = await (
        await online()
      )
        .backend()
        .askAssistant(assistantRequest(message, history, design));
      if (!res.ok) return say({ role: 'error', text: res.error });
      const reply = parseReply(res.reply);
      if (!reply)
        return say({
          role: 'error',
          text: t('The assistant gave an answer the app cannot read. Nothing changed.'),
        });
      if (reply.kind === 'question') return say({ role: 'assistant', text: reply.text });
      const run = previewPlan(design, reply.calls);
      if (!run.ok)
        return say({
          role: 'error',
          text: t('The assistant’s plan was rejected, nothing changed: {why}', {
            why: run.problems.slice(0, 3).join('; '),
          }),
        });
      say({ role: 'assistant', text: reply.summary });
      setPreview(run.preview);
    });
  const apply = () => {
    if (!preview) return;
    setPreview(undefined);
    if (JSON.stringify(preview.base) !== JSON.stringify(design))
      return say({
        role: 'error',
        text: t('The design changed since this preview, so it was not applied. Ask again.'),
      });
    update(preview.next);
    say({ role: 'assistant', text: t('Applied. Undo takes it back in one step.') });
  };

  return (
    <Page>
      <Button
        label={t('Use the assistant on this device')}
        toggle
        on={enabled}
        onPress={() => turnOn(!enabled)}
      />
      {!enabled ? (
        <Note>{t('The assistant is off. Nothing is sent anywhere.')}</Note>
      ) : !user ? (
        <>
          <Note>{t('Sign in to use the assistant.')}</Note>
          <Row>
            <Button label={t('Sign in')} onPress={() => go('account')} />
          </Row>
        </>
      ) : !consented ? (
        <>
          <Line>
            {t(
              'The assistant sends your message, the open piece or project and what is selected to this app’s server, which passes them to an AI model provider (Anthropic). Pictures, other projects and your saved data are not sent. Each request costs the app’s owner money, and there is a daily limit per account.',
            )}
          </Line>
          <Note>
            {t('It shows each change before anything happens; you choose Apply or Discard.')}
          </Note>
          <Row>
            <Button
              label={t('Accept and start')}
              onPress={() => {
                phone.saveSetting(consentKey(user.id), '1');
                setConsented(true);
              }}
            />
            <Button label={t('No, turn it off')} onPress={() => turnOn(false)} />
          </Row>
        </>
      ) : (
        <>
          {lines.map((l, i) => (
            <Status
              key={i}
              text={`${l.role === 'user' ? t('You') : t('Assistant')}: ${l.text}`}
              error={l.role === 'error'}
            />
          ))}
          {request.busy && <Note>{t('Thinking…')}</Note>}
          <Status text={request.message?.text} error={request.message?.error} />
          {preview && (
            <>
              {preview.changes.length === 0 && (
                <Note>{t('This plan changes nothing in the design.')}</Note>
              )}
              {preview.changes.map((c, i) => (
                <Line key={i}>{`${c.path}: ${c.before} → ${c.after}`}</Line>
              ))}
              {preview.diagnostics.map((d, i) => (
                <Status
                  key={i}
                  text={`${d.severity === 'error' ? t('Error') : t('Warning')}: ${d.message}`}
                  error={d.severity === 'error'}
                />
              ))}
              <Row>
                <Button label={t('Apply')} onPress={apply} />
                <Button
                  label={t('Discard')}
                  onPress={() => {
                    setPreview(undefined);
                    say({ role: 'assistant', text: t('Discarded. Nothing changed.') });
                  }}
                />
              </Row>
            </>
          )}
          <Input
            label={t('Your request')}
            value={text}
            onChangeText={setText}
            multiline
            maxLength={ASSISTANT_MAX_TEXT}
          />
          <Row>
            <Button
              label={t('Send')}
              disabled={request.busy || !text.trim()}
              onPress={() => void send()}
            />
          </Row>
        </>
      )}
    </Page>
  );
}
