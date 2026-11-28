import { describe, expect, it } from 'vitest';

import { asAssetId, asClipId } from '../model/index';
import type {
  AudioAsset,
  ClipId,
  PhotoAsset,
  Project,
  VideoAsset,
  VideoClip,
} from '../model/index';
import { FIXTURES } from '../project-file/fixtures/index';
import { parseProjectFile, validateProject } from '../project-file/index';
import type { ProjectModelErrorCode } from '../project-file/index';
import { MINIMUM_CLIP_MARGIN, minimumDurationViolations } from '../timing/index';
import { sequenceDurations, without } from '../commands/guards';
import {
  addAssets,
  addClips,
  addMusicClip,
  moveMusicClip,
  removeClips,
  reorderClips,
  setClipDuration,
  setPanZoom,
  setTransition,
  trimClip,
  trimMusicClip,
} from '../commands/index';
import type { CommandContext, CommandName, CommandResult, NewAsset } from '../commands/index';
import {
  beginGesture,
  cancelGesture,
  canRedo,
  canUndo,
  commitGesture,
  createHistory,
  currentRevision,
  execute,
  redo,
  redoName,
  undo,
  undoName,
  updateGesture,
} from './index';
import type { History } from './index';

const S = 1_000_000;

function fixtureProject(name: string): Project {
  const fixture = FIXTURES.find((candidate) => candidate.name === name);
  const result = parseProjectFile(fixture?.text ?? '');
  if (!result.ok) throw new Error(`fixture ${name} does not load`);
  return result.project;
}

function rejectedWith(code: ProjectModelErrorCode): unknown {
  return expect.objectContaining({ name: 'ProjectModelError', code });
}

function deepFreeze<T>(value: T): T {
  if (typeof value === 'object' && value !== null && !Object.isFrozen(value)) {
    Object.freeze(value);
    Object.values(value).forEach(deepFreeze);
  }
  return value;
}

function violations(project: Project) {
  const durations = sequenceDurations(project);
  return minimumDurationViolations(
    project.sequence.map((clip, index) => ({
      effectiveDuration: durations[index] ?? 0,
      transitionInDuration: clip.transitionIn?.duration ?? 0,
    })),
  );
}

const skeleton = fixtureProject('v1-skeleton');
const clip2 = asClipId('clip-2');

/** The video clip `clip-2` trimmed to `[in, out)`. */
function trim(inPoint: number, out: number) {
  return (project: Project): CommandResult =>
    trimClip(project, { clipId: clip2, in: inPoint, out });
}

function videoOf(project: Project): VideoClip {
  return project.sequence[1] as VideoClip;
}

function rangeOf(history: History): [number, number] {
  const clip = videoOf(currentRevision(history));
  return [clip.in, clip.out];
}

describe('createHistory (H6, H3)', () => {
  it('starts with the project as the present revision and nothing to undo or redo', () => {
    const history = createHistory(skeleton);

    expect([
      history.present === skeleton,
      currentRevision(history) === skeleton,
      canUndo(history),
      canRedo(history),
      undoName(history),
      redoName(history),
    ]).toEqual([true, true, false, false, undefined, undefined]);
  });

  it.each([0, 2])('refuses a project of schema version %s (C2)', (schemaVersion) => {
    const run = () => createHistory({ ...skeleton, schemaVersion });

    expect(run).toThrow(rejectedWith('not-current-version'));
  });

  it.each([0, -1, 1.5, Number.NaN, Number.POSITIVE_INFINITY])(
    'throws invalid-argument for the limit %s',
    (limit) => {
      const run = () => createHistory(skeleton, { limit });

      expect(run).toThrow(rejectedWith('invalid-argument'));
    },
  );
});

