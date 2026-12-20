import { lazy, Suspense, useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { HugeiconsIcon } from '@hugeicons/react'
import { BarcodeScanIcon } from '@hugeicons/core-free-icons'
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
    in_progress: 'bg-secondary/10 text-secondary',
    completed: 'bg-destructive/10 text-destructive',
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
        <section className="space-y-8 pb-28">
            <div className="flex flex-col gap-4 rounded-3xl border border-border bg-card p-6 shadow-sm sm:flex-row sm:items-center sm:justify-between">
                <div>
                    <p className="text-sm uppercase tracking-[0.35em] text-muted-foreground">
                        Library
                    </p>
                    <h1 className="mt-2 text-3xl font-bold">Your puzzle collection</h1>
                    <p className="mt-2 max-w-2xl text-muted-foreground">
                        Browse puzzles by status and pick the next one to work on.
                    </p>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                    {statusFilters.map((filter) => (
                        <Button
                            key={filter.value}
                            variant={statusFilter === filter.value ? 'default' : 'outline'}
                            onClick={() => setStatusFilter(filter.value)}
                        >
                            {filter.label}
                        </Button>
                    ))}

                    <Button
                        type="button"
                        variant="outline"
                        onClick={() => {
                            setScannedBarcode(null)
                            setShowScanner(true)
                        }}
                    >
                        <HugeiconsIcon icon={BarcodeScanIcon} size={16} />
                        Scan barcode
                    </Button>

                    <Button asChild variant="secondary">
                        <Link to="/app/add">Add puzzle</Link>
                    </Button>
                </div>
            </div>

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
                            No puzzles match this status.
                        </p>
                    ) : (
                        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
                            {visiblePuzzles.map((puzzle) => (
                                <Card
                                    key={puzzle.id}
                                    className="space-y-4 cursor-pointer"
                                    onClick={() => setSelectedPuzzle(puzzle)}
                                >
                                    <div className="flex items-start gap-4">
                                        <div className="shrink-0">
                                            <img
                                                src={puzzle.image_url ?? placeholderImage}
                                                alt={puzzle.title}
                                                className="h-28 w-40 rounded-md object-cover"
                                            />
                                        </div>

                                        <div className="flex-1">
                                            <p className="text-sm uppercase tracking-[0.35em] text-muted-foreground">
                                                {puzzle.brand}
                                            </p>
                                            <h2 className="mt-2 text-xl font-semibold">
                                                {puzzle.title}
                                            </h2>
                                            <div className="mt-3 grid gap-3 text-sm text-muted-foreground sm:grid-cols-3">
                                                <div>
                                                    <p className="font-medium text-foreground">
                                                        {puzzle.piece_count ?? '—'}
                                                    </p>
                                                    <p>Pieces</p>
                                                </div>
                                                <div>
                                                    <p className="font-medium text-foreground">
                                                        {puzzle.missing_pieces}
                                                    </p>
                                                    <p>Missing</p>
                                                </div>
                                                <div>
                                                    <p className="font-medium text-foreground">
                                                        {puzzle.total_seconds > 0
                                                            ? formatDuration(puzzle.total_seconds)
                                                            : '—'}
                                                    </p>
                                                    <p>Time</p>
                                                </div>
                                            </div>
                                        </div>

                                        <div className="ml-2 flex items-start">
                                            <span
                                                className={cn(
                                                    'rounded-full px-3 py-1 text-xs font-semibold',
                                                    statusStyles[puzzle.status]
                                                )}
                                            >
                                                {puzzle.status.replace('_', ' ')}
                                            </span>
                                        </div>
                                    </div>
                                </Card>
                            ))}
                        </div>
                    )}

                    {selectedPuzzle && (
                        <div className="fixed inset-0 z-50 flex items-center justify-center">
                            <div
                                className="absolute inset-0 bg-black/50"
                                onClick={() => setSelectedPuzzle(null)}
                            />

                            <div className="relative z-10 mx-4 w-full max-w-3xl rounded-lg bg-card p-6">
                                <button
                                    className="absolute right-4 top-4 text-muted-foreground"
                                    onClick={() => setSelectedPuzzle(null)}
                                >
                                    ✕
                                </button>

                                <img
                                    src={selectedPuzzle.image_url ?? placeholderImage}
                                    alt={selectedPuzzle.title}
                                    className="mb-4 h-64 w-full rounded-md object-cover"
                                />

                                <h2 className="text-2xl font-semibold">{selectedPuzzle.title}</h2>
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
