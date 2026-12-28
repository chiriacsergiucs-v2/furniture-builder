// ADR-130: the web app's privacy notice, with what differs on a phone. Engineering guidance, not legal advice.
import { t } from '@furniture-builder/i18n';
import { Heading, Line } from './form';

export function PrivacyNotice() {
  return (
    <>
      <Line>
        {t(
          'Furniture Builder works on this phone without an account and then sends nothing anywhere. This notice is about the optional account.',
        )}
      </Line>
      <Heading>{t('Who is responsible')}</Heading>
      <Line>
        {t('The app’s owner, a private person. Contact: {email}.', {
          email: 'Beliserii@gmail.com',
        })}
      </Line>
      <Heading>{t('What is stored, and why')}</Heading>
      <Line>
        {t('Your email address, and your name if you sign in with Google: to sign you in.')}
      </Line>
      <Line>
        {t(
          'The pieces and templates you save to your account, and the board pictures they use: to keep them for you and open them on your other devices.',
        )}
      </Line>
      <Line>
        {t('The share links you make: so people with a link can open a copy of that item.')}
      </Line>
      <Line>
        {t(
          'If you use the assistant: your message, the earlier messages of the chat, the open piece or project and what is selected, to answer you. The app stores no chat or design from these requests; it counts your requests per day, to apply the daily limit.',
        )}
      </Line>
      <Line>
        {t('No tracking, analytics or advertising. Nothing is sold or shared for marketing.')}
      </Line>
      <Heading>{t('Where')}</Heading>
      <Line>
        {t(
          'With Supabase, the app’s database and sign-in service, in a data centre in the European Union. Google signs you in when you choose Continue with Google. Assistant requests go through the app’s server to Anthropic, the AI model provider.',
        )}
      </Line>
      <Heading>{t('On this device')}</Heading>
      <Line>
        {t(
          'Your sign-in is kept in this app’s storage on the phone so it opens signed in, offline too. It is strictly needed for the account you asked for.',
        )}
      </Line>
      <Heading>{t('How long')}</Heading>
      <Line>
        {t(
          'Until you delete it. An item you delete stays in Recently deleted in account for 7 days and is then removed by a daily job on the server. Delete my account removes your account, every item in it and every share link at once; the service’s own backups age out on its schedule.',
        )}
      </Line>
      <Heading>{t('Your rights')}</Heading>
      <Line>
        {t(
          'You can see and download your data (Export my data), correct it, and delete it (Delete my account), or write to the contact above. You can also complain to the Romanian data protection authority (ANSPDCP).',
        )}
      </Line>
    </>
  );
}
