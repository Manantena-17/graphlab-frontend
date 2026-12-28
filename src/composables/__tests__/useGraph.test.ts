import { describe, expect, it } from 'vitest'
import type { GraphDto } from '../../types/graph'
import { useGraph } from '../useGraph'

/** Crée un graphe avec les sommets A, B, C placés sur une ligne. */
function graphWithABC() {
  const graph = useGraph()
  const a = graph.addNode(100, 100)
  const b = graph.addNode(200, 100)
  const c = graph.addNode(300, 100)
  return { graph, a: a.id, b: b.id, c: c.id }
}

describe('useGraph : sommets', () => {
  it('donne les libellés A, B, C dans l’ordre', () => {
    const { graph } = graphWithABC()
    expect(graph.state.nodes.map((n) => n.label)).toEqual(['A', 'B', 'C'])
  })

  it('réutilise le premier libellé libre après une suppression', () => {
    const { graph, b } = graphWithABC()
    graph.removeNode(b)
    expect(graph.addNode(0, 0).label).toBe('B')
  })

  it('continue après Z avec A1, B1…', () => {
    const graph = useGraph()
    for (let i = 0; i < 27; i++) graph.addNode(0, 0)
    expect(graph.state.nodes[25]?.label).toBe('Z')
    expect(graph.state.nodes[26]?.label).toBe('A1')
  })

  it('choisit le premier sommet ajouté comme départ', () => {
    const { graph, a } = graphWithABC()
    expect(graph.state.startId).toBe(a)
  })

  it('déplace un sommet', () => {
    const { graph, a } = graphWithABC()
    graph.moveNode(a, 42, 24)
    expect(graph.state.nodes[0]).toMatchObject({ x: 42, y: 24 })
  })

  it('supprime un sommet avec ses arêtes et reporte le départ', () => {
    const { graph, a, b, c } = graphWithABC()
    graph.addEdge(a, b)
    graph.addEdge(b, c)

    graph.removeNode(a)

    expect(graph.state.nodes.map((n) => n.label)).toEqual(['B', 'C'])
    expect(graph.state.edges).toHaveLength(1) // seule B–C survit
    expect(graph.state.startId).toBe(b)
  })
})

describe('useGraph : arêtes', () => {
  it('ajoute une arête valide', () => {
    const { graph, a, b } = graphWithABC()

    expect(graph.addEdge(a, b)).toEqual({ ok: true })
    expect(graph.state.edges).toHaveLength(1)
  })

  it('refuse une boucle avec la raison du validateur', () => {
    const { graph, a } = graphWithABC()
    const result = graph.addEdge(a, a)

    expect(result.ok).toBe(false)
    if (!result.ok) expect(result.reason).toContain('boucles')
    expect(graph.state.edges).toHaveLength(0)
  })

  it('refuse le doublon inverse en non orienté', () => {
    const { graph, a, b } = graphWithABC()
    graph.addEdge(a, b)

    expect(graph.addEdge(b, a).ok).toBe(false)
    expect(graph.state.edges).toHaveLength(1)
  })

  it('accepte l’aller-retour en orienté', () => {
    const { graph, a, b } = graphWithABC()
    graph.setDirected(true)
    graph.addEdge(a, b)

    expect(graph.addEdge(b, a).ok).toBe(true)
    expect(graph.state.edges).toHaveLength(2)
  })

  it('supprime les doublons en repassant en non orienté', () => {
    const { graph, a, b } = graphWithABC()
    graph.setDirected(true)
    graph.addEdge(a, b)
    graph.addEdge(b, a)

    graph.setDirected(false)

    expect(graph.state.edges).toHaveLength(1)
  })

  it('supprime une arête', () => {
    const { graph, a, b } = graphWithABC()
    graph.addEdge(a, b)
    const edgeId = graph.state.edges[0]?.id

    graph.removeEdge(edgeId as number)

    expect(graph.state.edges).toHaveLength(0)
  })

  it('ne consomme pas d’identifiant pour une arête refusée', () => {
    const { graph, a, b } = graphWithABC()
    graph.addEdge(a, a) // refusée
    graph.addEdge(a, b)

    expect(graph.state.edges[0]?.id).toBe(1)
  })
})

describe('useGraph : graphe d’exemple, sauvegarde et chargement', () => {
  it('charge l’exemple : 8 sommets, 10 arêtes, départ A', () => {
    const graph = useGraph()
    graph.loadSample()

    expect(graph.state.nodes).toHaveLength(8)
    expect(graph.state.edges).toHaveLength(10)
    expect(graph.state.nodes.find((n) => n.id === graph.state.startId)?.label).toBe('A')
  })

  it('vide le graphe', () => {
    const graph = useGraph()
    graph.loadSample()
    graph.clear()

    expect(graph.state.nodes).toEqual([])
    expect(graph.state.edges).toEqual([])
    expect(graph.state.startId).toBeNull()
  })

  it('produit un GraphDto au format du backend', () => {
    const { graph, a, b } = graphWithABC()
    graph.addEdge(a, b)
    const dto = graph.toDto()

    expect(dto.name).toBe('Mon graphe')
    expect(dto.directed).toBe(false)
    expect(dto.nodes).toHaveLength(3)
    expect(dto.edges[0]).toMatchObject({ source: a, target: b, weight: 1 })
  })

  it('recharge un graphe reçu du backend et continue la numérotation', () => {
    const dto: GraphDto = {
      id: 7,
      name: 'Reçu',
      directed: true,
      nodes: [
        { id: 40, label: 'X', x: 10, y: 20 },
        { id: 41, label: 'Y', x: 30, y: 40 },
      ],
      edges: [{ id: 90, source: 40, target: 41, weight: 2 }],
    }
    const graph = useGraph()
    graph.load(dto)

    expect(graph.state.id).toBe(7)
    expect(graph.state.directed).toBe(true)
    expect(graph.state.startId).toBe(40)
    expect(graph.addNode(0, 0).id).toBe(42) // la numérotation reprend après 41
  })

  it('place sur un cercle les sommets sans coordonnées', () => {
    const graph = useGraph()
    graph.load({
      name: 'Sans coordonnées',
      directed: false,
      nodes: [
        { id: 1, label: 'A' },
        { id: 2, label: 'B' },
      ],
      edges: [],
    })

    const [first, second] = graph.state.nodes
    expect(first && second && (first.x !== second.x || first.y !== second.y)).toBe(true)
  })

  it('un graphe reçu puis renvoyé reste valide', () => {
    const graph = useGraph()
    graph.loadSample()
    const again = useGraph()
    again.load(graph.toDto())

    expect(again.state.nodes).toHaveLength(8)
    expect(again.state.edges).toHaveLength(10)
  })
})