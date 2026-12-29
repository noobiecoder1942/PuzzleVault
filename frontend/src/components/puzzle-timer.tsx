import { useEffect } from 'react'
import { HugeiconsIcon } from '@hugeicons/react'
import { PauseIcon, PlayIcon, StopIcon } from '@hugeicons/core-free-icons'
import { Link } from 'react-router-dom'

import { Button } from '@/components/ui/button'
import { useTimerStore } from '@/lib/timer-store'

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
    const activeSession = useTimerStore((state) => state.activeSession)
    const startSession = useTimerStore((state) => state.startSession)
    const pauseSession = useTimerStore((state) => state.pauseSession)
    const resumeSession = useTimerStore((state) => state.resumeSession)
    const tick = useTimerStore((state) => state.tick)
    const clearSession = useTimerStore((state) => state.clearSession)
    const isRunning = activeSession !== null && activeSession.runningSince !== null
    const isCurrentPuzzle = activeSession?.puzzleId === puzzleId
    const elapsedSeconds = isCurrentPuzzle && activeSession ? activeSession.elapsedSeconds : 0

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
        startSession(puzzleId)
    }

    const handlePause = () => {
        pauseSession()
    }

    const handleResume = () => {
        resumeSession()
    }

    const handleStop = () => {
        clearSession()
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
                    <Button type="button" onClick={handleStart}>
                        <HugeiconsIcon icon={PlayIcon} size={16} />
                        Start
                    </Button>
                ) : isCurrentPuzzle ? (
                    <div className="flex items-center gap-2">
                        {isRunning ? (
                            <Button type="button" variant="outline" onClick={handlePause}>
                                <HugeiconsIcon icon={PauseIcon} size={16} />
                                Pause
                            </Button>
                        ) : (
                            <Button type="button" onClick={handleResume}>
                                <HugeiconsIcon icon={PlayIcon} size={16} />
                                Resume
                            </Button>
                        )}
                        <Button type="button" variant="destructive" onClick={handleStop}>
                            <HugeiconsIcon icon={StopIcon} size={16} />
                            Stop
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
        </section>
    )
}
