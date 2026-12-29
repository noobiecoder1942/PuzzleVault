import { useQuery } from '@tanstack/react-query'

import { formatDuration } from '@/lib/puzzles'
import { fetchSessions, sessionsQueryKey } from '@/lib/sessions'

export function SessionHistory({ puzzleId }: { puzzleId: string }) {
    const { data, isPending, isError } = useQuery({
        queryKey: sessionsQueryKey(puzzleId),
        queryFn: () => fetchSessions(puzzleId),
    })

    // Sessions that were never stopped have no duration yet, so they aren't listed.
    const sessions = (data ?? []).filter((session) => session.duration_seconds !== null)

    return (
        <section
            aria-labelledby="session-history"
            className="rounded-3xl border border-border bg-card p-5 md:p-6"
        >
            <div className="mb-4 flex items-baseline justify-between gap-4">
                <h2 id="session-history" className="text-lg font-semibold">
                    Session history
                </h2>
                {sessions.length > 0 && (
                    <p className="text-sm text-muted-foreground">
                        {sessions.length} {sessions.length === 1 ? 'session' : 'sessions'}
                    </p>
                )}
            </div>

            {isPending ? (
                <p role="status" className="text-sm text-muted-foreground">
                    Loading sessions…
                </p>
            ) : isError ? (
                <p role="alert" className="text-sm text-destructive">
                    Could not load session history.
                </p>
            ) : sessions.length === 0 ? (
                <p className="text-sm text-muted-foreground">
                    No sessions yet. Start the timer to log your first one.
                </p>
            ) : (
                <ul className="divide-y divide-border">
                    {sessions.map((session) => {
                        const started = new Date(session.started_at)
                        return (
                            <li
                                key={session.id}
                                className="flex items-center justify-between gap-4 py-3 first:pt-0 last:pb-0"
                            >
                                <div>
                                    <p className="text-sm font-medium">
                                        {started.toLocaleDateString(undefined, {
                                            dateStyle: 'medium',
                                        })}
                                    </p>
                                    <p className="text-xs text-muted-foreground">
                                        {started.toLocaleTimeString(undefined, {
                                            timeStyle: 'short',
                                        })}
                                    </p>
                                </div>
                                <p className="font-mono text-sm tabular-nums">
                                    {formatDuration(session.duration_seconds ?? 0)}
                                </p>
                            </li>
                        )
                    })}
                </ul>
            )}
        </section>
    )
}
