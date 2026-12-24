import type { AssetId, Diagnostic as PlanDiagnostic, Fingerprint } from '@moviemaker/core';

/** What the movie would lack. Codes and values only. */
export type ExportProblem =
  | Extract<PlanDiagnostic, { code: 'missing-asset' | 'unknown-preset' | 'beyond-source' }>
  | {
      readonly code: 'unreadable-asset';
      readonly severity: 'warning';
      readonly assetId: AssetId;
      readonly fingerprint: Fingerprint;
      /** `failed`: the probe failed, as for a deleted file; `changed`: another file is there now. */
      readonly reason: 'failed' | 'changed';
      readonly message: string;
    };
