import type { Project } from '../model/index';
import { audioSegments } from './audio-segments';
import { buildCaptions, buildClips, createCompileState } from './layers';
import { placeMovie } from './placement';
import type { Compile, CompileContext, CompileMode, EditPlan } from './types';
import { visualSegments } from './visual-segments';

function compilePlan(revision: Project, mode: CompileMode, context: CompileContext): EditPlan {
  const placed = placeMovie(revision);
  if (!placed.ok) {
    // D5: the movie cannot be placed; the plan is empty.
    return {
      mode,
      duration: 0,
      canvas: revision.canvas,
      visual: [],
      audio: [],
      diagnostics: placed.diagnostics,
    };
  }

  // D1: the notices of E4, then the visual clips, the captions, and the audio, in that order.
  const state = createCompileState(mode, context, placed.notices);
  const clips = buildClips(state, placed);
  const captions = buildCaptions(state, placed);
  const visual = visualSegments(placed, clips, captions);
  const audio = audioSegments(state, placed, clips);
  return {
    mode,
    duration: placed.movieDuration,
    canvas: revision.canvas,
    visual,
    audio,
    diagnostics: state.diagnostics,
  };
}

/**
 * E1 to E3: a pure compiler for one state of the media and the preset catalog. A revision is immutable, so its
 * identity is the cache key (E2): the same revision in the same mode gives the same plan from the same compiler.
 */
export function createCompiler(context: CompileContext): Compile {
  const plans = new WeakMap<Project, Partial<Record<CompileMode, EditPlan>>>();
  return (revision, mode) => {
    const known = plans.get(revision) ?? {};
    const cached = known[mode];
    if (cached !== undefined) return cached;
    const plan = compilePlan(revision, mode, context);
    plans.set(revision, { ...known, [mode]: plan });
    return plan;
  };
}
