import { apiRequest } from '@/lib/api'

export type Session = {
    id: string
    puzzle_id: string
    started_at: string
    ended_at: string | null
    duration_seconds: number | null
}

export type StoppedSession = Session & { puzzle_total_seconds: number }

export const sessionsQueryKey = (puzzleId: string) => ['sessions', puzzleId] as const

export function createSession(puzzleId: string, startedAt: string): Promise<Session> {
    return apiRequest<Session>('/sessions', {
        method: 'POST',
        body: JSON.stringify({ puzzle_id: puzzleId, started_at: startedAt }),
    })
}

export function finishSession(
    sessionId: string,
    body: { ended_at: string; duration_seconds: number }
): Promise<StoppedSession> {
    return apiRequest<StoppedSession>(`/sessions/${encodeURIComponent(sessionId)}`, {
        method: 'PATCH',
        body: JSON.stringify(body),
    })
}

export function fetchSessions(puzzleId: string): Promise<Session[]> {
    return apiRequest<Session[]>(`/sessions/${encodeURIComponent(puzzleId)}`)
}
