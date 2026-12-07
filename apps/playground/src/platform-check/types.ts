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
