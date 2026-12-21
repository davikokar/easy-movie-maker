import { useState, useSyncExternalStore } from 'react';
import type { DocumentResult } from '@moviemaker/app-state';
import { setClipDuration } from '@moviemaker/core';
import type { Project } from '@moviemaker/core';

import { ASSET_PLATFORM } from './app-session';
import type { PlaygroundSession } from './app-session';
import { fixtures } from './fixtures';

// Two photo clips, so that an edit changes something a restore can show.
const DEMO_FIXTURE = 'missing-photos';
const EDIT_STEP = 1_000_000;

// The fixture's assets have no location, which a project file refuses, so a restore would too.
const demoProject = (): Project => {
  const { assets, ...rest } = fixtures[DEMO_FIXTURE];
  return {
    ...rest,
    assets: Object.fromEntries(
      Object.entries(assets).map(([id, asset]) => [
        id,
        { ...asset, locations: { [ASSET_PLATFORM]: `opfs:media/${asset.fileName}` } },
      ]),
    ),
  };
};

const describeResult = (what: string, result: DocumentResult): string =>
  result.ok ? `${what}: done` : `${what}: ${result.failure.code}`;

// A test surface for the session's recovery check and autosave, not the product's Restore dialog.
export function RecoveryPanel({ session }: { session: PlaygroundSession }) {
  const [offer, setOffer] = useState(() => session.documents.recovery());
  const [answer, setAnswer] = useState('none');
  const { document } = useSyncExternalStore(session.store.subscribe, session.store.getState);
  const firstPhoto = document?.revision.sequence.find((clip) => clip.kind === 'photo');

  const restore = async () => {
    const result = await session.documents.restore();
    setOffer(session.documents.recovery());
    setAnswer(describeResult('Restore', result));
  };

  const discard = async () => {
    const result = await session.documents.discardRecovery();
    setOffer(session.documents.recovery());
    setAnswer(describeResult('Discard', result));
  };

  const newDocument = async () =>
    setAnswer(describeResult('New document', await session.documents.newDocument(demoProject())));

  const editDocument = () => {
    if (firstPhoto?.kind !== 'photo') return setAnswer('Edit document: no photo clip');
    const edited = session.store.execute('set-clip-duration', (project) =>
      setClipDuration(project, {
        clipId: firstPhoto.id,
        duration: firstPhoto.duration + EDIT_STEP,
      }),
    );
    if (!edited.ok) return setAnswer(`Edit document: ${edited.refused}`);
    setAnswer(
      edited.result.ok ? 'Edit document: done' : `Edit document: ${edited.result.rejection.code}`,
    );
  };

  return (
    <section aria-label="Document">
      {offer !== undefined && (
        <section aria-label="Restore dialog">
          <p>
            Unsaved work was found: {offer.file?.name ?? 'a document never saved'}, copied{' '}
            {new Date(offer.modified).toLocaleString()}
            {offer.restorable ? '' : '; the copy cannot be restored'}
            {offer.readOnly === undefined ? '' : '; it opens read-only'}
          </p>
          <button type="button" disabled={!offer.restorable} onClick={() => void restore()}>
            Restore
          </button>{' '}
          <button type="button" onClick={() => void discard()}>
            Discard
          </button>
        </section>
      )}
      <p>
        <button type="button" disabled={offer !== undefined} onClick={() => void newDocument()}>
          New document
        </button>{' '}
        <button type="button" disabled={document === undefined} onClick={editDocument}>
          Edit document
        </button>
      </p>
      <p>
        Document:{' '}
        {document === undefined
          ? 'none'
          : `${document.revision.name}, first photo clip ${firstPhoto?.kind === 'photo' ? firstPhoto.duration : 'none'} µs, ${document.dirty ? 'unsaved changes' : 'no changes'}`}
      </p>
      <p>Last answer: {answer}</p>
    </section>
  );
}
