import { lazy, Suspense, useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { HugeiconsIcon } from '@hugeicons/react'
import {
    BarcodeScanIcon,
    Cancel01Icon,
    PlusSignIcon,
    Search01Icon,
} from '@hugeicons/core-free-icons'
import { Link, useNavigate } from 'react-router-dom'

import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import type { BarcodeLookupResult } from '@/lib/barcode'
import { fetchPuzzles, puzzlesQueryKey, type Puzzle } from '@/lib/puzzles'
import { cn } from '@/lib/utils'

const BarcodeScanner = lazy(() =>
    import('@/components/barcode-scanner').then((module) => ({ default: module.BarcodeScanner }))
)

const statusFilters = [
    { value: 'all', label: 'All' },
    { value: 'owned', label: 'Owned' },
    { value: 'in_progress', label: 'In progress' },
    { value: 'completed', label: 'Completed' },
] as const

type PuzzleStatus = (typeof statusFilters)[number]['value']

const statusLabels: Record<Exclude<PuzzleStatus, 'all'>, string> = {
    owned: 'Owned',
    in_progress: 'In progress',
    completed: 'Completed',
}

const statusStyles: Record<Exclude<PuzzleStatus, 'all'>, string> = {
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

function formatDuration(seconds: number) {
    if (seconds < 60) return `${seconds}s`
    const hours = Math.floor(seconds / 3600)
    const minutes = Math.floor((seconds % 3600) / 60)
    return hours > 0 ? `${hours}h ${minutes}m` : `${minutes}m`
}

function PuzzleCover({ puzzle, className }: { puzzle: Puzzle; className?: string }) {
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

function StatusChip({ status, className }: { status: Puzzle['status']; className?: string }) {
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

function Stat({ value, label }: { value: string | number; label: string }) {
    return (
        <div className="rounded-2xl border border-border bg-card px-4 py-4">
            <p className="text-3xl font-semibold tracking-tight">{value}</p>
            <p className="text-sm text-muted-foreground">{label}</p>
        </div>
    )
}

function Detail({ value, label }: { value: string | number; label: string }) {
    return (
        <div>
            <p className="text-[15px] font-semibold text-foreground">{value}</p>
            <p>{label}</p>
        </div>
    )
}

export function LibraryPage() {
    const [statusFilter, setStatusFilter] = useState<PuzzleStatus>('all')
    const [search, setSearch] = useState('')
    const [selectedPuzzle, setSelectedPuzzle] = useState<Puzzle | null>(null)
    const [showScanner, setShowScanner] = useState(false)
    const [scannedBarcode, setScannedBarcode] = useState<string | null>(null)
    const navigate = useNavigate()
    const {
        data: puzzles = [],
        isPending,
        isError,
        error,
        isFetching,
        refetch,
    } = useQuery({ queryKey: puzzlesQueryKey, queryFn: fetchPuzzles })

    const countFor = (status: PuzzleStatus) =>
        status === 'all' ? puzzles.length : puzzles.filter((p) => p.status === status).length
    const totalPieces = puzzles.reduce((sum, p) => sum + (p.piece_count ?? 0), 0)

    const query = search.trim().toLowerCase()
    const visiblePuzzles = puzzles.filter(
        (puzzle) =>
            (statusFilter === 'all' || puzzle.status === statusFilter) &&
            (query === '' ||
                puzzle.title.toLowerCase().includes(query) ||
                (puzzle.brand ?? '').toLowerCase().includes(query))
    )

    const handleLookupResult = (barcode: string, result: BarcodeLookupResult | null) => {
        setShowScanner(false)
        navigate('/app/add', { state: { barcodeLookup: { barcode, result } } })
    }

    return (
        <section className="space-y-6">
            <header className="flex items-center justify-between gap-4">
                <div>
                    <p className="text-xs font-medium text-muted-foreground md:hidden">
                        PuzzleVault
                    </p>
                    <h1 className="text-3xl font-bold tracking-tight md:text-4xl">
                        <span className="md:hidden">Library</span>
                        <span className="hidden md:inline">Your puzzle library</span>
                    </h1>
                    <p className="mt-1.5 hidden text-muted-foreground md:block">
                        Pick up where you left off, or choose what to build next.
                    </p>
                </div>

                <div className="flex items-center gap-2.5">
                    <Button
                        type="button"
                        variant="outline"
                        aria-label="Scan barcode"
                        className="h-11 rounded-full bg-card px-0 max-sm:w-11 sm:px-5"
                        onClick={() => {
                            setScannedBarcode(null)
                            setShowScanner(true)
                        }}
                    >
                        <HugeiconsIcon icon={BarcodeScanIcon} size={20} />
                        <span className="hidden sm:inline">Scan barcode</span>
                    </Button>

                    <Button asChild className="hidden h-11 rounded-full px-5 sm:inline-flex">
                        <Link to="/app/add">
                            <HugeiconsIcon icon={PlusSignIcon} size={18} />
                            Add puzzle
                        </Link>
                    </Button>
                </div>
            </header>

            {showScanner && (
                <Card className="space-y-4">
                    <Suspense
                        fallback={
                            <p role="status" className="text-sm text-muted-foreground">
                                Loading scanner…
                            </p>
                        }
                    >
                        <BarcodeScanner
                            onDetected={setScannedBarcode}
                            onLookupResult={handleLookupResult}
                            onClose={() => setShowScanner(false)}
                        />
                    </Suspense>
                    {scannedBarcode && (
                        <p className="text-sm text-muted-foreground">
                            Scanned barcode: {scannedBarcode}
                        </p>
                    )}
                </Card>
            )}

            {puzzles.length > 0 && (
                <div className="hidden grid-cols-4 gap-3.5 sm:grid" aria-label="Summary">
                    <Stat value={puzzles.length} label="Puzzles" />
                    <Stat value={countFor('in_progress')} label="In progress" />
                    <Stat value={countFor('completed')} label="Completed" />
                    <Stat value={totalPieces.toLocaleString()} label="Total pieces" />
                </div>
            )}

            <div className="flex flex-col gap-3 md:flex-row md:items-center">
                <label className="relative md:order-2 md:ml-auto md:w-64">
                    <span className="sr-only">Search puzzles</span>
                    <HugeiconsIcon
                        icon={Search01Icon}
                        size={18}
                        className="pointer-events-none absolute top-1/2 left-4 -translate-y-1/2 text-muted-foreground"
                    />
                    <input
                        type="search"
                        value={search}
                        onChange={(event) => setSearch(event.target.value)}
                        placeholder="Search puzzles"
                        className="h-11 w-full rounded-full border border-input bg-card pr-4 pl-11 text-sm outline-none focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/30"
                    />
                </label>

                <div className="-mx-4 flex gap-2 overflow-x-auto px-4 md:order-1 md:mx-0 md:px-0">
                    {statusFilters.map((filter) => {
                        const active = statusFilter === filter.value
                        return (
                            <button
                                key={filter.value}
                                type="button"
                                aria-pressed={active}
                                onClick={() => setStatusFilter(filter.value)}
                                className={cn(
                                    'h-11 shrink-0 rounded-full px-4 text-sm font-medium transition-colors',
                                    active
                                        ? 'bg-foreground text-background'
                                        : 'text-muted-foreground hover:bg-card hover:text-foreground'
                                )}
                            >
                                {filter.label}
                                <span
                                    className={cn('ml-1.5', active ? 'opacity-70' : 'opacity-80')}
                                >
                                    {countFor(filter.value)}
                                </span>
                            </button>
                        )
                    })}
                </div>
            </div>

            {isPending ? (
                <p role="status" className="py-10 text-center text-muted-foreground">
                    Loading your puzzles…
                </p>
            ) : isError && puzzles.length === 0 ? (
                <div role="alert" className="space-y-3 py-10 text-center">
                    <p className="text-destructive">
                        {error instanceof Error ? error.message : 'Unable to load your puzzles.'}
                    </p>
                    <Button variant="outline" onClick={() => void refetch()} disabled={isFetching}>
                        {isFetching ? 'Retrying…' : 'Retry'}
                    </Button>
                </div>
            ) : puzzles.length === 0 ? (
                <div className="space-y-3 py-10 text-center">
                    <h2 className="text-xl font-semibold">No puzzles yet</h2>
                    <p className="text-muted-foreground">Add a puzzle to start your collection.</p>
                    <Button asChild>
                        <Link to="/app/add">Add puzzle</Link>
                    </Button>
                </div>
            ) : (
                <>
                    {isError && (
                        <p role="alert" className="text-center text-sm text-destructive">
                            Could not refresh your puzzles. Showing the last loaded data.
                        </p>
                    )}
                    {visiblePuzzles.length === 0 ? (
                        <p className="py-10 text-center text-muted-foreground">
                            No puzzles match your filters.
                        </p>
                    ) : (
                        <div className="grid gap-3.5 sm:grid-cols-[repeat(auto-fill,minmax(260px,1fr))] sm:gap-5">
                            {visiblePuzzles.map((puzzle) => (
                                <button
                                    key={puzzle.id}
                                    type="button"
                                    onClick={() => setSelectedPuzzle(puzzle)}
                                    className="flex overflow-hidden rounded-3xl border border-border bg-card text-left transition-shadow outline-none hover:shadow-md focus-visible:ring-[3px] focus-visible:ring-ring/40 sm:flex-col"
                                >
                                    <span className="relative block w-28 shrink-0 self-stretch sm:aspect-16/10 sm:w-full sm:self-auto">
                                        <PuzzleCover puzzle={puzzle} className="absolute inset-0" />
                                        <StatusChip
                                            status={puzzle.status}
                                            className="absolute bottom-2 left-2 text-[11px] sm:top-3 sm:bottom-auto sm:left-3 sm:text-xs"
                                        />
                                        {puzzle.piece_count != null && (
                                            <span className="absolute right-3 bottom-3 hidden rounded-lg bg-black/60 px-2.5 py-1.5 text-xs font-semibold text-white sm:block">
                                                {puzzle.piece_count.toLocaleString()} pcs
                                            </span>
                                        )}
                                    </span>

                                    <span className="flex min-w-0 flex-1 flex-col justify-center gap-3 px-4 py-3.5 sm:px-4.5 sm:pt-4 sm:pb-4.5">
                                        <span className="block">
                                            {puzzle.brand && (
                                                <span className="mb-1 block truncate text-[11px] font-semibold tracking-[0.14em] text-muted-foreground uppercase">
                                                    {puzzle.brand}
                                                </span>
                                            )}
                                            <span className="block text-lg leading-snug font-semibold sm:text-xl">
                                                {puzzle.title}
                                            </span>
                                        </span>

                                        <span className="flex gap-5 text-xs text-muted-foreground">
                                            <Detail
                                                value={puzzle.piece_count?.toLocaleString() ?? '—'}
                                                label="Pieces"
                                            />
                                            <Detail value={puzzle.missing_pieces} label="Missing" />
                                            <Detail
                                                value={
                                                    puzzle.total_seconds > 0
                                                        ? formatDuration(puzzle.total_seconds)
                                                        : '—'
                                                }
                                                label="Time"
                                            />
                                        </span>
                                    </span>
                                </button>
                            ))}
                        </div>
                    )}

                    {selectedPuzzle && (
                        <div
                            role="dialog"
                            aria-modal="true"
                            aria-label={selectedPuzzle.title}
                            className="fixed inset-0 z-50 flex items-center justify-center"
                        >
                            <div
                                className="absolute inset-0 bg-black/50"
                                onClick={() => setSelectedPuzzle(null)}
                            />

                            <div className="relative z-10 mx-4 max-h-[90vh] w-full max-w-3xl overflow-y-auto rounded-3xl bg-card p-6">
                                <button
                                    type="button"
                                    aria-label="Close"
                                    className="absolute top-4 right-4 z-10 flex size-10 items-center justify-center rounded-full bg-card/90 text-muted-foreground shadow-sm"
                                    onClick={() => setSelectedPuzzle(null)}
                                >
                                    <HugeiconsIcon icon={Cancel01Icon} size={18} />
                                </button>

                                <div className="mb-4 h-64 overflow-hidden rounded-2xl">
                                    <PuzzleCover puzzle={selectedPuzzle} />
                                </div>

                                <div className="flex flex-wrap items-center gap-3">
                                    <h2 className="text-2xl font-semibold">
                                        {selectedPuzzle.title}
                                    </h2>
                                    <StatusChip status={selectedPuzzle.status} />
                                </div>
                                <p className="text-sm text-muted-foreground">
                                    {selectedPuzzle.brand}
                                </p>

                                <div className="mt-4 grid gap-3 text-sm text-muted-foreground sm:grid-cols-2">
                                    <div>
                                        <p className="font-medium text-foreground">
                                            {selectedPuzzle.piece_count ?? '—'}
                                        </p>
                                        <p>Pieces</p>
                                    </div>
                                    <div>
                                        <p className="font-medium text-foreground">
                                            {selectedPuzzle.missing_pieces}
                                        </p>
                                        <p>Missing</p>
                                    </div>
                                    <div>
                                        <p className="font-medium text-foreground">
                                            {selectedPuzzle.purchase_price ?? '—'}
                                        </p>
                                        <p>Purchase price</p>
                                    </div>
                                    <div>
                                        <p className="font-medium text-foreground">
                                            {selectedPuzzle.barcode ?? '—'}
                                        </p>
                                        <p>Barcode</p>
                                    </div>
                                </div>

                                <div className="mt-6 flex justify-end">
                                    <Link
                                        to={`/puzzles/${selectedPuzzle.id}`}
                                        className="text-sm font-medium text-primary"
                                        onClick={() => setSelectedPuzzle(null)}
                                    >
                                        See details →
                                    </Link>
                                </div>
                            </div>
                        </div>
                    )}
                </>
            )}

            <Button
                asChild
                size="icon-lg"
                className="fixed right-4 bottom-[calc(5.5rem+env(safe-area-inset-bottom))] z-30 size-14 rounded-full shadow-lg sm:hidden"
            >
                <Link to="/app/add" aria-label="Add puzzle">
                    <HugeiconsIcon icon={PlusSignIcon} size={26} />
                </Link>
            </Button>
        </section>
    )
}
