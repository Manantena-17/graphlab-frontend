import type { EdgeDto, GraphDto, Id, NodeDto } from '../../types/graph'
import { InvalidGraphError } from '../../errors/graphErrors'

/**
 * Règles qui portent sur le graphe entier. Mêmes règles que le GraphValidator du backend :
 *  - taille maximale (100 sommets, 500 arêtes) ;
 *  - identifiants et libellés de sommets uniques ;
 *  - arêtes reliant des sommets existants ;
 *  - pas de boucle ni d'arête en double (A–B et B–A sont identiques en non orienté) ;
 *  - poids positif ou nul.
 */
export const MAX_NODES = 100
export const MAX_EDGES = 500

/** @throws InvalidGraphError si le graphe est incohérent */
export function validateGraph(graph: GraphDto): void {
  const nodes = graph.nodes ?? []
  const edges = graph.edges ?? []

  if (nodes.length > MAX_NODES) {
    throw new InvalidGraphError(`Un graphe ne peut pas dépasser ${MAX_NODES} sommets.`)
  }
  if (edges.length > MAX_EDGES) {
    throw new InvalidGraphError(`Un graphe ne peut pas dépasser ${MAX_EDGES} arêtes.`)
  }

  const nodeIds = validateNodes(nodes)
  validateEdges(edges, nodeIds, graph.directed)
}

function validateNodes(nodes: NodeDto[]): Set<Id> {
  const ids = new Set<Id>()
  const labels = new Set<string>()

  for (const node of nodes) {
    if (node.id === null || node.id === undefined) {
      throw new InvalidGraphError('Chaque sommet doit avoir un identifiant.')
    }
    if (!node.label || node.label.trim() === '') {
      throw new InvalidGraphError('Chaque sommet doit avoir un libellé.')
    }
    if (ids.has(node.id)) {
      throw new InvalidGraphError(`Identifiant de sommet en double : ${node.id}.`)
    }
    ids.add(node.id)

    const label = node.label.trim()
    if (labels.has(label)) {
      throw new InvalidGraphError(`Libellé de sommet en double : ${label}.`)
    }
    labels.add(label)
  }
  return ids
}

function validateEdges(edges: EdgeDto[], nodeIds: Set<Id>, directed: boolean): void {
  const seen = new Set<string>()

  for (const edge of edges) {
    const { source, target } = edge

    if (source === null || source === undefined || target === null || target === undefined) {
      throw new InvalidGraphError('Une arête doit avoir un sommet source et un sommet cible.')
    }
    if (!nodeIds.has(source) || !nodeIds.has(target)) {
      throw new InvalidGraphError(`Arête invalide : sommet inconnu (${source} -> ${target}).`)
    }
    if (source === target) {
      throw new InvalidGraphError('Les boucles (sommet relié à lui-même) ne sont pas autorisées.')
    }
    if (edge.weight != null && (Number.isNaN(edge.weight) || edge.weight < 0)) {
      throw new InvalidGraphError("Le poids d'une arête doit être un nombre positif ou nul.")
    }

    // En non orienté, A–B et B–A donnent la même clé.
    const key = directed
      ? `${source}>${target}`
      : `${Math.min(source, target)}-${Math.max(source, target)}`
    if (seen.has(key)) {
      throw new InvalidGraphError(`Arête en double entre les sommets ${source} et ${target}.`)
    }
    seen.add(key)
  }
}