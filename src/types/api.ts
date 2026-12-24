import type { Id } from './graph'

/** Résumé d'un graphe sauvegardé, tel que renvoyé par GET /api/graphs (liste). */
export interface GraphSummaryDto {
  id: Id
  name: string
  directed: boolean
  nodeCount: number
  edgeCount: number
}

/** Corps JSON renvoyé par le backend pour toute erreur (GlobalExceptionHandler). */
export interface ApiErrorDto {
  timestamp: string
  status: number
  error: string
  message: string
  /** Détail champ par champ pour les erreurs de validation (peut être vide). */
  details: string[]
}