import { describe, expect, it } from 'vitest'
import { ApiError } from '../../errors/apiErrors'
import { createGraphApi } from '../graphApi'

describe('graphApi : backend éteint', () => {
  // Le port 1 n'écoute jamais : la connexion est refusée, comme si le serveur Spring Boot était arrêté.
  const api = createGraphApi('http://127.0.0.1:1/api')

  it('signale un backend injoignable par une ApiError sans code HTTP', async () => {
    const error = await api.listGraphs().catch((e: unknown) => e)

    expect(error).toBeInstanceOf(ApiError)
    expect((error as ApiError).status).toBeNull()
    expect((error as ApiError).message).toContain('injoignable')
  })
})