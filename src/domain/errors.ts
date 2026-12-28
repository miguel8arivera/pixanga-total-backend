export type ErrorCode = 'INVALID_DATA' | 'NOT_FOUND' | 'INVALID_STATE' | 'SLOT_TAKEN'

export class DomainError extends Error {
  readonly code: ErrorCode
  /** Field name to message, only for INVALID_DATA. */
  readonly issues: Record<string, string>

  constructor(code: ErrorCode, message: string, issues: Record<string, string> = {}) {
    super(message)
    this.name = 'DomainError'
    this.code = code
    this.issues = issues
  }
}

export function assertNoIssues(issues: Record<string, string>): void {
  if (Object.keys(issues).length > 0) {
    throw new DomainError('INVALID_DATA', 'The data is invalid.', issues)
  }
}
