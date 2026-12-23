import { lazy, Suspense, useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { HugeiconsIcon } from '@hugeicons/react'
import { BarcodeScanIcon, Add01Icon } from '@hugeicons/core-free-icons'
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

const statusStyles: Record<Exclude<PuzzleStatus, 'all'>, string> = {
    owned: 'bg-primary/10 text-primary',
    in_progress: 'bg-secondary text-secondary-foreground',
    completed: 'bg-destructive/10 text-destructive',
}

const statusLabels: Record<Exclude<PuzzleStatus, 'all'>, string> = {
    owned: 'Owned',
    in_progress: 'In progress',
    completed: 'Completed',
}

function formatDuration(seconds: number) {
    const minutes = Math.floor(seconds / 60)
    const remaining = seconds % 60
    return `${minutes}m ${remaining}s`
}

export function LibraryPage() {
    const [statusFilter, setStatusFilter] = useState<PuzzleStatus>('all')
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

    const visiblePuzzles =
        statusFilter === 'all'
            ? puzzles
            : puzzles.filter((puzzle) => puzzle.status === statusFilter)

    const handleLookupResult = (barcode: string, result: BarcodeLookupResult | null) => {
        setShowScanner(false)
        navigate('/app/add', { state: { barcodeLookup: { barcode, result } } })
    }

    return (
        <section className="space-y-6">
            <div className="space-y-4">
                <div>
                    <p className="text-xs font-semibold uppercase tracking-[0.3em] text-muted-foreground">
                        Library
                    </p>
                    <h1 className="mt-1 text-2xl font-bold tracking-tight sm:text-3xl">
                        Your puzzle collection
                    </h1>
                    <p className="mt-1 text-sm text-muted-foreground sm:text-base">
                        {puzzles.length > 0
                            ? `${puzzles.length} ${puzzles.length === 1 ? 'puzzle' : 'puzzles'} in your vault`
                            : 'Add your first puzzle to start your vault.'}
                    </p>
                </div>

                {/* Filters scroll sideways on phones instead of wrapping into several rows. */}
                <div
                    role="group"
                    aria-label="Filter by status"
                    className="-mx-4 flex gap-2 overflow-x-auto px-4 pb-1 [scrollbar-width:none] sm:mx-0 sm:px-0 [&::-webkit-scrollbar]:hidden"
                >
                    {statusFilters.map((filter) => {
                        const active = statusFilter === filter.value
                        return (
                            <button
                                key={filter.value}
                                type="button"
                                aria-pressed={active}
                                onClick={() => setStatusFilter(filter.value)}
                                className={cn(
                                    'shrink-0 rounded-full border px-4 py-2 text-sm font-medium transition-colors',
                                    active
                                        ? 'border-primary bg-primary text-primary-foreground'
                                        : 'border-border bg-card text-foreground hover:bg-muted'
                                )}
                            >
                                {filter.label}
                            </button>
                        )
                    })}
                </div>

                <div className="grid grid-cols-2 gap-3 sm:flex sm:justify-end">
                    <Button
                        type="button"
                        variant="outline"
                        size="lg"
                        className="w-full sm:w-auto"
                        onClick={() => {
                            setScannedBarcode(null)
                            setShowScanner(true)
                        }}
                    >
                        <HugeiconsIcon icon={BarcodeScanIcon} size={18} />
                        Scan barcode
                    </Button>

                    <Button asChild size="lg" className="w-full sm:w-auto">
                        <Link to="/app/add">
                            <HugeiconsIcon icon={Add01Icon} size={18} />
                            Add puzzle
                        </Link>
                    </Button>
                </div>
            </div>

            {showScanner && (
                <Card className="space-y-4 p-4 sm:p-6">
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

            {isPending ? (
                <p role="status" className="py-16 text-center text-muted-foreground">
                    Loading your puzzles…
                </p>
            ) : isError && puzzles.length === 0 ? (
                <div role="alert" className="space-y-3 py-16 text-center">
                    <p className="text-destructive">
                        {error instanceof Error ? error.message : 'Unable to load your puzzles.'}
                    </p>
                    <Button variant="outline" onClick={() => void refetch()} disabled={isFetching}>
                        {isFetching ? 'Retrying…' : 'Retry'}
                    </Button>
                </div>
            ) : puzzles.length === 0 ? (
                <div className="space-y-3 rounded-3xl border border-dashed border-border py-16 text-center">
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
                        <p className="py-16 text-center text-muted-foreground">
                            No puzzles match this status.
                        </p>
                    ) : (
                        <ul className="grid list-none grid-cols-1 gap-4 p-0 sm:grid-cols-2 xl:grid-cols-3">
                            {visiblePuzzles.map((puzzle) => (
                                <li key={puzzle.id}>
                                    <button
                                        type="button"
                                        onClick={() => setSelectedPuzzle(puzzle)}
                                        className="group block w-full text-left"
                                    >
                                        <Card className="flex h-full flex-col overflow-hidden p-0 transition group-active:scale-[0.99] group-hover:border-primary/40">
                                            <div className="relative aspect-[4/3] w-full overflow-hidden bg-muted sm:aspect-[16/10]">
                                                <img
                                                    src={puzzle.image_url ?? placeholderImage}
                                                    alt=""
                                                    loading="lazy"
                                                    className="h-full w-full object-cover"
                                                />
                                                <span
                                                    className={cn(
                                                        'absolute top-3 right-3 rounded-full px-3 py-1 text-xs font-semibold shadow-sm',
                                                        statusStyles[puzzle.status]
                                                    )}
                                                >
                                                    {statusLabels[puzzle.status]}
                                                </span>
                                            </div>

                                            <div className="flex flex-1 flex-col gap-3 p-4">
                                                <div className="min-w-0">
                                                    {puzzle.brand && (
                                                        <p className="truncate text-xs font-semibold uppercase tracking-[0.2em] text-muted-foreground">
                                                            {puzzle.brand}
                                                        </p>
                                                    )}
                                                    <h2 className="line-clamp-2 text-lg font-semibold leading-snug">
                                                        {puzzle.title}
                                                    </h2>
                                                </div>

                                                <dl className="mt-auto grid grid-cols-3 gap-2 border-t border-border pt-3 text-sm">
                                                    <div>
                                                        <dt className="text-xs text-muted-foreground">
                                                            Pieces
                                                        </dt>
                                                        <dd className="font-semibold">
                                                            {puzzle.piece_count ?? '—'}
                                                        </dd>
                                                    </div>
                                                    <div>
                                                        <dt className="text-xs text-muted-foreground">
                                                            Missing
                                                        </dt>
                                                        <dd
                                                            className={cn(
                                                                'font-semibold',
                                                                puzzle.missing_pieces > 0 &&
                                                                    'text-destructive'
                                                            )}
                                                        >
                                                            {puzzle.missing_pieces}
                                                        </dd>
                                                    </div>
                                                    <div>
                                                        <dt className="text-xs text-muted-foreground">
                                                            Time
                                                        </dt>
                                                        <dd className="font-semibold">
                                                            {puzzle.total_seconds > 0
                                                                ? formatDuration(
                                                                      puzzle.total_seconds
                                                                  )
                                                                : '—'}
                                                        </dd>
                                                    </div>
                                                </dl>
                                            </div>
                                        </Card>
                                    </button>
                                </li>
                            ))}
                        </ul>
                    )}

                    {selectedPuzzle && (
                        <div className="fixed inset-0 z-50 flex items-end justify-center sm:items-center sm:p-4">
                            <div
                                className="absolute inset-0 bg-black/50"
                                onClick={() => setSelectedPuzzle(null)}
                            />

                            <div
                                role="dialog"
                                aria-modal="true"
                                aria-labelledby="puzzle-sheet-title"
                                className="relative z-10 max-h-[90dvh] w-full overflow-y-auto rounded-t-3xl bg-card p-5 pb-[calc(1.25rem+env(safe-area-inset-bottom))] shadow-xl sm:max-w-2xl sm:rounded-3xl sm:p-6"
                            >
                                <div className="mx-auto mb-3 h-1.5 w-12 rounded-full bg-muted sm:hidden" />

                                <button
                                    type="button"
                                    aria-label="Close"
                                    className="absolute top-4 right-4 flex size-9 items-center justify-center rounded-full bg-muted text-muted-foreground hover:text-foreground"
                                    onClick={() => setSelectedPuzzle(null)}
                                >
                                    ✕
                                </button>

                                <img
                                    src={selectedPuzzle.image_url ?? placeholderImage}
                                    alt=""
                                    className="mb-4 aspect-[4/3] w-full rounded-2xl object-cover sm:aspect-[16/9]"
                                />

                                {selectedPuzzle.brand && (
                                    <p className="text-xs font-semibold uppercase tracking-[0.2em] text-muted-foreground">
                                        {selectedPuzzle.brand}
                                    </p>
                                )}
                                <h2
                                    id="puzzle-sheet-title"
                                    className="mt-1 pr-10 text-xl font-bold leading-snug sm:text-2xl"
                                >
                                    {selectedPuzzle.title}
                                </h2>

                                <dl className="mt-5 grid grid-cols-2 gap-4 text-sm">
                                    <div>
                                        <dt className="text-muted-foreground">Pieces</dt>
                                        <dd className="font-semibold">
                                            {selectedPuzzle.piece_count ?? '—'}
                                        </dd>
                                    </div>
                                    <div>
                                        <dt className="text-muted-foreground">Missing</dt>
                                        <dd className="font-semibold">
                                            {selectedPuzzle.missing_pieces}
                                        </dd>
                                    </div>
                                    <div>
                                        <dt className="text-muted-foreground">Purchase price</dt>
                                        <dd className="font-semibold">
                                            {selectedPuzzle.purchase_price ?? '—'}
                                        </dd>
                                    </div>
                                    <div>
                                        <dt className="text-muted-foreground">Barcode</dt>
                                        <dd className="font-semibold break-all">
                                            {selectedPuzzle.barcode ?? '—'}
                                        </dd>
                                    </div>
                                </dl>

                                <div className="mt-6 flex justify-end">
                                    <Button asChild>
                                        <Link
                                            to={`/puzzles/${selectedPuzzle.id}`}
                                            onClick={() => setSelectedPuzzle(null)}
                                        >
                                            See details
                                        </Link>
                                    </Button>
                                </div>
                            </div>
                        </div>
                    )}
                </>
            )}
        </section>
    )
}

const placeholderSvg = `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns='http://www.w3.org/2000/svg' width='400' height='300' viewBox='0 0 400 300' preserveAspectRatio='none'>
  <defs>
    <linearGradient id='g' x1='0' x2='1'>
      <stop stop-color='#e6e9ef' offset='0'/>
      <stop stop-color='#f8fafc' offset='1'/>
    </linearGradient>
  </defs>
  <rect width='100%' height='100%' fill='url(#g)' />
  <g fill='#c7cdd6' font-family='Arial,Helvetica,sans-serif' font-size='20' text-anchor='middle'>
    <text x='50%' y='48%'>No image</text>
  </g>
</svg>`

const placeholderImage = 'data:image/svg+xml;utf8,' + encodeURIComponent(placeholderSvg)
