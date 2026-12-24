import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { analyzeGraph } from '../algorithms/analysis/graphAnalyzer'
import { components, neighbours, shortestPath } from '../algorithms/analysis/graphExplorer'
import { runTraversal } from '../algorithms/traversal/graphTraversal'
import { TraversalAlgorithm } from '../algorithms/traversal/traversalAlgorithm'
import { validateGraph } from '../algorithms/validation/graphValidator'
import { NodeNotFoundError } from '../errors/graphErrors'
import type { EdgeDto, GraphDto, Id, NodeDto } from '../types/graph'

/**
 * Tests d'INTÉGRATION avec le VRAI backend Java : le front et le back doivent donner
 * exactement les mêmes réponses pour le même graphe.
 *
 * Lancement (backend démarré, MySQL allumé) :
 *
 *   BACKEND_URL=http://localhost:8080 npm run test                      # sans écriture en base
 *   BACKEND_URL=http://localhost:8080 BACKEND_WRITE=1 npm run test      # avec sauvegarde (graphe de test supprimé à la fin)
 *
 * Sans BACKEND_URL, tout ce fichier est ignoré : les autres tests n'ont pas besoin du backend.
 */

/** Lit une variable d'environnement sans dépendre des types Node. */
const env = (name: string): string | undefined =>
  (globalThis as { process?: { env?: Record<string, string | undefined> } }).process?.env?.[name]

const BACKEND_URL = env('BACKEND_URL')
const BACKEND_WRITE = env('BACKEND_WRITE')

/* ------------------------------ Outils ------------------------------ */

interface Reply {
  status: number
  body: unknown
}

async function call(method: string, path: string, body?: unknown): Promise<Reply> {
  const response = await fetch(`${BACKEND_URL}${path}`, {
    method,
    headers: { 'Content-Type': 'application/json' },
    body: body === undefined ? undefined : JSON.stringify(body),
  })
  const text = await response.text()
  return { status: response.status, body: text === '' ? null : JSON.parse(text) }
}

const nodesOf = (...labels: string[]): NodeDto[] =>
  labels.map((label, i) => ({ id: i + 1, label, x: 0, y: 0 }))
const edge = (source: number, target: number): EdgeDto => ({ source, target, weight: 1 })
const graph = (directed: boolean, nodes: NodeDto[], edges: EdgeDto[]): GraphDto => ({
  name: 'test-integration',
  directed,
  nodes,
  edges,
})

/** Losange A-B, A-C, B-D, C-D, plus E isolé : non connexe, cycle, un sommet inaccessible. */
const DIAMOND_PLUS_E = graph(false, nodesOf('A', 'B', 'C', 'D', 'E'), [
  edge(1, 2), edge(1, 3), edge(2, 4), edge(3, 4),
])
/** A -> B -> C -> A : cycle orienté. */
const DIRECTED_CYCLE = graph(true, nodesOf('A', 'B', 'C'), [edge(1, 2), edge(2, 3), edge(3, 1)])

const ALGORITHMS = [TraversalAlgorithm.BFS, TraversalAlgorithm.DFS]

const errorMessage = (fn: () => void): string => {
  try {
    fn()
  } catch (e) {
    return (e as Error).message
  }
  throw new Error("La fonction n'a pas levé d'erreur")
}

/* --------------------- Sans écriture en base de données --------------------- */

describe.skipIf(!BACKEND_URL)('backend Java : calculs sur un graphe envoyé (sans écriture)', () => {
  for (const algorithm of ALGORITHMS) {
    it(`${algorithm} : mêmes étapes, mêmes messages, mêmes compteurs`, async () => {
      const reply = await call('POST', '/api/traversals', {
        graph: DIAMOND_PLUS_E,
        algorithm,
        startNodeId: 1,
      })

      expect(reply.status).toBe(200)
      expect(reply.body).toEqual(runTraversal(DIAMOND_PLUS_E, algorithm, 1))
    })
  }

  for (const g of [DIAMOND_PLUS_E, DIRECTED_CYCLE]) {
    it(`analyse (${g.directed ? 'orienté' : 'non orienté'}) : mêmes ordre, taille, degrés, connexité, cycle`, async () => {
      const reply = await call('POST', '/api/analysis', g)

      expect(reply.status).toBe(200)
      expect(reply.body).toEqual(analyzeGraph(g))
    })
  }

  it("boucle : même message d'erreur que la validation du front", async () => {
    const withLoop = graph(false, nodesOf('A', 'B'), [edge(1, 1)])
    const reply = await call('POST', '/api/analysis', withLoop)

    expect(reply.status).toBe(400)
    expect((reply.body as { message: string }).message).toBe(errorMessage(() => validateGraph(withLoop)))
  })

  it('sommet de départ inconnu : 404 et même message que le front', async () => {
    const reply = await call('POST', '/api/traversals', {
      graph: DIAMOND_PLUS_E,
      algorithm: TraversalAlgorithm.BFS,
      startNodeId: 99,
    })

    expect(reply.status).toBe(404)
    expect((reply.body as { message: string }).message).toBe(new NodeNotFoundError(99).message)
  })

  it('algorithme mal écrit : 400', async () => {
    const reply = await call('POST', '/api/traversals', {
      graph: DIAMOND_PLUS_E,
      algorithm: 'bfs',
      startNodeId: 1,
    })

    expect(reply.status).toBe(400)
  })

  it('algorithme absent : 400 avec le détail du champ', async () => {
    const reply = await call('POST', '/api/traversals', { graph: DIAMOND_PLUS_E, startNodeId: 1 })

    expect(reply.status).toBe(400)
    const details = (reply.body as { details: string[] }).details
    expect(details.some((d) => d.includes('algorithm'))).toBe(true)
  })

  it('graphe sauvegardé inexistant : 404', async () => {
    const reply = await call('GET', '/api/graphs/999999999')

    expect(reply.status).toBe(404)
    expect((reply.body as { message: string }).message).toBe('Graphe introuvable.')
  })
})

