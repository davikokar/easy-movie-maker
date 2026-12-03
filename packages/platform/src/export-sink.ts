import type { PlatformResult } from './result';
import type { ByteWriter } from './writer';

/** The streamed export file. UI thread. */
export interface ExportSink {
  /** Chooses the destination (a dialog, MediaStore, or app storage) and opens it. */
  open(request: ExportRequest): Promise<PlatformResult<ExportWriter>>;
}

export interface ExportRequest {
  /** Untrusted user text, made a valid file name by the implementation. */
  readonly suggestedName: string;
  readonly mimeType: 'video/mp4' | 'video/webm';
}

export interface ExportedFile {
  /** Readable through MediaAccess on the same platform. */
  readonly location: string;
  /** What the UI shows: a path, or a name in Movies/. */
  readonly displayName: string;
}

export type ExportWriter = ByteWriter<ExportedFile>;
