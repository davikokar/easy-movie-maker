import { runContractSuite } from '@moviemaker/platform/testing';
import type { ContractSuite } from '@moviemaker/platform/testing';

import type { CheckResult } from './types';

export function prefixed(where: string, results: readonly CheckResult[]): CheckResult[] {
  return results.map((result) => ({ ...result, name: `[${where}] ${result.name}` }));
}

/** The cases of one suite run, each on a subject of its own. */
export async function runSuite<Subject>(
  suite: ContractSuite<Subject>,
  createSubject: () => Subject | Promise<Subject>,
): Promise<readonly CheckResult[]> {
  return (await runContractSuite(suite, createSubject)).cases;
}