/* ---------------- Avec écriture en base (BACKEND_WRITE=1) ---------------- */

describe.skipIf(!BACKEND_URL || !BACKEND_WRITE)('backend Java : graphe sauvegardé en base MySQL', () => {
  let savedId: Id | null = null
  let saved: GraphDto

  const idOf = (label: string): Id => {
    const found = saved.nodes.find((n) => n.label === label)
    if (!found) throw new Error(`Sommet ${label} introuvable dans le graphe sauvegardé`)
    return found.id
  }

  beforeAll(async () => {
    const created = await call('POST', '/api/graphs', DIAMOND_PLUS_E)
    expect(created.status).toBe(201)
    savedId = (created.body as GraphDto).id ?? null

    // On relit le graphe : c'est exactement ce que le backend utilise pour ses calculs.
    const reread = await call('GET', `/api/graphs/${savedId}`)
    saved = reread.body as GraphDto
  })

  afterAll(async () => {
    if (savedId !== null) await call('DELETE', `/api/graphs/${savedId}`)
  })

  it('conserve le nom, le sens, les sommets et les arêtes', () => {
    expect(saved.name).toBe('test-integration')
    expect(saved.directed).toBe(false)
    expect(saved.nodes.map((n) => n.label).sort()).toEqual(['A', 'B', 'C', 'D', 'E'])
    expect(saved.edges).toHaveLength(4)
  })

  it('apparaît dans la liste des graphes', async () => {
    const reply = await call('GET', '/api/graphs')
    const list = reply.body as { id: Id; nodeCount: number; edgeCount: number }[]
    const mine = list.find((g) => g.id === savedId)

    expect(mine?.nodeCount).toBe(5)
    expect(mine?.edgeCount).toBe(4)
  })

  it('analyse : mêmes résultats que le front', async () => {
    const reply = await call('GET', `/api/graphs/${savedId}/analysis`)
    expect(reply.body).toEqual(analyzeGraph(saved))
  })

  it('voisins : mêmes résultats que le front', async () => {
    const a = idOf('A')
    const reply = await call('GET', `/api/graphs/${savedId}/nodes/${a}/neighbours`)
    expect(reply.body).toEqual(neighbours(saved, a))
  })

  it('plus court chemin : mêmes résultats que le front', async () => {
    const [a, d, e] = [idOf('A'), idOf('D'), idOf('E')]

    expect((await call('GET', `/api/graphs/${savedId}/path?from=${a}&to=${d}`)).body).toEqual(
      shortestPath(saved, a, d),
    )
    // E est isolé : aucun chemin
    expect((await call('GET', `/api/graphs/${savedId}/path?from=${a}&to=${e}`)).body).toEqual(
      shortestPath(saved, a, e),
    )
  })

  it('composantes connexes : mêmes résultats que le front', async () => {
    const reply = await call('GET', `/api/graphs/${savedId}/components`)
    expect(reply.body).toEqual(components(saved))
  })

  for (const algorithm of ALGORITHMS) {
    it(`parcours ${algorithm} du graphe sauvegardé : mêmes étapes que le front`, async () => {
      const start = idOf('A')
      const reply = await call('POST', `/api/graphs/${savedId}/traversals`, {
        algorithm,
        startNodeId: start,
      })

      expect(reply.status).toBe(200)
      expect(reply.body).toEqual(runTraversal(saved, algorithm, start))
    })
  }

  it('suppression : le graphe disparaît', async () => {
    expect((await call('DELETE', `/api/graphs/${savedId}`)).status).toBe(204)
    expect((await call('GET', `/api/graphs/${savedId}`)).status).toBe(404)
    savedId = null // déjà supprimé : afterAll n'a plus rien à faire
  })
})