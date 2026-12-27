import { describe, expect, it } from 'vitest'
import { analyzeGraph } from '../../algorithms/analysis/graphAnalyzer'
import { runTraversal } from '../../algorithms/traversal/graphTraversal'
import { TraversalAlgorithm } from '../../algorithms/traversal/traversalAlgorithm'
import { ApiError } from '../../errors/apiErrors'
import { NodeNotFoundError } from '../../errors/graphErrors'
import type { EdgeDto, GraphDto, Id, NodeDto } from '../../types/graph'
import { createGraphApi } from '../graphApi'

/**
 * Tests du CLIENT `graphApi` contre le VRAI backend Java.
 *
 *   BACKEND_URL=http://localhost:8080 npm run test                    # lecture seule
 *   BACKEND_URL=http://localhost:8080 BACKEND_WRITE=1 npm run test    # avec sauvegarde (nettoyée à la fin)
 *
 * Sans BACKEND_URL, ce fichier est ignoré.
 */
const env = (name: string): string | undefined =>
  (globalThis as { process?: { env?: Record<string, string | undefined> } }).process?.env?.[name]

const BACKEND_URL = env('BACKEND_URL')
const BACKEND_WRITE = env('BACKEND_WRITE')

// Ici l'adresse complète : en test, il n'y a pas de proxy Vite.
const api = createGraphApi(`${BACKEND_URL}/api`)

const nodesOf = (...labels: string[]): NodeDto[] =>
  labels.map((label, i) => ({ id: i + 1, label, x: 0, y: 0 }))
const edge = (source: number, target: number): EdgeDto => ({ source, target, weight: 1 })
const graph = (directed: boolean, nodes: NodeDto[], edges: EdgeDto[]): GraphDto => ({
  name: 'test-integration',
  directed,
  nodes,
  edges,
})

const DIAMOND_PLUS_E = graph(false, nodesOf('A', 'B', 'C', 'D', 'E'), [
  edge(1, 2), edge(1, 3), edge(2, 4), edge(3, 4),
])

/** Attrape l'erreur d'une promesse et vérifie que c'est bien une ApiError. */
const apiErrorOf = async (promise: Promise<unknown>): Promise<ApiError> => {
  const error = await promise.then(
    () => null,
    (e: unknown) => e,
  )
  expect(error).toBeInstanceOf(ApiError)
  return error as ApiError
}

describe.skipIf(!BACKEND_URL)('graphApi + backend Java (lecture seule)', () => {
  it('listGraphs renvoie un tableau', async () => {
    expect(Array.isArray(await api.listGraphs())).toBe(true)
  })

  it('analyzeDraft : même résultat que analyzeGraph du front', async () => {
    expect(await api.analyzeDraft(DIAMOND_PLUS_E)).toEqual(analyzeGraph(DIAMOND_PLUS_E))
  })

  for (const algorithm of [TraversalAlgorithm.BFS, TraversalAlgorithm.DFS]) {
    it(`runDraftTraversal ${algorithm} : même résultat que runTraversal du front`, async () => {
      const result = await api.runDraftTraversal({ graph: DIAMOND_PLUS_E, algorithm, startNodeId: 1 })

      expect(result).toEqual(runTraversal(DIAMOND_PLUS_E, algorithm, 1))
    })
  }

  it('sommet de départ inconnu : ApiError 404 avec le même message que le front', async () => {
    const error = await apiErrorOf(
      api.runDraftTraversal({ graph: DIAMOND_PLUS_E, algorithm: TraversalAlgorithm.BFS, startNodeId: 99 }),
    )

    expect(error.status).toBe(404)
    expect(error.message).toBe(new NodeNotFoundError(99).message)
  })

  it('graphe incohérent : ApiError 400', async () => {
    const withLoop = graph(false, nodesOf('A', 'B'), [edge(1, 1)])
    const error = await apiErrorOf(api.analyzeDraft(withLoop))

    expect(error.status).toBe(400)
    expect(error.message).toContain('boucles')
  })

  it('graphe sauvegardé inexistant : ApiError 404', async () => {
    const error = await apiErrorOf(api.getGraph(999999999))

    expect(error.status).toBe(404)
    expect(error.message).toBe('Graphe introuvable.')
  })
})

describe.skipIf(!BACKEND_URL || !BACKEND_WRITE)('graphApi + backend Java (cycle complet en base)', () => {
  it('crée, modifie, relit, analyse, parcourt puis supprime un graphe', async () => {
    let id: Id | null = null
    try {
      // 1. Création
      const created = await api.createGraph(DIAMOND_PLUS_E)
      id = created.id ?? null
      expect(id).not.toBeNull()

      // 2. Modification : on renomme, on ajoute un sommet F relié à E
      const eId = created.nodes.find((n) => n.label === 'E')?.id
      if (eId === undefined) throw new Error('Sommet E introuvable')
      const fId = Math.max(...created.nodes.map((n) => n.id)) + 1

      const updated = await api.updateGraph(id as Id, {
        ...created,
        name: 'test-integration-modifie',
        nodes: [...created.nodes, { id: fId, label: 'F', x: 0, y: 0 }],
        edges: [...created.edges, { source: eId, target: fId, weight: 1 }],
      })
      expect(updated.name).toBe('test-integration-modifie')
      expect(updated.nodes).toHaveLength(6)
      expect(updated.edges).toHaveLength(5)

      // 3. Relecture, puis calculs du backend comparés à ceux du front
      const reread = await api.getGraph(id as Id)
      expect(await api.analyzeSaved(id as Id)).toEqual(analyzeGraph(reread))

      const aId = reread.nodes.find((n) => n.label === 'A')?.id
      if (aId === undefined) throw new Error('Sommet A introuvable')
      const traversal = await api.runSavedTraversal(id as Id, {
        algorithm: TraversalAlgorithm.DFS,
        startNodeId: aId,
      })
      expect(traversal).toEqual(runTraversal(reread, TraversalAlgorithm.DFS, aId))

      // 4. Suppression
      await api.deleteGraph(id as Id)
      const error = await apiErrorOf(api.getGraph(id as Id))
      expect(error.status).toBe(404)
      id = null
        } finally {
      if (id !== null) await api.deleteGraph(id).catch(() => undefined) // nettoyage en cas d'échec
    }
  }, 20_000)
})
