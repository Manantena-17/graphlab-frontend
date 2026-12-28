import { describe, expect, it } from 'vitest'
import { TraversalAlgorithm } from '../../algorithms/traversal/traversalAlgorithm'
import { createGraphApi } from '../../services/graphApi'
import { useGraph } from '../useGraph'
import { useTraversal } from '../useTraversal'

/**
 * Le mode « backend » de useTraversal contre le VRAI backend Java :
 * les étapes reçues doivent être identiques à celles calculées dans le navigateur.
 *
 *   BACKEND_URL=http://localhost:8080 npm run test
 *
 * Sans BACKEND_URL, ce fichier est ignoré.
 */
const BACKEND_URL = (globalThis as { process?: { env?: Record<string, string | undefined> } }).process
  ?.env?.BACKEND_URL

describe.skipIf(!BACKEND_URL)('useTraversal : mode backend et mode local donnent le même parcours', () => {
  for (const algorithm of [TraversalAlgorithm.BFS, TraversalAlgorithm.DFS]) {
    it(`${algorithm} : mêmes étapes en local et par le backend Java`, async () => {
      const graph = useGraph()
      graph.loadSample()
      const traversal = useTraversal(graph, createGraphApi(`${BACKEND_URL}/api`))
      traversal.algorithm.value = algorithm

      traversal.mode.value = 'local'
      await traversal.start()
      const local = traversal.result.value

      traversal.mode.value = 'backend'
      await traversal.start()
      const fromBackend = traversal.result.value

      expect(traversal.error.value).toBeNull()
      expect(local).not.toBeNull()
      expect(fromBackend).toEqual(local)
    })
  }
})