describe('execute, undo, and redo (H1, H2)', () => {
  it('records an applied command as one step named by the caller and returns the result beside the history', () => {
    const history = createHistory(skeleton);

    const update = execute(history, 'trim-clip', trim(2 * S, 8 * S));

    expect(update.result.ok).toBe(true);
    expect(update.history.present).toBe(update.result.ok ? update.result.project : undefined);
    expect([canUndo(update.history), undoName(update.history), canRedo(update.history)]).toEqual([
      true,
      'trim-clip',
      false,
    ]);
    expect(history.present).toBe(skeleton);
  });

  it('undo makes the previous revision present again, the same object', () => {
    const update = execute(createHistory(skeleton), 'trim-clip', trim(2 * S, 8 * S));

    const undone = undo(update.history);

    expect(undone.present).toBe(skeleton);
  });

  it('redo makes the undone revision present again, the same object', () => {
    const update = execute(createHistory(skeleton), 'trim-clip', trim(2 * S, 8 * S));

    const redone = redo(undo(update.history));

    expect(redone.present).toBe(update.history.present);
  });

  it('names the command that undo and redo would apply', () => {
    let history = createHistory(skeleton);
    history = execute(history, 'trim-clip', trim(2 * S, 8 * S)).history;
    history = execute(history, 'set-clip-duration', (project) =>
      setClipDuration(project, { clipId: asClipId('clip-1'), duration: 6 * S }),
    ).history;

    const once = undo(history);
    const twice = undo(once);

    expect([
      undoName(history),
      undoName(once),
      redoName(once),
      redoName(twice),
      undoName(twice),
    ]).toEqual(['set-clip-duration', 'trim-clip', 'set-clip-duration', 'trim-clip', undefined]);
  });

  it('undo with nothing to undo and redo with nothing to redo return the same history', () => {
    const history = createHistory(skeleton);

    expect(undo(history)).toBe(history);
    expect(redo(history)).toBe(history);
  });

  it('clears the redo steps when a new command is recorded', () => {
    const first = execute(createHistory(skeleton), 'trim-clip', trim(2 * S, 8 * S)).history;
    const undone = undo(first);
    expect(canRedo(undone)).toBe(true);

    const second = execute(undone, 'trim-clip', trim(3 * S, 8 * S)).history;

    expect([canRedo(second), redoName(second)]).toEqual([false, undefined]);
  });

  it('returns the same history, and the rejection, for a rejected command', () => {
    const history = createHistory(skeleton);

    const update = execute(history, 'trim-clip', trim(0, 13 * S));

    expect(update.history).toBe(history);
    expect(update.result).toEqual({
      ok: false,
      rejection: { code: 'beyond-source', sourceDuration: 12 * S },
    });
  });

  it('returns the same history for a command that changes nothing', () => {
    const history = createHistory(skeleton);

    const update = execute(history, 'trim-clip', trim(S, 9 * S));

    expect(update.history).toBe(history);
    expect(update.result.ok).toBe(true);
  });

  it('lets an error of a command propagate and records nothing', () => {
    const history = createHistory(skeleton);

    const run = () =>
      execute(history, 'trim-clip', (project) =>
        trimClip(project, { clipId: asClipId('nope'), in: 0, out: S }),
      );

    expect(run).toThrow(rejectedWith('unknown-id'));
  });

  it('applies, undoes, and redoes every skeleton command back to the original revision by identity', () => {
    const context: CommandContext = {
      newId: (() => {
        let n = 0;
        return () => `n-${(n += 1)}`;
      })(),
    };
    const steps: [CommandName, (project: Project) => CommandResult][] = [
      [
        'add-clips',
        (p) =>
          addClips(
            p,
            { at: 1, clips: [{ kind: 'photo', assetId: asAssetId('photo-2') }] },
            context,
          ),
      ],
      ['remove-clips', (p) => removeClips(p, { clipIds: [asClipId('clip-3')] })],
      ['reorder-clips', (p) => reorderClips(p, { clipIds: [asClipId('clip-2')], to: 0 })],
      ['trim-clip', trim(2 * S, 8 * S)],
      [
        'set-clip-duration',
        (p) => setClipDuration(p, { clipId: asClipId('clip-1'), duration: 6 * S }),
      ],
      [
        'set-transition',
        (p) =>
          setTransition(p, {
            clipId: asClipId('clip-1'),
            transition: { id: 'transition.crossfade@1' },
          }),
      ],
      ['set-pan-zoom', (p) => setPanZoom(p, { clipId: asClipId('clip-1'), panZoom: undefined })],
      [
        'add-music-clip',
        (p) =>
          addMusicClip(
            p,
            { trackId: 'music-1', assetId: asAssetId('song-1'), start: 25 * S, in: 0, out: S },
            context,
          ),
      ],
      [
        'move-music-clip',
        (p) => moveMusicClip(p, { clipId: asClipId('music-clip-1'), start: 3 * S }),
      ],
      [
        'trim-music-clip',
        (p) => trimMusicClip(p, { clipId: asClipId('music-clip-1'), in: S, out: 9 * S }),
      ],
    ];

    const revisions: Project[] = [skeleton];
    let history = createHistory(skeleton);
    for (const [name, command] of steps) {
      history = execute(history, name, command).history;
      revisions.push(history.present);
    }
    const names: (CommandName | undefined)[] = [];
    while (canUndo(history)) {
      names.push(undoName(history));
      history = undo(history);
      expect(history.present).toBe(revisions[revisions.length - 1 - names.length]);
    }
    while (canRedo(history)) history = redo(history);

    expect(names).toEqual(steps.map(([name]) => name).reverse());
    expect(history.present).toBe(revisions[revisions.length - 1]);
  });
});

