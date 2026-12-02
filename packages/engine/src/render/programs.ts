import { ProgramError } from '../backend/index';
import type { BackendProgram, RenderBackend } from '../backend/index';
import { PRESET_PROGRAMS } from '../presets/index';

export interface ProgramCache {
  /**
   * The compiled program of a shader preset, created on first use; `undefined` for an ID with no shader program and
   * for one whose compile or link failed, which is not tried again. A compile or link error while the context is lost
   * is thrown, not remembered.
   */
  get(presetId: string): BackendProgram | undefined;
  /** Forgets every program and every failure without deleting anything: the context that owned them is gone. */
  forgetAll(): void;
}

/** `report` is called once per preset with a failed program, until `forgetAll`. */
export function createProgramCache(
  backend: Pick<RenderBackend, 'createProgram' | 'isContextLost'>,
  report: (presetId: string, error: ProgramError) => void,
): ProgramCache {
  // `null` is a remembered failure.
  let programs = new Map<string, BackendProgram | null>();

  return {
    get(presetId) {
      const kept = programs.get(presetId);
      if (kept !== undefined) return kept ?? undefined;
      const preset = Object.hasOwn(PRESET_PROGRAMS, presetId)
        ? PRESET_PROGRAMS[presetId]
        : undefined;
      if (preset?.kind !== 'shader') return undefined;
      try {
        const program = backend.createProgram(preset.fragment);
        programs.set(presetId, program);
        return program;
      } catch (error) {
        // A compile that fails because the context is lost says nothing about the shader.
        if (!(error instanceof ProgramError) || backend.isContextLost()) throw error;
        programs.set(presetId, null);
        report(presetId, error);
        return undefined;
      }
    },

    forgetAll() {
      programs = new Map();
    },
  };
}
