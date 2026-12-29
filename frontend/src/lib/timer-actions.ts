import { createSession, finishSession } from '@/lib/sessions'
import { getElapsedSeconds, useTimerStore } from '@/lib/timer-store'

// Resolves once the "start" request has settled, so stopping right after starting
// can't create a duplicate session.
let pendingStart: Promise<void> = Promise.resolve()

/**
 * Starts the timer immediately (locally) and registers the session on the server.
 * If the request fails the timer keeps running; the session is created when stopping.
 */
export function startTimer(puzzleId: string) {
    const store = useTimerStore.getState()
    if (store.activeSession) {
        return
    }

    store.startSession(puzzleId)
    const started = useTimerStore.getState().activeSession
    if (!started) {
        return
    }

    pendingStart = createSession(puzzleId, started.startedAt)
        .then((created) => {
            const current = useTimerStore.getState().activeSession
            if (current && current.startedAt === started.startedAt) {
                useTimerStore.getState().setSessionId(created.id)
            }
        })
        .catch(() => undefined)
}

/**
 * Freezes the clock, writes the session duration to the server and clears the local timer.
 * If saving fails the (paused) timer is kept so the time isn't lost and the user can retry.
 */
export async function stopTimer(): Promise<{ puzzleId: string; durationSeconds: number }> {
    useTimerStore.getState().pauseSession()
    await pendingStart

    const session = useTimerStore.getState().activeSession
    if (!session) {
        throw new Error('There is no active timer to stop.')
    }

    const durationSeconds = getElapsedSeconds(session)
    let sessionId = session.sessionId
    if (!sessionId) {
        const created = await createSession(session.puzzleId, session.startedAt)
        sessionId = created.id
        useTimerStore.getState().setSessionId(sessionId)
    }

    await finishSession(sessionId, {
        ended_at: new Date().toISOString(),
        duration_seconds: durationSeconds,
    })
    useTimerStore.getState().clearSession()

    return { puzzleId: session.puzzleId, durationSeconds }
}