describe('the limit (H3)', () => {
  it('drops the oldest step beyond the limit', () => {
    let history = createHistory(skeleton, { limit: 2 });
    const revisions: Project[] = [skeleton];
    for (const out of [8 * S, 7 * S, 6 * S]) {
      history = execute(history, 'trim-clip', trim(S, out)).history;
      revisions.push(history.present);
    }

    const once = undo(history);
    const twice = undo(once);
    const thrice = undo(twice);

    expect([
      once.present === revisions[2],
      twice.present === revisions[1],
      canUndo(twice),
      thrice,
    ]).toEqual([true, true, false, twice]);
  });

  it('keeps 100 steps by default', () => {
    let history = createHistory(skeleton);
    for (let step = 0; step < 101; step += 1) {
      history = execute(history, 'trim-clip', trim(S, 2 * S + step * 1000)).history;
    }

    let undone = 0;
    while (canUndo(history)) {
      history = undo(history);
      undone += 1;
    }

    expect(undone).toBe(100);
  });

  it('keeps the limit when a step is redone', () => {
    let history = createHistory(skeleton, { limit: 1 });
    history = execute(history, 'trim-clip', trim(S, 8 * S)).history;
    history = execute(history, 'trim-clip', trim(S, 7 * S)).history;

    const redone = redo(undo(history));

    expect([canUndo(redone), canUndo(undo(redone))]).toEqual([true, false]);
  });
});

