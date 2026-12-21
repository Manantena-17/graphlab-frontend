import type { GraphAnalysisDto, NodeDegreeDto } from '../../types/analysis'
import type { GraphDto, Id, NodeDto } from '../../types/graph'
import { validateGraph } from '../validation/graphValidator'
import { detectCycle } from './graphExplorer'

/**
 * Analyse d'un graphe : ordre, taille, degrés, connexité, cycle.
 * Équivalent du GraphAnalyzer du backend.
 *
 * @throws InvalidGraphError si le graphe est incohérent
 */
export function analyzeGraph(graph: GraphDto): GraphAnalysisDto {
  validateGraph(graph)

  const nodes = graph.nodes ?? []
  const edges = graph.edges ?? []
  const directed = graph.directed

  const degree = new Map<Id, number>()
  const inDegree = new Map<Id, number>()
  const outDegree = new Map<Id, number>()
  const neighbours = new Map<Id, Id[]>() // vue non orientée, pour la connexité

  for (const node of nodes) {
    degree.set(node.id, 0)
    inDegree.set(node.id, 0)
    outDegree.set(node.id, 0)
    neighbours.set(node.id, [])
  }

  for (const edge of edges) {
    increment(degree, edge.source)
    increment(degree, edge.target)
    increment(outDegree, edge.source)
    increment(inDegree, edge.target)
    neighbours.get(edge.source)?.push(edge.target)
    neighbours.get(edge.target)?.push(edge.source)
  }

  const degrees: NodeDegreeDto[] = nodes.map((node) => ({
    nodeId: node.id,
    label: node.label,
    degree: degree.get(node.id) ?? 0,
    inDegree: directed ? (inDegree.get(node.id) ?? 0) : null,
    outDegree: directed ? (outDegree.get(node.id) ?? 0) : null,
  }))

  const componentCount = countComponents(nodes, neighbours)

  return {
    order: nodes.length,
    size: edges.length,
    directed,
    connected: componentCount === 1,
    componentCount,
    hasCycle: detectCycle(nodes, edges, directed),
    degrees,
  }
}

function increment(counts: Map<Id, number>, id: Id): void {
  counts.set(id, (counts.get(id) ?? 0) + 1)
}

/** Compte les composantes connexes par parcours en largeur répété. */
function countComponents(nodes: NodeDto[], neighbours: Map<Id, Id[]>): number {
  const visited = new Set<Id>()
  let components = 0

  for (const start of nodes) {
    if (visited.has(start.id)) continue // déjà dans une composante

    components++
    visited.add(start.id)
    const queue: Id[] = [start.id]
    while (queue.length > 0) {
      const current = queue.shift()
      if (current === undefined) break
      for (const next of neighbours.get(current) ?? []) {
        if (!visited.has(next)) {
          visited.add(next)
          queue.push(next)
        }
      }
    }
  }
  return components
}