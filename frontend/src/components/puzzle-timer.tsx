import { useEffect, useState } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import { HugeiconsIcon } from '@hugeicons/react'
import { PauseIcon, PlayIcon, StopIcon } from '@hugeicons/core-free-icons'
import { Link } from 'react-router-dom'

import { Button } from '@/components/ui/button'
import { puzzleQueryKey, puzzlesQueryKey } from '@/lib/puzzles'
import { sessionsQueryKey } from '@/lib/sessions'
import { startTimer, stopTimer } from '@/lib/timer-actions'
import { getElapsedSeconds, useTimerStore } from '@/lib/timer-store'

type PuzzleTimerProps = {
    puzzleId: string
}

function formatTime(totalSeconds: number): string {
    const hours = Math.floor(totalSeconds / 3600)
    const minutes = Math.floor((totalSeconds % 3600) / 60)
    const seconds = totalSeconds % 60
    return [hours, minutes, seconds].map((value) => String(value).padStart(2, '0')).join(':')
}

export function PuzzleTimer({ puzzleId }: PuzzleTimerProps) {
    const queryClient = useQueryClient()
    const activeSession = useTimerStore((state) => state.activeSession)
    const pauseSession = useTimerStore((state) => state.pauseSession)
    const resumeSession = useTimerStore((state) => state.resumeSession)
    const tick = useTimerStore((state) => state.tick)
    const [isSaving, setIsSaving] = useState(false)
    const [saveError, setSaveError] = useState<string | null>(null)
    const isRunning = activeSession !== null && activeSession.runningSince !== null
    const isCurrentPuzzle = activeSession?.puzzleId === puzzleId
    const elapsedSeconds = isCurrentPuzzle && activeSession ? getElapsedSeconds(activeSession) : 0

    useEffect(() => {
        if (!isRunning) {
            return
        }

        const intervalId = window.setInterval(() => {
            tick()
        }, 1000)

        return () => window.clearInterval(intervalId)
    }, [isRunning, tick])

    const handleStart = () => {
        setSaveError(null)
        startTimer(puzzleId)
    }

    const handleStop = async () => {
        setIsSaving(true)
        setSaveError(null)
        try {
            await stopTimer()
            await Promise.all([
                queryClient.invalidateQueries({ queryKey: puzzleQueryKey(puzzleId) }),
                queryClient.invalidateQueries({ queryKey: puzzlesQueryKey }),
                queryClient.invalidateQueries({ queryKey: sessionsQueryKey(puzzleId) }),
            ])
        } catch (error) {
            setSaveError(
                error instanceof Error
                    ? error.message
                    : 'Could not save this session. Your time is kept, try again.'
            )
        } finally {
            setIsSaving(false)
        }
    }

    return (
        <section
            aria-label="Puzzle timer"
            className="space-y-4 rounded-3xl border border-border bg-card p-5"
        >
            <div className="flex flex-wrap items-center justify-between gap-4">
                <div>
                    <h2 className="text-lg font-semibold">Solve timer</h2>
                    <p className="mt-1 font-mono text-3xl tabular-nums" aria-live="off">
                        {formatTime(elapsedSeconds)}
                    </p>
                </div>

                {!activeSession ? (
                    <Button type="button" className="h-11 rounded-full px-5" onClick={handleStart}>
                        <HugeiconsIcon icon={PlayIcon} size={16} />
                        Start
                    </Button>
                ) : isCurrentPuzzle ? (
                    <div className="flex items-center gap-2">
                        {isRunning ? (
                            <Button
                                type="button"
                                variant="outline"
                                className="h-11 rounded-full px-5"
                                onClick={() => pauseSession()}
                                disabled={isSaving}
                            >
                                <HugeiconsIcon icon={PauseIcon} size={16} />
                                Pause
                            </Button>
                        ) : (
                            <Button
                                type="button"
                                className="h-11 rounded-full px-5"
                                onClick={() => resumeSession()}
                                disabled={isSaving}
                            >
                                <HugeiconsIcon icon={PlayIcon} size={16} />
                                Resume
                            </Button>
                        )}
                        <Button
                            type="button"
                            variant="destructive"
                            className="h-11 rounded-full px-5"
                            onClick={() => void handleStop()}
                            disabled={isSaving}
                        >
                            <HugeiconsIcon icon={StopIcon} size={16} />
                            {isSaving ? 'Saving…' : 'Stop'}
                        </Button>
                    </div>
                ) : (
                    <p role="status" className="max-w-sm text-sm text-muted-foreground">
                        A timer is active on another puzzle.{' '}
                        <Link
                            to={`/app/puzzles/${activeSession.puzzleId}`}
                            className="text-primary"
                        >
                            Open that puzzle to control it.
                        </Link>
                    </p>
                )}
            </div>

            {saveError && (
                <p role="alert" className="text-sm text-destructive">
                    {saveError} Your time is kept. Press Stop to try again.
                </p>
            )}
        </section>
    )
}