describe('gestures (H4, H5)', () => {
  it('records 50 updates and one commit as one undo step whose undo returns the base', () => {
    let history = beginGesture(createHistory(skeleton));
    for (let step = 1; step <= 50; step += 1) {
      history = updateGesture(history, trim(S, S + 100_000 + step * 10_000)).history;
    }

    const committed = commitGesture(history, 'trim-clip');
    const undone = undo(committed);

    expect(rangeOf(committed)).toEqual([S, S + 100_000 + 50 * 10_000]);
    expect([undoName(committed), canUndo(undone), undone.present === skeleton]).toEqual([
      'trim-clip',
      false,
      true,
    ]);
  });

  it('does not change the present revision or the undo steps before the commit', () => {
    const base = beginGesture(createHistory(skeleton));

    const dragged = updateGesture(base, trim(2 * S, 8 * S)).history;

    expect([dragged.present === skeleton, canUndo(dragged), rangeOf(dragged)]).toEqual([
      true,
      false,
      [2 * S, 8 * S],
    ]);
  });

  it('computes every update from the base, not from the previous transient revision', () => {
    let history = beginGesture(createHistory(skeleton));
    history = updateGesture(history, trim(S, 5 * S)).history;

    history = updateGesture(history, (base) =>
      trimClip(base, { clipId: clip2, in: 2 * S, out: videoOf(base).out }),
    ).history;

    expect(rangeOf(history)).toEqual([2 * S, 9 * S]);
  });

  it('adds no step when the last update equals the base: a trim dragged out and back', () => {
    let history = beginGesture(createHistory(skeleton));
    history = updateGesture(history, trim(S, 5 * S)).history;
    history = updateGesture(history, trim(S, 9 * S)).history;

    const committed = commitGesture(history, 'trim-clip');

    expect([
      canUndo(committed),
      committed.present === skeleton,
      currentRevision(committed) === skeleton,
    ]).toEqual([false, true, true]);
  });

  it('keeps the previous transient revision when an update is rejected, and returns the rejection', () => {
    let history = beginGesture(createHistory(skeleton));
    history = updateGesture(history, trim(2 * S, 8 * S)).history;

    const update = updateGesture(history, trim(0, 13 * S));

    expect(update.result).toEqual({
      ok: false,
      rejection: { code: 'beyond-source', sourceDuration: 12 * S },
    });
    expect([update.history === history, rangeOf(update.history)]).toEqual([true, [2 * S, 8 * S]]);
  });

  it('reports the notices of the last update', () => {
    const history = beginGesture(createHistory(skeleton));

    const update = updateGesture(history, trim(0, MINIMUM_CLIP_MARGIN));

    expect(update.result.ok && update.result.notices.map((notice) => notice.code)).toEqual([
      'transition-removed',
      'transition-removed',
    ]);
  });

  it('commits the last transient revision, which is never a different one from the one shown', () => {
    let history = beginGesture(createHistory(skeleton));
    history = updateGesture(history, trim(2 * S, 8 * S)).history;
    const shown = currentRevision(history);

    const committed = commitGesture(history, 'trim-clip');

    expect(committed.present).toBe(shown);
  });

  it('clears the redo steps when a gesture is committed', () => {
    const first = execute(createHistory(skeleton), 'trim-clip', trim(2 * S, 8 * S)).history;
    let history = beginGesture(undo(first));
    history = updateGesture(history, trim(3 * S, 8 * S)).history;

    const committed = commitGesture(history, 'trim-clip');

    expect(canRedo(committed)).toBe(false);
  });

  it('cancels a gesture without a step', () => {
    let history = beginGesture(createHistory(skeleton));
    history = updateGesture(history, trim(2 * S, 8 * S)).history;

    const cancelled = cancelGesture(history);

    expect([currentRevision(cancelled) === skeleton, canUndo(cancelled)]).toEqual([true, false]);
  });

  it('can begin another gesture after a commit or a cancel', () => {
    let history = beginGesture(createHistory(skeleton));
    history = commitGesture(history, 'trim-clip');
    history = beginGesture(history);
    history = cancelGesture(history);

    expect(() => beginGesture(history)).not.toThrow();
  });

  it('undo during a gesture cancels it and undoes nothing else', () => {
    const first = execute(createHistory(skeleton), 'trim-clip', trim(2 * S, 8 * S)).history;
    let history = beginGesture(first);
    history = updateGesture(history, trim(3 * S, 8 * S)).history;

    const undone = undo(history);

    expect([
      undone.present === first.present,
      canUndo(undone),
      currentRevision(undone) === first.present,
    ]).toEqual([true, true, true]);
  });

  it('redo during a gesture returns the history unchanged', () => {
    const first = execute(createHistory(skeleton), 'trim-clip', trim(2 * S, 8 * S)).history;
    const history = beginGesture(undo(first));

    expect(redo(history)).toBe(history);
  });

  it('throws gesture-active for beginGesture and execute during a gesture', () => {
    const history = beginGesture(createHistory(skeleton));

    expect(() => beginGesture(history)).toThrow(rejectedWith('gesture-active'));
    expect(() => execute(history, 'trim-clip', trim(2 * S, 8 * S))).toThrow(
      rejectedWith('gesture-active'),
    );
  });

  it('throws no-gesture for updateGesture, commitGesture, and cancelGesture without a gesture', () => {
    const history = createHistory(skeleton);

    expect(() => updateGesture(history, trim(2 * S, 8 * S))).toThrow(rejectedWith('no-gesture'));
    expect(() => commitGesture(history, 'trim-clip')).toThrow(rejectedWith('no-gesture'));
    expect(() => cancelGesture(history)).toThrow(rejectedWith('no-gesture'));
  });

  it('lets an error of an update propagate and keeps the gesture', () => {
    const history = beginGesture(createHistory(skeleton));

    const run = () =>
      updateGesture(history, (base) => trimClip(base, { clipId: asClipId('nope'), in: 0, out: S }));

    expect(run).toThrow(rejectedWith('unknown-id'));
    expect(currentRevision(history)).toBe(skeleton);
  });
});

