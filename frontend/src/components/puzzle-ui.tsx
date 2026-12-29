import type { Puzzle } from '@/lib/puzzles'
import { cn } from '@/lib/utils'

const statusLabels: Record<Puzzle['status'], string> = {
    owned: 'Owned',
    in_progress: 'In progress',
    completed: 'Completed',
}

const statusStyles: Record<Puzzle['status'], string> = {
    owned: 'bg-status-owned-bg text-status-owned',
    in_progress: 'bg-status-progress-bg text-status-progress',
    completed: 'bg-status-done-bg text-status-done',
}

// Used when a puzzle has no photo. Picked from the puzzle id so it stays stable.
const coverGradients = [
    ['#fdba74', '#fb7185'],
    ['#7dd3fc', '#1d4ed8'],
    ['#a78bfa', '#1e1b4b'],
    ['#fde68a', '#14b8a6'],
    ['#6ee7b7', '#047857'],
    ['#fbbf24', '#991b1b'],
]

function gradientFor(id: string) {
    let hash = 0
    for (const char of id) hash = (hash * 31 + char.charCodeAt(0)) >>> 0
    return coverGradients[hash % coverGradients.length]
}

export function PuzzleCover({ puzzle, className }: { puzzle: Puzzle; className?: string }) {
    if (puzzle.image_url) {
        return (
            <img
                src={puzzle.image_url}
                alt={puzzle.title}
                className={cn('size-full object-cover', className)}
            />
        )
    }

    const [from, to] = gradientFor(puzzle.id)
    const grid = 'rgb(255 255 255 / 0.14)'

    return (
        <div
            aria-hidden="true"
            className={cn('size-full', className)}
            style={{
                backgroundImage: `linear-gradient(${grid} 1px, transparent 1px), linear-gradient(90deg, ${grid} 1px, transparent 1px), linear-gradient(135deg, ${from}, ${to})`,
                backgroundSize: '34px 34px, 34px 34px, auto',
            }}
        />
    )
}

export function StatusChip({
    status,
    className,
}: {
    status: Puzzle['status']
    className?: string
}) {
    return (
        <span
            className={cn(
                'rounded-full px-2.5 py-1.5 text-xs leading-none font-semibold',
                statusStyles[status],
                className
            )}
        >
            {statusLabels[status]}
        </span>
    )
}
