export class ApiError extends Error {
  readonly status: number | null
  readonly details: string[]

  constructor(message: string, status: number | null, details: string[] = []) {
    super(message)
    this.name = 'ApiError'
    this.status = status
    this.details = details
  }
}