import type { Id, NodeRefDto } from './graph'

/** Degré d'un sommet. Les degrés entrant et sortant n'existent que pour un graphe orienté. */
export interface NodeDegreeDto {
  nodeId: Id
  label: string
  /** Nombre d'arêtes incidentes au sommet (entrantes + sortantes si orienté). */
  degree: number
  inDegree: number | null
  outDegree: number | null
}

/**
 * Résultat de l'analyse d'un graphe.
 * Pour un graphe orienté, la connexité est « faible » : on ignore le sens des arêtes.
 */
export interface GraphAnalysisDto {
  /** Ordre du graphe = nombre de sommets. */
  order: number
  /** Taille du graphe = nombre d'arêtes. */
  size: number
  directed: boolean
  /** Une seule composante connexe (un graphe vide n'est pas connexe). */
  connected: boolean
  componentCount: number
  hasCycle: boolean
  degrees: NodeDegreeDto[]
}

/** Résultat d'une recherche de chemin. */
export interface PathDto {
  found: boolean
  /** Longueur en nombre d'arêtes (0 si départ = arrivée ou si aucun chemin). */
  length: number
  /** Sommets du chemin, du départ à l'arrivée (liste vide si aucun chemin). */
  nodes: NodeRefDto[]
}

/** Composantes connexes d'un graphe. */
export interface ComponentsDto {
  count: number
  components: NodeRefDto[][]
}