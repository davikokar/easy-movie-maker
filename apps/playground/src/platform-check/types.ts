import type { ContractCaseResult } from '@moviemaker/platform/testing';

export type CheckResult = ContractCaseResult;

/** What the page tells the check worker; plain data. */
export interface CheckRequest {
  /** Files `vite preview` serves without compression, read over HTTP range requests. */
  readonly httpPaths: readonly string[];
  /** A file the server may compress, which a byte range cannot address. */
  readonly compressiblePath: string;
}

export type CheckReply = { readonly results: readonly CheckResult[] } | { readonly error: string };

export type WorkerRequest =
  | { readonly kind: 'run-checks'; readonly request: CheckRequest }
  /** Open a writer over `root`, write `size` bytes, and keep it open until the worker ends. */
  | {
      readonly kind: 'hold-writer';
      readonly root: FileSystemDirectoryHandle;
      readonly size: number;
    };

export type HoldReply = { readonly held: true } | { readonly error: string };
