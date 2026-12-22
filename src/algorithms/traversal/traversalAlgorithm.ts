/**
 * Algorithmes de parcours disponibles.
 *
 *  - BFS : parcours en largeur, utilise une FILE (premier entré, premier sorti) ;
 *  - DFS : parcours en profondeur, utilise une PILE (dernier entré, premier sorti).
 */
export const TraversalAlgorithm = {
  BFS: 'BFS',
  DFS: 'DFS',
} as const

export type TraversalAlgorithm = (typeof TraversalAlgorithm)[keyof typeof TraversalAlgorithm]

/** Nom français de la structure de données utilisée. */
export type Structure = 'FILE' | 'PILE'

/** Structure associée à chaque algorithme : TypeScript refuse qu'un algorithme manque à l'appel. */
const STRUCTURES: Record<TraversalAlgorithm, Structure> = {
  BFS: 'FILE',
  DFS: 'PILE',
}

export function structureOf(algorithm: TraversalAlgorithm): Structure {
  return STRUCTURES[algorithm]
}