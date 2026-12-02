import type { BackendTarget } from '../backend/index';

// O5: the steps of architecture 8.3 that later stages fill in; each returns its input and calls no backend.
export const stabilize = (input: BackendTarget): BackendTarget => input;
export const visualEffects = (input: BackendTarget): BackendTarget => input;
export const clipFade = (input: BackendTarget): BackendTarget => input;
export const captionOverlay = (input: BackendTarget): BackendTarget => input;

/** Between orientation and fit; Pan & Zoom makes no pass, `panZoomRegion` gives the fit step its region. */
export const beforeFit = (input: BackendTarget): BackendTarget => stabilize(input);

/** After fit, up to the transition: visual effects and the clip fade. */
export const beforeTransition = (input: BackendTarget): BackendTarget =>
  clipFade(visualEffects(input));

/** After the transition: the caption overlay, which transitions do not touch. */
export const afterTransition = (input: BackendTarget): BackendTarget => captionOverlay(input);

export {
  IDENTITY_ORIENTATION,
  composeOrientation,
  exifOrientation,
  orientedSize,
  orientedToSourceMatrix,
  rotationOrientation,
  uploadToTargetMatrix,
} from './orientation';
export type { Orientation } from './orientation';
export { fitDraw, fitPlacement } from './fit';
export type { FitPlacement, TopDownRect } from './fit';
export { progress, runShaderPass } from './shader';
export type { ShaderPass } from './shader';
export { panZoomRegion } from './transform';
export type { PanZoomOutcome } from './transform';
