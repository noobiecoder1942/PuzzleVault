import { create } from 'zustand'

export type ActiveSession = {
    puzzleId: string
    sessionId: string | null
    startedAt: string
    elapsedSeconds: number
    runningSince: number | null
}

type TimerStore = {
    activeSession: ActiveSession | null
    startSession: (puzzleId: string, now?: number) => void
    pauseSession: (now?: number) => void
    resumeSession: (now?: number) => void
    setSessionId: (sessionId: string) => void
    clearSession: () => void
}

export function getElapsedSeconds(session: ActiveSession, now = Date.now()): number {
    const currentRunSeconds =
        session.runningSince !== null
            ? Math.max(0, Math.floor((now - session.runningSince) / 1000))
            : 0
    return session.elapsedSeconds + currentRunSeconds
}

export const useTimerStore = create<TimerStore>((set) => ({
    activeSession: null,
    startSession: (puzzleId, now = Date.now()) =>
        set({
            activeSession: {
                puzzleId,
                sessionId: null,
                startedAt: new Date(now).toISOString(),
                elapsedSeconds: 0,
                runningSince: now,
            },
        }),
    pauseSession: (now = Date.now()) =>
        set((state) => {
            const session = state.activeSession
            if (!session || session.runningSince === null) {
                return state
            }

            return {
                activeSession: {
                    ...session,
                    elapsedSeconds: getElapsedSeconds(session, now),
                    runningSince: null,
                },
            }
        }),
    resumeSession: (now = Date.now()) =>
        set((state) => {
            const session = state.activeSession
            if (!session || session.runningSince !== null) {
                return state
            }

            return { activeSession: { ...session, runningSince: now } }
        }),
    setSessionId: (sessionId) =>
        set((state) =>
            state.activeSession ? { activeSession: { ...state.activeSession, sessionId } } : state
        ),
    clearSession: () => set({ activeSession: null }),
}))
