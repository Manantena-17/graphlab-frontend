import { describe, expect, it } from 'vitest'
import { InvalidGraphError } from '../../../errors/graphErrors'
import type { GraphAnalysisDto } from '../../../types/analysis'
import type { EdgeDto, GraphDto, NodeDto } from '../../../types/graph'
import { analyzeGraph } from '../graphAnalyzer'

const edge = (source: number, target: number): EdgeDto => ({ source, target, weight: 1 })
const node = (id: number, label: string): NodeDto => ({ id, label, x: 0, y: 0 })
const graph = (directed: boolean, nodes: NodeDto[], edges: EdgeDto[]): GraphDto => ({
  name: 'test',
  directed,
  nodes,
  edges,
})

const degreeOf = (result: GraphAnalysisDto, label: string) => {
  const found = result.degrees.find((d) => d.label === label)
  if (!found) throw new Error(`Sommet ${label} absent du résultat`)
  return found
}

describe('analyzeGraph', () => {
  it('analyse un triangle : connexe, cycle, degré 2 partout', () => {
    const r = analyzeGraph(
      graph(false, [node(1, 'A'), node(2, 'B'), node(3, 'C')], [edge(1, 2), edge(2, 3), edge(1, 3)]),
    )

    expect(r.order).toBe(3)
    expect(r.size).toBe(3)
    expect(r.connected).toBe(true)
    expect(r.componentCount).toBe(1)
    expect(r.hasCycle).toBe(true)
    expect(r.degrees.every((d) => d.degree === 2)).toBe(true)
  })

  it('analyse un graphe non connexe avec un sommet isolé', () => {
    const r = analyzeGraph(
      graph(
        false,
        [node(1, 'A'), node(2, 'B'), node(3, 'C'), node(4, 'D'), node(5, 'E')],
        [edge(1, 2), edge(3, 4)],
      ),
    )

    expect(r.connected).toBe(false)
    expect(r.componentCount).toBe(3) // {A,B}, {C,D}, {E}
    expect(degreeOf(r, 'E').degree).toBe(0)
  })

  it("ne considère pas un graphe vide comme connexe", () => {
    const r = analyzeGraph(graph(false, [], []))

    expect(r.order).toBe(0)
    expect(r.size).toBe(0)
    expect(r.componentCount).toBe(0)
    expect(r.connected).toBe(false)
  })

  it('considère un seul sommet comme connexe', () => {
    const r = analyzeGraph(graph(false, [node(1, 'A')], []))

    expect(r.connected).toBe(true)
    expect(r.componentCount).toBe(1)
  })

  it('calcule les degrés entrant et sortant en orienté', () => {
    // A -> B, A -> C
    const r = analyzeGraph(
      graph(true, [node(1, 'A'), node(2, 'B'), node(3, 'C')], [edge(1, 2), edge(1, 3)]),
    )

    const a = degreeOf(r, 'A')
    expect(a.outDegree).toBe(2)
    expect(a.inDegree).toBe(0)
    expect(a.degree).toBe(2)
    expect(degreeOf(r, 'B').inDegree).toBe(1)
    expect(r.connected).toBe(true) // connexité faible : le sens est ignoré
  })

  it('met inDegree et outDegree à null en non orienté', () => {
    const r = analyzeGraph(graph(false, [node(1, 'A'), node(2, 'B')], [edge(1, 2)]))

    expect(degreeOf(r, 'A').inDegree).toBeNull()
    expect(degreeOf(r, 'A').outDegree).toBeNull()
  })

  it('refuse un graphe incohérent', () => {
    const invalid = graph(false, [node(1, 'A')], [edge(1, 42)])
    expect(() => analyzeGraph(invalid)).toThrow(InvalidGraphError)
  })

  it('ne trouve pas de cycle dans une chaîne', () => {
    const r = analyzeGraph(
      graph(false, [node(1, 'A'), node(2, 'B'), node(3, 'C')], [edge(1, 2), edge(2, 3)]),
    )

    expect(r.hasCycle).toBe(false)
  })
})