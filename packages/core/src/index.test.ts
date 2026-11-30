import { describe, expect, it } from 'vitest';

import {
  CURRENT_SCHEMA_VERSION,
  DEFAULT_PHOTO_DURATION,
  DEFAULT_TRANSITION_DURATION,
  PACKAGE_NAME,
  addAssets,
  addClips,
  addMusicClip,
  asAssetId,
  asClipId,
  beginGesture,
  cancelGesture,
  canRedo,
  canUndo,
  commitGesture,
  createCompiler,
  createHistory,
  currentRevision,
  effectiveDuration,
  execute,
  frameTime,
  gainAt,
  maxTransitionDuration,
  minimumClipDuration,
  minimumDurationViolations,
  moveMusicClip,
  parseProjectFile,
  redo,
  redoName,
  removeClips,
  reorderClips,
  sequenceTiming,
  serializeProject,
  setClipDuration,
  setPanZoom,
  setTransition,
  toSourceTime,
  trimClip,
  trimMusicClip,
  undo,
  undoName,
  updateGesture,
  validateProject,
} from './index';

describe('core entry point', () => {
  it('exposes its package name', () => {
    const name = PACKAGE_NAME;

    expect(name).toBe('@moviemaker/core');
  });

  it('runs without a DOM', () => {
    const hasDocument = typeof (globalThis as { document?: unknown }).document;

    expect(hasDocument).toBe('undefined');
  });

  it('exposes the timing functions', () => {
    const functions = [
      frameTime,
      effectiveDuration,
      toSourceTime,
      sequenceTiming,
      minimumClipDuration,
      minimumDurationViolations,
    ];

    expect(functions.map((fn) => typeof fn)).toEqual(Array<string>(6).fill('function'));
  });

  it('exposes the project file functions, the ID casts, and schema version 1', () => {
    const functions = [parseProjectFile, serializeProject, validateProject, asAssetId, asClipId];

    expect(functions.map((fn) => typeof fn)).toEqual(Array<string>(5).fill('function'));
    expect(CURRENT_SCHEMA_VERSION).toBe(1);
  });

  it('exposes the eleven commands and maxTransitionDuration', () => {
    const functions = [
      addAssets,
      addClips,
      removeClips,
      reorderClips,
      trimClip,
      setClipDuration,
      setTransition,
      setPanZoom,
      addMusicClip,
      moveMusicClip,
      trimMusicClip,
      maxTransitionDuration,
    ];

    expect(functions.map((fn) => typeof fn)).toEqual(Array<string>(12).fill('function'));
  });

  it('exposes the default durations of a new photo clip and a new transition', () => {
    expect([DEFAULT_PHOTO_DURATION, DEFAULT_TRANSITION_DURATION]).toEqual([5_000_000, 1_000_000]);
  });

  it('exposes the history, undo and redo, and the four gesture functions', () => {
    const functions = [
      createHistory,
      execute,
      undo,
      redo,
      canUndo,
      canRedo,
      undoName,
      redoName,
      currentRevision,
      beginGesture,
      updateGesture,
      commitGesture,
      cancelGesture,
    ];

    expect(functions.map((fn) => typeof fn)).toEqual(Array<string>(13).fill('function'));
  });

  it('exposes the edit plan compiler and gainAt', () => {
    const functions = [createCompiler, gainAt];

    expect(functions.map((fn) => typeof fn)).toEqual(['function', 'function']);
  });
});
