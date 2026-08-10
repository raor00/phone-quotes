export type E2ERunContext = {
  runId: string
  quoteTag: `[E2E:${string}]`
  expectedStoreId: string
}

export function createRunId(seed = Date.now()): string {
  const suffix = Math.random().toString(36).slice(2, 8)
  return `${seed}-${suffix}`
}

export function createE2ERunContext(runId: string, expectedStoreId: string): E2ERunContext {
  if (!runId.trim()) {
    throw new Error('runId is required to namespace E2E records')
  }

  if (!expectedStoreId.trim()) {
    throw new Error('expectedStoreId is required for scope assertions')
  }

  return {
    runId,
    quoteTag: `[E2E:${runId}]`,
    expectedStoreId,
  }
}
