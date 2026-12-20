/**
 * Formes des données échangées avec le backend Spring Boot (et utilisées par les algorithmes).
 * Les noms des champs sont identiques à ceux des DTO Java : le JSON passe tel quel.
 */

/** Identifiant d'un sommet, d'une arête ou d'un graphe. */
export type Id = number

export interface NodeDto {
  id: Id
  label: string
  x?: number | null
  y?: number | null
}

export interface EdgeDto {
  /** Absent pour un brouillon : une arête non sauvegardée n'a pas d'identifiant. */
  id?: Id | null
  source: Id
  target: Id
  weight?: number | null
}

export interface GraphDto {
  /** Absent tant que le graphe n'est pas sauvegardé. */
  id?: Id | null
  name: string
  directed: boolean
  nodes: NodeDto[]
  edges: EdgeDto[]
}

/** Référence légère à un sommet (identifiant + libellé). */
export interface NodeRefDto {
  id: Id
  label: string
}

/** Référence à une arête par ses deux extrémités, telles que stockées dans le graphe. */
export interface EdgeRefDto {
  source: Id
  target: Id
}