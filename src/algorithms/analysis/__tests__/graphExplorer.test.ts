import { describe, expect, it } from 'vitest'
import { NodeNotFoundError } from '../../../errors/graphErrors'
import type { EdgeDto, GraphDto, NodeDto, NodeRefDto } from '../../../types/graph'
import { components, hasCycle, neighbours, shortestPath } from '../graphExplorer'

const edge = (source: number, target: number): EdgeDto => ({ source, target, weight: 1 })

/** nodes('A', 'B') crée A (id 1) et B (id 2). */
const nodes = (...labels: string[]): NodeDto[] =>
  labels.map((label, i) => ({ id: i + 1, label, x: 0, y: 0 }))

const graph = (directed: boolean, nodeList: NodeDto[], edges: EdgeDto[]): GraphDto => ({
  name: 'test',
  directed,
  nodes: nodeList,
  edges,
})

const labels = (refs: NodeRefDto[]): string[] => refs.map((r) => r.label)

describe('neighbours', () => {
  it('donne les voisins en non orienté', () => {
    const g = graph(false, nodes('A', 'B', 'C'), [edge(1, 2), edge(2, 3)])
    expect(labels(neighbours(g, 2))).toEqual(['A', 'C'])
  })

  it('donne les successeurs en orienté', () => {
    const g = graph(true, nodes('A', 'B', 'C'), [edge(1, 2), edge(3, 2)])
    expect(labels(neighbours(g, 1))).toEqual(['B'])
    expect(neighbours(g, 2)).toEqual([])
  })

  it('refuse un sommet inconnu', () => {
    const g = graph(false, nodes('A'), [])
    expect(() => neighbours(g, 99)).toThrow(NodeNotFoundError)
  })
})

describe('shortestPath', () => {
  it('prend le raccourci', () => {
    // A-B, B-C, C-D et le raccourci A-D
    const g = graph(false, nodes('A', 'B', 'C', 'D'), [edge(1, 2), edge(2, 3), edge(3, 4), edge(1, 4)])
    const p = shortestPath(g, 1, 4)

    expect(p.found).toBe(true)
    expect(p.length).toBe(1)
    expect(labels(p.nodes)).toEqual(['A', 'D'])
  })

  it('suit une chaîne', () => {
    const g = graph(false, nodes('A', 'B', 'C'), [edge(1, 2), edge(2, 3)])
    const p = shortestPath(g, 1, 3)

    expect(p.length).toBe(2)
    expect(labels(p.nodes)).toEqual(['A', 'B', 'C'])
  })

  it('ne trouve rien entre deux composantes', () => {
    const g = graph(false, nodes('A', 'B', 'C'), [edge(1, 2)])
    const p = shortestPath(g, 1, 3)

    expect(p.found).toBe(false)
    expect(p.nodes).toEqual([])
  })

  it("relie un sommet à lui-même par un chemin de longueur 0", () => {
    const g = graph(false, nodes('A'), [])
    const p = shortestPath(g, 1, 1)

    expect(p.found).toBe(true)
    expect(p.length).toBe(0)
    expect(labels(p.nodes)).toEqual(['A'])
  })

  it('respecte le sens en orienté', () => {
    const g = graph(true, nodes('A', 'B'), [edge(1, 2)])
    expect(shortestPath(g, 1, 2).found).toBe(true)
    expect(shortestPath(g, 2, 1).found).toBe(false)
  })

  it('refuse un sommet inconnu', () => {
    const g = graph(false, nodes('A'), [])
    expect(() => shortestPath(g, 1, 99)).toThrow(NodeNotFoundError)
  })
})

describe('components', () => {
  it('sépare les composantes connexes', () => {
    // {A,B}, {C,D}, {E}
    const g = graph(false, nodes('A', 'B', 'C', 'D', 'E'), [edge(1, 2), edge(3, 4)])
    const c = components(g)

    expect(c.count).toBe(3)
    expect(c.components.map(labels)).toEqual([['A', 'B'], ['C', 'D'], ['E']])
  })

  it("n'a aucune composante pour un graphe vide", () => {
    expect(components(graph(false, [], [])).count).toBe(0)
  })
})

describe('hasCycle', () => {
  it('détecte un triangle non orienté', () => {
    const g = graph(false, nodes('A', 'B', 'C'), [edge(1, 2), edge(2, 3), edge(1, 3)])
    expect(hasCycle(g)).toBe(true)
  })

  it('ne détecte rien dans une chaîne non orientée', () => {
    const g = graph(false, nodes('A', 'B', 'C'), [edge(1, 2), edge(2, 3)])
    expect(hasCycle(g)).toBe(false)
  })

  it('ne détecte rien dans un chemin orienté', () => {
    const g = graph(true, nodes('A', 'B', 'C'), [edge(1, 2), edge(2, 3)])
    expect(hasCycle(g)).toBe(false)
  })

  it('détecte un cycle orienté', () => {
    const g = graph(true, nodes('A', 'B', 'C'), [edge(1, 2), edge(2, 3), edge(3, 1)])
    expect(hasCycle(g)).toBe(true)
  })

  it("considère l'aller-retour orienté comme un cycle", () => {
    const g = graph(true, nodes('A', 'B'), [edge(1, 2), edge(2, 1)])
    expect(hasCycle(g)).toBe(true)
  })

  it('ne confond pas deux chemins vers D avec un cycle', () => {
    // A->B, A->C, B->D, C->D
    const g = graph(true, nodes('A', 'B', 'C', 'D'), [edge(1, 2), edge(1, 3), edge(2, 4), edge(3, 4)])
    expect(hasCycle(g)).toBe(false)
  })
})