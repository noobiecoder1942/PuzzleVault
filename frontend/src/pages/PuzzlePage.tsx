import { useQuery } from '@tanstack/react-query'
import { HugeiconsIcon } from '@hugeicons/react'
import { ArrowLeft01Icon } from '@hugeicons/core-free-icons'
import { Link, useParams } from 'react-router-dom'

import { PuzzleTimer } from '@/components/puzzle-timer'
import { SessionHistory } from '@/components/session-history'
import { PuzzleCover, StatusChip } from '@/components/puzzle-ui'
import { Button } from '@/components/ui/button'
import { fetchPuzzle, formatDuration, puzzleQueryKey, type PuzzleDetail } from '@/lib/puzzles'

function formatPrice(price: number | null, currency: string | null) {
    if (price == null) return '—'
    if (!currency) return String(price)
    try {
        return new Intl.NumberFormat(undefined, { style: 'currency', currency }).format(price)
    } catch {
        return `${price} ${currency}`
    }
}

function formatDate(value: string | null) {
    if (!value) return '—'
    const date = new Date(value)
    return Number.isNaN(date.getTime())
        ? '—'
        : date.toLocaleDateString(undefined, { dateStyle: 'medium' })
}

function Fact({ value, label }: { value: string | number; label: string }) {
    return (
        <div className="rounded-2xl border border-border bg-card px-4 py-3.5">
            <p className="text-2xl font-semibold tracking-tight">{value}</p>
            <p className="text-sm text-muted-foreground">{label}</p>
        </div>
    )
}

function DetailRow({ label, children }: { label: string; children: React.ReactNode }) {
    return (
        <div className="flex items-start justify-between gap-6 py-3.5 first:pt-0 last:pb-0">
            <dt className="text-sm text-muted-foreground">{label}</dt>
            <dd className="min-w-0 text-right text-sm font-medium break-words">{children}</dd>
        </div>
    )
}

function PuzzleDetails({ puzzle }: { puzzle: PuzzleDetail }) {
    return (
        <div className="space-y-6">
            <div className="grid gap-6 lg:grid-cols-[1.1fr_1fr] lg:gap-10">
                <div className="aspect-4/3 overflow-hidden rounded-3xl border border-border">
                    <PuzzleCover puzzle={puzzle} />
                </div>

                <div className="flex flex-col gap-5">
                    <div>
                        {puzzle.brand && (
                            <p className="mb-1.5 text-xs font-semibold tracking-[0.14em] text-muted-foreground uppercase">
                                {puzzle.brand}
                            </p>
                        )}
                        <h1 className="text-3xl leading-tight font-bold tracking-tight md:text-4xl">
                            {puzzle.title}
                        </h1>
                        <div className="mt-3 flex flex-wrap items-center gap-2">
                            <StatusChip status={puzzle.status} />
                            {puzzle.tags.map((tag) => (
                                <span
                                    key={tag.id}
                                    className="inline-flex items-center gap-1.5 rounded-full border border-border bg-card px-2.5 py-1.5 text-xs leading-none font-medium"
                                >
                                    <span
                                        aria-hidden="true"
                                        className="size-2 rounded-full"
                                        style={{ backgroundColor: tag.color }}
                                    />
                                    {tag.name}
                                </span>
                            ))}
                        </div>
                    </div>

                    <div className="grid grid-cols-3 gap-3">
                        <Fact value={puzzle.piece_count?.toLocaleString() ?? '—'} label="Pieces" />
                        <Fact value={puzzle.missing_pieces} label="Missing" />
                        <Fact
                            value={
                                puzzle.total_seconds > 0
                                    ? formatDuration(puzzle.total_seconds)
                                    : '—'
                            }
                            label="Time solved"
                        />
                    </div>

                    <PuzzleTimer puzzleId={puzzle.id} />
                </div>
            </div>

            <div className="grid gap-6 lg:grid-cols-2">
                <section
                    aria-labelledby="puzzle-info"
                    className="rounded-3xl border border-border bg-card p-5 md:p-6"
                >
                    <h2 id="puzzle-info" className="mb-4 text-lg font-semibold">
                        Details
                    </h2>
                    <dl className="divide-y divide-border">
                        <DetailRow label="Purchase price">
                            {formatPrice(puzzle.purchase_price, puzzle.purchase_currency)}
                        </DetailRow>
                        <DetailRow label="Barcode">{puzzle.barcode ?? '—'}</DetailRow>
                        <DetailRow label="Added">{formatDate(puzzle.created_at)}</DetailRow>
                        {puzzle.completed_at && (
                            <DetailRow label="Completed">
                                {formatDate(puzzle.completed_at)}
                            </DetailRow>
                        )}
                        {puzzle.missing_pieces_notes && (
                            <DetailRow label="Missing piece notes">
                                {puzzle.missing_pieces_notes}
                            </DetailRow>
                        )}
                    </dl>
                </section>
                <SessionHistory puzzleId={puzzle.id} />
            </div>
        </div>
    )
}

export function PuzzlePage() {
    const { id } = useParams()
    const {
        data: puzzle,
        isPending,
        isError,
        error,
        isFetching,
        refetch,
    } = useQuery({
        queryKey: puzzleQueryKey(id ?? ''),
        queryFn: () => fetchPuzzle(id ?? ''),
        enabled: Boolean(id),
    })

    return (
        <section className="space-y-6">
            <Link
                to="/app"
                className="inline-flex min-h-11 items-center gap-1.5 text-sm font-medium text-muted-foreground transition-colors hover:text-foreground"
            >
                <HugeiconsIcon icon={ArrowLeft01Icon} size={18} />
                Back to library
            </Link>

            {!id ? (
                <p role="alert" className="py-10 text-center text-destructive">
                    Missing puzzle id.
                </p>
            ) : isPending ? (
                <p role="status" className="py-10 text-center text-muted-foreground">
                    Loading puzzle…
                </p>
            ) : isError ? (
                <div role="alert" className="space-y-3 py-10 text-center">
                    <p className="text-destructive">
                        {error instanceof Error ? error.message : 'Unable to load this puzzle.'}
                    </p>
                    <Button variant="outline" onClick={() => void refetch()} disabled={isFetching}>
                        {isFetching ? 'Retrying…' : 'Retry'}
                    </Button>
                </div>
            ) : (
                <PuzzleDetails puzzle={puzzle} />
            )}
        </section>
    )
}

export default PuzzlePage