describe('immutability (H7)', () => {
  it('never mutates a deeply frozen history, gestures included', () => {
    const frozen = deepFreeze(createHistory(fixtureProject('v1-skeleton')));

    const run = () => {
      const executed = deepFreeze(execute(frozen, 'trim-clip', trim(2 * S, 8 * S)).history);
      const undone = deepFreeze(undo(executed));
      const redone = deepFreeze(redo(undone));
      const gesture = deepFreeze(beginGesture(redone));
      const updated = deepFreeze(updateGesture(gesture, trim(3 * S, 8 * S)).history);
      const committed = deepFreeze(commitGesture(updated, 'trim-clip'));
      deepFreeze(cancelGesture(beginGesture(committed)));
    };

    expect(run).not.toThrow();
  });

  it('returns a new history from execute and leaves the old one as it was', () => {
    const history = createHistory(skeleton);

    execute(history, 'trim-clip', trim(2 * S, 8 * S));

    expect([history.present === skeleton, canUndo(history)]).toEqual([true, false]);
  });
});

/** A small seeded generator (mulberry32), so a failing walk can be replayed. */
function seeded(seed: number): () => number {
  let state = seed;
  return () => {
    state = (state + 0x6d2b79f5) | 0;
    let mixed = Math.imul(state ^ (state >>> 15), 1 | state);
    mixed = (mixed + Math.imul(mixed ^ (mixed >>> 7), 61 | mixed)) ^ mixed;
    return ((mixed ^ (mixed >>> 14)) >>> 0) / 4294967296;
  };
}

