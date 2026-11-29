import type {
  AssetId,
  AudioAsset,
  ClipId,
  PhotoAsset,
  PhotoClip,
  PresetRef,
  Project,
  VideoAsset,
} from '../model/index';
import type { Micros } from '../timing/index';

/** Apps pass `crypto.randomUUID`, tests a deterministic one (Q1.5). */
export type IdGenerator = () => string;

export interface CommandContext {
  readonly newId: IdGenerator;
}

export type NoticeSeverity = 'info' | 'warning';

/** An automatic adjustment, as data: `core` formats no UI text. A transition notice names the clip that owns the transition. */
export type Notice =
  | {
      readonly code: 'transition-shortened';
      readonly severity: 'info';
      readonly clipId: ClipId;
      readonly from: Micros;
      readonly to: Micros;
    }
  | {
      readonly code: 'transition-removed';
      readonly severity: 'warning';
      readonly clipId: ClipId;
      readonly from: Micros;
    }
  | {
      readonly code: 'caption-reanchored';
      readonly severity: 'info';
      readonly captionId: string;
      readonly anchorClipId: ClipId;
      readonly moved: boolean;
    }
  | {
      readonly code: 'caption-shortened';
      readonly severity: 'info';
      readonly captionId: string;
      readonly from: Micros;
      readonly to: Micros;
    }
  | {
      readonly code: 'caption-removed';
      readonly severity: 'warning';
      readonly captionId: string;
      readonly reason: 'anchor-removed' | 'same-start';
    }
  | {
      readonly code: 'narration-reanchored';
      readonly severity: 'info';
      readonly clipId: ClipId;
      readonly anchorClipId: ClipId;
      readonly moved: boolean;
    }
  | {
      readonly code: 'narration-shortened';
      readonly severity: 'info';
      readonly clipId: ClipId;
      readonly from: Micros;
      readonly to: Micros;
    }
  | {
      readonly code: 'narration-removed';
      readonly severity: 'warning';
      readonly clipId: ClipId;
      readonly reason: 'same-start' | 'no-visual-clips';
    }
  | {
      readonly code: 'fades-shortened';
      readonly severity: 'info';
      readonly clipId: ClipId;
      readonly fadeIn: Micros;
      readonly fadeOut: Micros;
    };

export type NoticeCode = Notice['code'];

/** A rule that depends on the rest of the project; nothing changed (C5). */
export type Rejection =
  | { readonly code: 'clip-too-short'; readonly minimum: Micros }
  | { readonly code: 'transition-too-long'; readonly maximum: Micros }
  | { readonly code: 'beyond-source'; readonly sourceDuration: Micros }
  | { readonly code: 'before-timeline-start'; readonly minimumIn: Micros }
  | { readonly code: 'after-timeline-limit'; readonly maximum: Micros }
  | { readonly code: 'music-overlap'; readonly otherClipId: ClipId }
  | { readonly code: 'sequence-too-long'; readonly maximum: Micros };

export type RejectionCode = Rejection['code'];

export interface CommandApplied {
  readonly ok: true;
  /** The input itself when nothing changed (C3). */
  readonly project: Project;
  /** Every automatic adjustment, in the order of C7. */
  readonly notices: readonly Notice[];
  /** IDs of what the command added, in order. */
  readonly created: readonly string[];
}

export interface CommandRejected {
  readonly ok: false;
  readonly rejection: Rejection;
}

export type CommandResult = CommandApplied | CommandRejected;

export type CommandName =
  | 'add-assets'
  | 'add-clips'
  | 'remove-clips'
  | 'reorder-clips'
  | 'trim-clip'
  | 'set-clip-duration'
  | 'set-transition'
  | 'set-pan-zoom'
  | 'add-music-clip'
  | 'move-music-clip'
  | 'trim-music-clip';

export type NewAsset = Omit<PhotoAsset, 'id'> | Omit<VideoAsset, 'id'> | Omit<AudioAsset, 'id'>;

export type NewVisualClip =
  | { readonly kind: 'photo'; readonly assetId: AssetId; readonly duration?: Micros }
  | { readonly kind: 'video'; readonly assetId: AssetId };

export type PanZoom = NonNullable<PhotoClip['panZoom']>;

export type TransitionArgument = PresetRef & { readonly duration?: Micros };
