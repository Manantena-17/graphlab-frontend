import { describe, expect, it } from 'vitest'
import { NodeNotFoundError } from '../../../errors/graphErrors'
import type { EdgeDto, GraphDto, Id, NodeDto, NodeRefDto } from '../../../types/graph'
import type { TraversalResultDto, TraversalStepDto } from '../../../types/traversal'
import { runTraversal } from '../graphTraversal'
import { NodeColor } from '../nodeColor'
import { StepType } from '../stepType'
import { TraversalAlgorithm } from '../traversalAlgorithm'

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

/** Losange : A-B, A-C, B-D, C-D. Identifiants : A=1, B=2, C=3, D=4. */
const diamond = (): GraphDto =>
  graph(false, nodes('A', 'B', 'C', 'D'), [edge(1, 2), edge(1, 3), edge(2, 4), edge(3, 4)])

const labels = (refs: NodeRefDto[]): string[] => refs.map((r) => r.label)

/** Étape numéro i (échoue clairement si elle n'existe pas). */
const stepAt = (result: TraversalResultDto, i: number): TraversalStepDto => {
  const step = result.steps[i]
  if (!step) throw new Error(`Étape ${i} absente`)
  return step
}

const lastStep = (result: TraversalResultDto): TraversalStepDto => stepAt(result, result.steps.length - 1)

const colorAt = (step: TraversalStepDto, id: Id): NodeColor => {
  const color = step.colors[id]
  if (!color) throw new Error(`Couleur absente pour le sommet ${id}`)
  return color
}

const BFS = TraversalAlgorithm.BFS
const DFS = TraversalAlgorithm.DFS
const BOTH = [BFS, DFS]

describe('BFS', () => {
  it('visite par niveaux', () => {
    const r = runTraversal(diamond(), BFS, 1)

    expect(labels(r.visitOrder)).toEqual(['A', 'B', 'C', 'D'])
    expect(r.structure).toBe('FILE')
  })

  it("enchaîne les étapes sur une seule arête", () => {
    const g = graph(false, nodes('A', 'B'), [edge(1, 2)])
    const r = runTraversal(g, BFS, 1)

    expect(r.steps.map((s) => s.type)).toEqual([
      StepType.INIT, StepType.START, StepType.EXPLORE, StepType.DISCOVER,
      StepType.FINISH, StepType.EXPLORE, StepType.SKIP, StepType.FINISH, StepType.END,
    ])
  })

  it('fait évoluer la file', () => {
    const r = runTraversal(diamond(), BFS, 1)

    expect(stepAt(r, 0).frontier).toEqual([])      // INIT : file vide
    expect(stepAt(r, 1).frontier).toEqual([1])     // START : [A]
    expect(stepAt(r, 2).frontier).toEqual([])      // EXPLORE A : A défilé
    expect(stepAt(r, 3).frontier).toEqual([2])     // DISCOVER B : [B]
    expect(stepAt(r, 4).frontier).toEqual([2, 3])  // DISCOVER C : [B, C]
    expect(lastStep(r).frontier).toEqual([])       // fin : file vide
  })
})

describe('DFS', () => {
  it('descend avant de revenir en arrière', () => {
    const r = runTraversal(diamond(), DFS, 1)

    // A -> B -> D -> (retour) -> C : différent du BFS (A, B, C, D)
    expect(labels(r.visitOrder)).toEqual(['A', 'B', 'D', 'C'])
    expect(r.structure).toBe('PILE')
  })

  it('fait évoluer la pile', () => {
    const r = runTraversal(diamond(), DFS, 1)

    expect(stepAt(r, 1).frontier).toEqual([1])        // START : [A]
    expect(stepAt(r, 2).frontier).toEqual([1, 2])     // A-B : [A, B]
    expect(stepAt(r, 4).frontier).toEqual([1, 2, 4])  // B-D : [A, B, D]
    expect(lastStep(r).frontier).toEqual([])          // fin : pile vide
  })
})

describe('propriétés communes', () => {
  it('rend tout NOIR à la fin', () => {
    for (const algorithm of BOTH) {
      const end = lastStep(runTraversal(diamond(), algorithm, 1))

      expect(end.type).toBe(StepType.END)
      expect(Object.values(end.colors).every((c) => c === NodeColor.BLACK)).toBe(true)
    }
  })

  it('compte les sommets, arêtes et lectures sur le losange', () => {
    for (const algorithm of BOTH) {
      const r = runTraversal(diamond(), algorithm, 1)

      expect(r.visitedCount).toBe(4)
      expect(r.examinedEdgeCount).toBe(4)       // 4 arêtes distinctes
      expect(r.checkCount).toBe(8)              // chacune lue depuis ses deux extrémités
      expect(lastStep(r).treeEdges).toHaveLength(3) // arbre couvrant : sommets - 1
    }
  })

  it('laisse les sommets inaccessibles BLANCS', () => {
    const g = graph(false, nodes('A', 'B', 'C'), [edge(1, 2)])
    const r = runTraversal(g, BFS, 1)

    expect(labels(r.unreachable)).toEqual(['C'])
    expect(colorAt(lastStep(r), 3)).toBe(NodeColor.WHITE)
  })

  it('respecte le sens en orienté', () => {
    // A -> B et C -> A : depuis A on n'atteint pas C
    const g = graph(true, nodes('A', 'B', 'C'), [edge(1, 2), edge(3, 1)])
    const r = runTraversal(g, DFS, 1)

    expect(labels(r.visitOrder)).toEqual(['A', 'B'])
    expect(labels(r.unreachable)).toEqual(['C'])
  })

  it('gère un graphe à un seul sommet', () => {
    const r = runTraversal(graph(false, nodes('A'), []), BFS, 1)

    expect(r.visitedCount).toBe(1)
    expect(r.examinedEdgeCount).toBe(0)
    expect(r.steps).toHaveLength(5) // INIT, START, EXPLORE, FINISH, END
  })

  it('ne fait jamais reculer une couleur', () => {
    const rank: NodeColor[] = [NodeColor.WHITE, NodeColor.GRAY, NodeColor.BLACK]

    for (const algorithm of BOTH) {
      const r = runTraversal(diamond(), algorithm, 1)
      for (let i = 1; i < r.steps.length; i++) {
        for (const id of [1, 2, 3, 4]) {
          const before = rank.indexOf(colorAt(stepAt(r, i - 1), id))
          const after = rank.indexOf(colorAt(stepAt(r, i), id))
          expect(after).toBeGreaterThanOrEqual(before)
        }
      }
    }
  })

  it('fige chaque étape dans le temps', () => {
    // Si les listes n'étaient pas copiées, toutes les étapes montreraient l'état final.
    const r = runTraversal(diamond(), BFS, 1)

    expect(stepAt(r, 1).frontier).toHaveLength(1)
    expect(stepAt(r, 1).visitOrder).toHaveLength(0)
  })

  it('refuse un sommet de départ inconnu', () => {
    expect(() => runTraversal(diamond(), BFS, 99)).toThrow(NodeNotFoundError)
  })
})