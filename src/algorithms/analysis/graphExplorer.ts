import { NodeNotFoundError } from '../../errors/graphErrors'
import type { ComponentsDto, PathDto } from '../../types/analysis'
import type { EdgeDto, GraphDto, Id, NodeDto, NodeRefDto } from '../../types/graph'
import { validateGraph } from '../validation/graphValidator'

/**
 * Questions posées à un graphe : voisins, chemin, composantes, cycle.
 * Fonctions pures (sans Vue ni réseau), équivalentes au GraphExplorer du backend.
 */

/** Tri par libellé, dans le même ordre que le backend (comparaison de chaînes simple). */
const byLabel = (a: NodeRefDto, b: NodeRefDto): number =>
  a.label < b.label ? -1 : a.label > b.label ? 1 : 0

/**
 * Sommets adjacents à `nodeId`.
 * Dans un graphe orienté, ce sont les successeurs (sommets atteints par une arête sortante).
 */
export function neighbours(graph: GraphDto, nodeId: Id): NodeRefDto[] {
  validateGraph(graph)
  const nodes = indexNodes(graph)
  requireNode(nodes, nodeId)

  const ids = new Set<Id>()
  for (const edge of graph.edges ?? []) {
    if (edge.source === nodeId) {
      ids.add(edge.target)
    } else if (!graph.directed && edge.target === nodeId) {
      ids.add(edge.source)
    }
  }
  return [...ids].map((id) => refOf(nodes, id)).sort(byLabel)
}

/**
 * Plus court chemin (en nombre d'arêtes) de `from` à `to`, par parcours en largeur.
 * Le sens des arêtes est respecté dans un graphe orienté.
 */
export function shortestPath(graph: GraphDto, from: Id, to: Id): PathDto {
  validateGraph(graph)
  const nodes = indexNodes(graph)
  requireNode(nodes, from)
  requireNode(nodes, to)

  const adjacency = buildAdjacency(graph, nodes, graph.directed)
  const parent = new Map<Id, Id | null>() // sommet -> sommet par lequel on l'a découvert
  const queue: Id[] = [from]
  parent.set(from, null)

  while (queue.length > 0) {
    const current = queue.shift()
    if (current === undefined || current === to) break
    for (const next of adjacency.get(current) ?? []) {
      if (!parent.has(next)) {
        parent.set(next, current)
        queue.push(next)
      }
    }
  }

  if (!parent.has(to)) {
    return { found: false, length: 0, nodes: [] }
  }

  // On remonte de parent en parent depuis l'arrivée, puis on remet le chemin à l'endroit.
  const path: NodeRefDto[] = []
  let id: Id | null | undefined = to
  while (id !== null && id !== undefined) {
    path.unshift(refOf(nodes, id))
    id = parent.get(id)
  }
  return { found: true, length: path.length - 1, nodes: path }
}

/** Composantes connexes (le sens des arêtes est ignoré). */
export function components(graph: GraphDto): ComponentsDto {
  validateGraph(graph)
  const nodes = indexNodes(graph)
  const adjacency = buildAdjacency(graph, nodes, false)

  const visited = new Set<Id>()
  const result: NodeRefDto[][] = []

  for (const start of nodes.keys()) {
    if (visited.has(start)) continue // déjà dans une composante

    visited.add(start)
    const component: NodeRefDto[] = []
    const queue: Id[] = [start]
    while (queue.length > 0) {
      const current = queue.shift()
      if (current === undefined) break
      component.push(refOf(nodes, current))
      for (const next of adjacency.get(current) ?? []) {
        if (!visited.has(next)) {
          visited.add(next)
          queue.push(next)
        }
      }
    }
    component.sort(byLabel)
    result.push(component)
  }
  return { count: result.length, components: result }
}

/** Le graphe contient-il au moins un cycle ? */
export function hasCycle(graph: GraphDto): boolean {
  validateGraph(graph)
  return detectCycle(graph.nodes ?? [], graph.edges ?? [], graph.directed)
}

/** Version sans validation, pour les appelants qui ont déjà validé le graphe. */
export function detectCycle(nodes: NodeDto[], edges: EdgeDto[], directed: boolean): boolean {
  return directed ? hasDirectedCycle(nodes, edges) : hasUndirectedCycle(nodes, edges)
}

/**
 * Graphe non orienté : union-find. Une arête dont les deux extrémités sont déjà
 * dans le même groupe ferme un cycle.
 */
function hasUndirectedCycle(nodes: NodeDto[], edges: EdgeDto[]): boolean {
  const root = new Map<Id, Id>()
  for (const node of nodes) root.set(node.id, node.id)

  for (const edge of edges) {
    const a = find(root, edge.source)
    const b = find(root, edge.target)
    if (a === b) return true
    root.set(a, b)
  }
  return false
}

function find(root: Map<Id, Id>, id: Id): Id {
  const parentOf = (x: Id): Id => root.get(x) ?? x

  let current = id
  while (parentOf(current) !== current) {
    root.set(current, parentOf(parentOf(current))) // compression de chemin
    current = parentOf(current)
  }
  return current
}

/**
 * Graphe orienté : tri topologique (algorithme de Kahn). On retire tant qu'on peut
 * les sommets sans arête entrante ; s'il en reste, ils forment un cycle.
 */
function hasDirectedCycle(nodes: NodeDto[], edges: EdgeDto[]): boolean {
  const inDegree = new Map<Id, number>()
  const successors = new Map<Id, Id[]>()
  for (const node of nodes) {
    inDegree.set(node.id, 0)
    successors.set(node.id, [])
  }
  for (const edge of edges) {
    successors.get(edge.source)?.push(edge.target)
    inDegree.set(edge.target, (inDegree.get(edge.target) ?? 0) + 1)
  }

  const ready: Id[] = []
  for (const [id, degree] of inDegree) {
    if (degree === 0) ready.push(id)
  }

  let removed = 0
  while (ready.length > 0) {
    const current = ready.shift()
    if (current === undefined) break
    removed++
    for (const next of successors.get(current) ?? []) {
      const remaining = (inDegree.get(next) ?? 0) - 1
      inDegree.set(next, remaining)
      if (remaining === 0) ready.push(next)
    }
  }
  return removed < nodes.length
}

/* ------------------------------ Utilitaires ------------------------------ */

function indexNodes(graph: GraphDto): Map<Id, NodeDto> {
  const nodes = new Map<Id, NodeDto>()
  for (const node of graph.nodes ?? []) nodes.set(node.id, node)
  return nodes
}

function requireNode(nodes: Map<Id, NodeDto>, id: Id | null | undefined): void {
  if (id === null || id === undefined || !nodes.has(id)) throw new NodeNotFoundError(id)
}

function refOf(nodes: Map<Id, NodeDto>, id: Id): NodeRefDto {
  const node = nodes.get(id)
  if (!node) throw new NodeNotFoundError(id)
  return { id: node.id, label: node.label }
}

/** Liste d'adjacence ; `directed` = vrai pour respecter le sens des arêtes. */
function buildAdjacency(graph: GraphDto, nodes: Map<Id, NodeDto>, directed: boolean): Map<Id, Id[]> {
  const adjacency = new Map<Id, Id[]>()
  for (const id of nodes.keys()) adjacency.set(id, [])

  for (const edge of graph.edges ?? []) {
    adjacency.get(edge.source)?.push(edge.target)
    if (!directed) adjacency.get(edge.target)?.push(edge.source)
  }
  return adjacency
}