import { describe, expect, it } from 'vitest'
import type { EdgeDto, GraphDto, NodeDto } from '../../../types/graph'
import { InvalidGraphError } from '../../../errors/graphErrors'
import { MAX_NODES, validateGraph } from '../graphValidator'

const node = (id: number, label: string): NodeDto => ({ id, label, x: 0, y: 0 })
const edge = (source: number, target: number): EdgeDto => ({ source, target, weight: 1 })
const graph = (directed: boolean, nodes: NodeDto[], edges: EdgeDto[]): GraphDto => ({
  name: 'test',
  directed,
  nodes,
  edges,
})

const ABC = [node(1, 'A'), node(2, 'B'), node(3, 'C')]

describe('validateGraph', () => {
  it('accepte un graphe valide', () => {
    expect(() => validateGraph(graph(false, ABC, [edge(1, 2), edge(2, 3)]))).not.toThrow()
  })

  it('accepte un graphe vide', () => {
    expect(() => validateGraph(graph(false, [], []))).not.toThrow()
  })

  it('refuse une boucle', () => {
    expect(() => validateGraph(graph(false, ABC, [edge(1, 1)]))).toThrow(/boucles/)
  })

  it('refuse une arête vers un sommet inconnu', () => {
    expect(() => validateGraph(graph(false, ABC, [edge(1, 99)]))).toThrow(/sommet inconnu/)
  })

  it('refuse le doublon inverse en non orienté', () => {
    expect(() => validateGraph(graph(false, ABC, [edge(1, 2), edge(2, 1)]))).toThrow(/double/)
  })

  it("accepte l'aller-retour en orienté", () => {
    expect(() => validateGraph(graph(true, ABC, [edge(1, 2), edge(2, 1)]))).not.toThrow()
  })

  it('refuse le même sens deux fois en orienté', () => {
    expect(() => validateGraph(graph(true, ABC, [edge(1, 2), edge(1, 2)]))).toThrow(InvalidGraphError)
  })

  it('refuse un libellé en double (espaces ignorés)', () => {
    expect(() => validateGraph(graph(false, [node(1, 'A'), node(2, ' A ')], []))).toThrow(/Libellé/)
  })

  it('refuse un identifiant en double', () => {
    expect(() => validateGraph(graph(false, [node(1, 'A'), node(1, 'B')], []))).toThrow(/Identifiant/)
  })

  it('refuse un poids négatif', () => {
    const negative: EdgeDto = { source: 1, target: 2, weight: -3 }
    expect(() => validateGraph(graph(false, ABC, [negative]))).toThrow(InvalidGraphError)
  })

  it('refuse un graphe trop grand', () => {
    const nodes = Array.from({ length: MAX_NODES + 1 }, (_, i) => node(i + 1, `N${i + 1}`))
    expect(() => validateGraph(graph(false, nodes, []))).toThrow(/sommets/)
  })

  it('lève une InvalidGraphError identifiable', () => {
    try {
      validateGraph(graph(false, ABC, [edge(1, 1)]))
      expect.unreachable()
    } catch (e) {
      expect(e).toBeInstanceOf(InvalidGraphError)
      expect((e as Error).name).toBe('InvalidGraphError')
    }
  })
})