describe('a random walk of skeleton commands', () => {
  const templates = skeleton.assets;
  const photoTemplate = templates[asAssetId('photo-1')] as PhotoAsset;
  const videoTemplate = templates[asAssetId('video-1')] as VideoAsset;
  const audioTemplate = templates[asAssetId('song-1')] as AudioAsset;
  const presets = [
    'transition.crossfade@1',
    'transition.fade-black@1',
    'transition.wipe.bow-tie-horizontal@1',
  ];

  function step(
    rng: () => number,
    project: Project,
    context: CommandContext,
  ): [CommandName, (p: Project) => CommandResult] {
    const int = (count: number) => Math.floor(rng() * count);
    const pick = <T>(items: readonly T[]): T => items[int(items.length)] as T;
    const assets = Object.values(project.assets);
    const photos = assets.filter((asset) => asset.kind === 'photo');
    const videos = assets.filter((asset) => asset.kind === 'video');
    const audios = assets.filter((asset) => asset.kind === 'audio');
    const sequence = project.sequence;
    const musicClips = project.music.flatMap((track) => track.clips);

    const hex = () => Array.from({ length: 64 }, () => '0123456789abcdef'[int(16)]).join('');
    const addSomeAssets = (): [CommandName, (p: Project) => CommandResult] => {
      const template = pick<NewAsset>([
        without(photoTemplate, 'id'),
        without(videoTemplate, 'id'),
        without(audioTemplate, 'id'),
      ]);
      return [
        'add-assets',
        (p) =>
          addAssets(p, [{ ...template, fingerprint: `fp1-${1 + int(1000)}-${hex()}` }], context),
      ];
    };

    switch (int(11)) {
      case 1: {
        const usable = [...photos, ...videos];
        if (usable.length === 0) return addSomeAssets();
        const clips = Array.from({ length: 1 + int(3) }, () => {
          const asset = pick(usable);
          return asset.kind === 'photo'
            ? {
                kind: 'photo' as const,
                assetId: asset.id,
                ...(rng() < 0.5 ? {} : { duration: 50_000 + int(6 * S) }),
              }
            : { kind: 'video' as const, assetId: asset.id };
        });
        const at = int(sequence.length + 1);
        return ['add-clips', (p) => addClips(p, { at, clips }, context)];
      }
      case 2: {
        const clipIds = sequence.filter(() => rng() < 0.3).map((clip) => clip.id);
        return ['remove-clips', (p) => removeClips(p, { clipIds })];
      }
      case 3: {
        const clipIds = sequence
          .filter(() => rng() < 0.4)
          .map((clip) => clip.id)
          .reverse();
        const to = int(sequence.length - clipIds.length + 1);
        return ['reorder-clips', (p) => reorderClips(p, { clipIds, to })];
      }
      case 4: {
        const videosInSequence = sequence.filter(
          (clip): clip is VideoClip => clip.kind === 'video',
        );
        if (videosInSequence.length === 0) return addSomeAssets();
        const clip = pick(videosInSequence);
        const duration = (project.assets[clip.assetId] as VideoAsset).metadata.duration;
        const inPoint = int(duration - 1);
        const out = inPoint + 1 + int(duration - inPoint);
        return ['trim-clip', (p) => trimClip(p, { clipId: clip.id, in: inPoint, out })];
      }
      case 5: {
        const timed = sequence.filter((clip) => clip.kind !== 'video');
        if (timed.length === 0) return addSomeAssets();
        const clipId = pick(timed).id;
        const duration = 50_000 + int(8 * S);
        return ['set-clip-duration', (p) => setClipDuration(p, { clipId, duration })];
      }
      case 6: {
        if (sequence.length === 0) return addSomeAssets();
        const clipId = pick(sequence).id;
        const transition =
          rng() < 0.2
            ? undefined
            : { id: pick(presets), ...(rng() < 0.3 ? {} : { duration: 1 + int(3 * S) }) };
        return ['set-transition', (p) => setTransition(p, { clipId, transition })];
      }
      case 7: {
        const photoClips = sequence.filter((clip) => clip.kind === 'photo');
        if (photoClips.length === 0) return addSomeAssets();
        const clipId = pick(photoClips).id;
        const rect = () => ({
          x: int(60) / 100,
          y: int(60) / 100,
          width: (1 + int(40)) / 100,
          height: (1 + int(40)) / 100,
        });
        const panZoom =
          rng() < 0.2 ? undefined : { presetId: 'panzoom.slow-zoom@1', start: rect(), end: rect() };
        return ['set-pan-zoom', (p) => setPanZoom(p, { clipId, panZoom })];
      }
      case 8: {
        if (audios.length === 0 || project.music.length === 0) return addSomeAssets();
        const asset = pick(audios) as AudioAsset;
        const track = pick(project.music);
        const inPoint = int(asset.metadata.duration - 1);
        const out = inPoint + 1 + int(asset.metadata.duration - inPoint);
        const start = int(60 * S);
        return [
          'add-music-clip',
          (p) =>
            addMusicClip(
              p,
              { trackId: track.id, assetId: asset.id, start, in: inPoint, out },
              context,
            ),
        ];
      }
      case 9: {
        if (musicClips.length === 0) return addSomeAssets();
        const clipId = pick(musicClips).id;
        const start = int(60 * S);
        return ['move-music-clip', (p) => moveMusicClip(p, { clipId, start })];
      }
      case 10: {
        if (musicClips.length === 0) return addSomeAssets();
        const clip = pick(musicClips);
        const duration = (project.assets[clip.assetId] as AudioAsset).metadata.duration;
        const inPoint = int(duration - 1);
        const out = inPoint + 1 + int(duration - inPoint);
        return [
          'trim-music-clip',
          (p) => trimMusicClip(p, { clipId: clip.id as ClipId, in: inPoint, out }),
        ];
      }
      default:
        return addSomeAssets();
    }
  }

  it.each(FIXTURES.map((fixture) => [fixture.name]))(
    'from %s: every applied revision is valid with no minimum duration violation, and undoing and redoing returns the same revisions by identity',
    (name) => {
      const start = deepFreeze(fixtureProject(name));
      const rng = seeded(20_261_128);
      let counter = 0;
      const context: CommandContext = { newId: () => `w-${(counter += 1)}` };
      let history = createHistory(start, { limit: 2000 });
      const revisions: Project[] = [start];
      let rejections = 0;
      const appliedNames = new Set<CommandName>();

      for (let index = 0; index < 1000; index += 1) {
        const [commandName, command] = step(rng, history.present, context);
        const update = execute(history, commandName, command);
        if (!update.result.ok) {
          rejections += 1;
          expect(update.history).toBe(history);
          continue;
        }
        if (update.history !== history) {
          expect(validateProject(update.history.present)).toEqual([]);
          expect(violations(update.history.present)).toEqual([]);
          deepFreeze(update.history.present);
          revisions.push(update.history.present);
          appliedNames.add(commandName);
        }
        history = update.history;
      }

      let current = history;
      for (let index = revisions.length - 2; index >= 0; index -= 1) {
        current = undo(current);
        expect(current.present).toBe(revisions[index]);
      }
      expect(canUndo(current)).toBe(false);
      for (let index = 1; index < revisions.length; index += 1) {
        current = redo(current);
        expect(current.present).toBe(revisions[index]);
      }

      expect(revisions.length).toBeGreaterThan(200);
      expect(appliedNames.size).toBe(11);
      expect(rejections).toBeGreaterThan(0);
      expect(current.present).toBe(history.present);
    },
  );
});
