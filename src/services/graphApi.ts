import { ApiError } from '../errors/apiErrors'
import type { ComponentsDto, GraphAnalysisDto, PathDto } from '../types/analysis'
import type { ApiErrorDto, GraphSummaryDto } from '../types/api'
import type { GraphDto, Id, NodeRefDto } from '../types/graph'
import type {
  DraftTraversalRequestDto,
  TraversalRequestDto,
  TraversalResultDto,
} from '../types/traversal'

/** Une foncstion qui se comporte comme `fetch` : permet de la remplacer, par exemple dans un test. */
export type FetchLike = (input: string, init?: RequestInit) => Promise<Response>

/**
 * Client du backend Spring Boot. Une méthode par route de l'API, avec les mêmes noms
 * que dans les controllers Java (GraphController, AnalysisController, TraversalController).
 *
 * @param baseUrl début commun des adresses. `/api` en développement : le proxy de Vite
 *                redirige vers http://localhost:8080 (voir vite.config.ts).
 */
export function createGraphApi(
  baseUrl = '/api',
  fetchFn: FetchLike = (input, init) => fetch(input, init),
) {
  /** Envoie la requête et convertit toute réponse en erreur en `ApiError`. */
  async function request<T>(path: string, init: RequestInit = {}): Promise<T> {
    let response: Response
    try {
      response = await fetchFn(baseUrl + path, {
        ...init,
        headers: { 'Content-Type': 'application/json' },
      })
    } catch {
      throw new ApiError('Backend injoignable. Lancez le serveur Spring Boot (port 8080).', null)
    }

    if (!response.ok) throw await toApiError(response)
    if (response.status === 204) return undefined as T // « pas de contenu » : suppression réussie
    return (await response.json()) as T
  }

  /** Corps JSON d'une requête avec son verbe (POST, PUT...). */
  const withBody = (method: string, body: unknown): RequestInit => ({
    method,
    body: JSON.stringify(body),
  })

  return {
    /* -------- Graphes sauvegardés (GraphController) -------- */
    listGraphs: () => request<GraphSummaryDto[]>('/graphs'),
    getGraph: (id: Id) => request<GraphDto>(`/graphs/${id}`),
    createGraph: (graph: GraphDto) => request<GraphDto>('/graphs', withBody('POST', graph)),
    updateGraph: (id: Id, graph: GraphDto) =>
      request<GraphDto>(`/graphs/${id}`, withBody('PUT', graph)),
    deleteGraph: (id: Id) => request<void>(`/graphs/${id}`, { method: 'DELETE' }),

    /* -------- Analyse (AnalysisController) -------- */
    analyzeDraft: (graph: GraphDto) =>
      request<GraphAnalysisDto>('/analysis', withBody('POST', graph)),
    analyzeSaved: (graphId: Id) => request<GraphAnalysisDto>(`/graphs/${graphId}/analysis`),
    neighbours: (graphId: Id, nodeId: Id) =>
      request<NodeRefDto[]>(`/graphs/${graphId}/nodes/${nodeId}/neighbours`),
    shortestPath: (graphId: Id, from: Id, to: Id) =>
      request<PathDto>(`/graphs/${graphId}/path?from=${from}&to=${to}`),
    components: (graphId: Id) => request<ComponentsDto>(`/graphs/${graphId}/components`),

    /* -------- Parcours BFS et DFS (TraversalController) -------- */
    runSavedTraversal: (graphId: Id, body: TraversalRequestDto) =>
      request<TraversalResultDto>(`/graphs/${graphId}/traversals`, withBody('POST', body)),
    runDraftTraversal: (body: DraftTraversalRequestDto) =>
      request<TraversalResultDto>('/traversals', withBody('POST', body)),
  }
}

/** Le type du client, déduit de la fonction ci-dessus. */
export type GraphApi = ReturnType<typeof createGraphApi>

/** Client prêt à l'emploi, utilisé par l'application. */
export const graphApi: GraphApi = createGraphApi()

/** Transforme une réponse HTTP en erreur en un message lisible. */
async function toApiError(response: Response): Promise<ApiError> {
  if (response.status >= 500) {
    return new ApiError(
      'Le backend ne répond pas correctement (Spring Boot et MySQL sont-ils démarrés ?).',
      response.status,
    )
  }
  const body = (await response.json().catch(() => null)) as ApiErrorDto | null
  if (body?.message) {
    return new ApiError(body.message, response.status, body.details ?? [])
  }
  return new ApiError(`Erreur ${response.status}`, response.status)
}