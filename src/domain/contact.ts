export interface Contact {
  phone: string
  /** Optional: empty when the person did not give one. */
  email: string
}

export function contactIssues({ phone, email }: Contact): Record<string, string> {
  const issues: Record<string, string> = {}
  if (!/^9\d{8}$/.test(phone)) issues.phone = 'Must be 9 digits starting with 9.'
  if (email && (email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email))) {
    issues.email = 'Must be a valid email.'
  }
  return issues
}

export function textIssue(value: string, min: number, max: number): string | undefined {
  const length = value.trim().length
  if (length < min || length > max) return `Must have between ${min} and ${max} characters.`
  return undefined
}
