import { useEffect, useState } from 'react';
import { t } from '@furniture-builder/i18n';
import { pictureHolders } from '@furniture-builder/core/project';
import { reviewPackFiles, reviewPackZip, type PackFile } from '@furniture-builder/core/reviewPack';
import { withPictures } from '../persist/images';
import { withModels } from '../persist/models';
import { useDesign } from '../store/designStore';
import { Dialog } from './Dialogs';
import { InfoTip } from './controls';
import { useBought } from './useBought';
import { Icon } from './icons';
import { saveFile } from '../shared/platform';
import { fileName } from './shell/files';
import { getPrintLang, PRINT_DATE_LOCALE, pt } from '@furniture-builder/i18n/print';

/**
 * Hand to a professional (ADR-121): one .zip with the summary to print, the parts CSV, the plan and 3D drawings and the
 * project file, saved on the device or passed to the device's Share sheet where it offers one. The app itself sends
 * nothing (ADR-002): Share hands the file to the operating system, which the user picks the way to send with.
 */
export function ReviewPackDialog({ open, onClose }: { open: boolean; onClose: () => void }) {
  const project = useDesign((s) => s.project);
  const pm = useDesign((s) => s.projectModel);
  const [pack, setPack] = useState<{ files: PackFile[]; zip: Uint8Array; name: string } | null>(
    null,
  );
  const [msg, setMsg] = useState<string | null>(null);
  // Bought run parts are marked in the parts list (G-759).
  const { bought, ready, failed } = useBought(open ? project : null);
  useEffect(() => {
    if (!open || !project || !pm || !ready) return;
    let live = true;
    void (async () => {
      // Never offer the pack, or show the message, of another project or an earlier state of this one.
      setPack(null);
      setMsg(null);
      let json: string;
      try {
        json = JSON.stringify(
          await withPictures(await withModels(project), pictureHolders(project)),
          null,
          2,
        );
      } catch {
        // Said in the dialog; Download stays off (ADR-260).
        if (live)
          setMsg(
            t(
              'The pack could not be made: pictures or 3D models could not be read from this browser.',
            ),
          );
        return;
      }
      const base = fileName(project.name);
      const files = reviewPackFiles(
        project,
        pm,
        json,
        base,
        new Date().toLocaleDateString(PRINT_DATE_LOCALE[getPrintLang()]),
        bought,
      );
      if (live)
        setPack({
          files,
          zip: reviewPackZip(files, new Date()),
          name: `${base}-${pt('de-verificat')}.zip`,
        });
    })();
    return () => {
      live = false;
    };
  }, [open, project, pm, ready, bought]);
  if (!project) return null;
  const file = pack
    ? new File([pack.zip as BlobPart], pack.name, { type: 'application/zip' })
    : null;
  const canShare =
    !!file && typeof navigator.canShare === 'function' && navigator.canShare({ files: [file] });
  const errors = pm?.diagnostics.filter((d) => d.severity === 'error').length ?? 0;
  return (
    <Dialog
      open={open}
      onClose={() => {
        setMsg(null);
        onClose();
      }}
      title={t('Hand to a professional')}
      info={
        <InfoTip label={t('About the review pack')} align="start">
          {t(
            'One .zip to send to a joiner or kitchen fitter to check the plan. Nothing leaves this device until you send it yourself.',
          )}
        </InfoTip>
      }
      footer={
        <>
          {canShare && (
            <button
              type="button"
              className="btn outline"
              onClick={() =>
                void navigator
                  .share({ files: [file!], title: project.name })
                  .catch(() => setMsg(t('Sharing was cancelled; save the .zip instead.')))
              }
            >
              <Icon name="upload" className="sm" />
              {t('Share…')}
            </button>
          )}
          <button
            type="button"
            className="btn solid"
            disabled={!pack}
            onClick={() => {
              if (!pack) return;
              void saveFile(pack.name, pack.zip as BlobPart, 'application/zip').then(
                (saved) => saved && setMsg(t('Saved {name}.', { name: pack.name })),
              );
            }}
          >
            <Icon name="download" className="sm" />
            {t('Download .zip')}
          </button>
        </>
      }
    >
      {failed && <p className="hint warn">{t('Seller products could not be loaded.')}</p>}
      <p>{t('The pack holds:')}</p>
      <ul className="pack-files">
        {(pack?.files ?? []).map((f) => (
          <li key={f.name}>
            {f.what} <small>{f.name}</small>
          </li>
        ))}
      </ul>
      {errors > 0 && (
        <p className="hint" role="note">
          {t('The project has {n|# problem|# problems}; they are listed in the summary.', {
            n: errors,
          })}
        </p>
      )}
      {msg && (
        <p className="hint" role="status">
          {msg}
        </p>
      )}
    </Dialog>
  );
}
