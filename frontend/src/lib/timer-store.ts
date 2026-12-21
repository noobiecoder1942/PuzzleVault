import { create } from 'zustand'

const ACTIVE_SESSION_STORAGE_KEY = 'puzzlevault.active-session'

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
    tick: (now?: number) => void
    setSessionId: (sessionId: string) => void
    clearSession: () => void
}

function persistActiveSession(session: ActiveSession | null) {
    if (typeof window === 'undefined') {
        return
    }

    if (session) {
        window.localStorage.setItem(ACTIVE_SESSION_STORAGE_KEY, JSON.stringify(session))
    } else {
        window.localStorage.removeItem(ACTIVE_SESSION_STORAGE_KEY)
    }
}

export function getElapsedSeconds(session: ActiveSession, now = Date.now()): number {
    const currentRunSeconds =
        session.runningSince !== null
            ? Math.max(0, Math.floor((now - session.runningSince) / 1000))
            : 0
    return session.elapsedSeconds + currentRunSeconds
}

export const useTimerStore = create<TimerStore>((set, get) => ({
    activeSession: null,
    startSession: (puzzleId, now = Date.now()) => {
        const activeSession: ActiveSession = {
            puzzleId,
            sessionId: null,
            startedAt: new Date(now).toISOString(),
            elapsedSeconds: 0,
            runningSince: now,
        }
        set({ activeSession })
        persistActiveSession(activeSession)
    },
    pauseSession: (now = Date.now()) => {
        const session = get().activeSession
        if (!session || session.runningSince === null) {
            return
        }

        const activeSession = {
            ...session,
            elapsedSeconds: getElapsedSeconds(session, now),
            runningSince: null,
        }
        set({ activeSession })
        persistActiveSession(activeSession)
    },
    resumeSession: (now = Date.now()) => {
        const session = get().activeSession
        if (!session || session.runningSince !== null) {
            return
        }

        const activeSession = { ...session, runningSince: now }
        set({ activeSession })
        persistActiveSession(activeSession)
    },
    tick: (now = Date.now()) => {
        const session = get().activeSession
        if (!session || session.runningSince === null) {
            return
        }

        const activeSession = {
            ...session,
            elapsedSeconds: getElapsedSeconds(session, now),
            runningSince: now,
        }
        set({ activeSession })
        persistActiveSession(activeSession)
    },
    setSessionId: (sessionId) => {
        const session = get().activeSession
        if (!session) {
            return
        }

        const activeSession = { ...session, sessionId }
        set({ activeSession })
        persistActiveSession(activeSession)
    },
    clearSession: () => {
        set({ activeSession: null })
        persistActiveSession(null)
    },
}))
