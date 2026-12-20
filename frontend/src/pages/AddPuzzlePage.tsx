import { lazy, Suspense, useState, type FormEvent } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import { HugeiconsIcon } from '@hugeicons/react'
import { BarcodeScanIcon, Search01Icon } from '@hugeicons/core-free-icons'
import { Link, useLocation, useNavigate } from 'react-router-dom'

import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { apiRequest } from '@/lib/api'
import {
    hasBarcodeLookupDetails,
    type AddPuzzleRouteState,
    type BarcodeLookupResult,
} from '@/lib/barcode'
import { puzzlesQueryKey } from '@/lib/puzzles'

const BarcodeScanner = lazy(() =>
    import('@/components/barcode-scanner').then((module) => ({ default: module.BarcodeScanner }))
)

const currencies = ['NOK', 'USD', 'EUR', 'INR']
const statuses = [
    { value: 'owned', label: 'Owned' },
    { value: 'in_progress', label: 'In progress' },
    { value: 'completed', label: 'Completed' },
] as const

type Status = (typeof statuses)[number]['value']

type FormState = {
    title: string
    brand: string
    status: Status
    pieceCount: string
    missingPieces: string
    missingPiecesNotes: string
    purchasePrice: string
    purchaseCurrency: string
    barcode: string
    imageUrl: string
}

const initialState: FormState = {
    title: '',
    brand: '',
    status: 'owned',
    pieceCount: '',
    missingPieces: '0',
    missingPiecesNotes: '',
    purchasePrice: '',
    purchaseCurrency: 'NOK',
    barcode: '',
    imageUrl: '',
}

export function AddPuzzlePage() {
    const location = useLocation()
    const initialBarcodeLookup = (location.state as AddPuzzleRouteState | null)?.barcodeLookup
    const [barcodeLookup, setBarcodeLookup] = useState(initialBarcodeLookup)
    const [showScanner, setShowScanner] = useState(false)
    const showManualEntryFallback = Boolean(
        barcodeLookup && !hasBarcodeLookupDetails(barcodeLookup.result)
    )
    const [form, setForm] = useState<FormState>(() => ({
        ...initialState,
        ...(initialBarcodeLookup
            ? {
                  barcode: initialBarcodeLookup.barcode,
                  title: initialBarcodeLookup.result?.title ?? '',
                  brand: initialBarcodeLookup.result?.brand ?? '',
                  pieceCount:
                      initialBarcodeLookup.result?.piece_count == null
                          ? ''
                          : String(initialBarcodeLookup.result.piece_count),
                  imageUrl: initialBarcodeLookup.result?.image_url ?? '',
              }
            : {}),
    }))
    const [loading, setLoading] = useState(false)
    const [error, setError] = useState<string | null>(null)
    const [lookupLoading, setLookupLoading] = useState(false)
    const [lookupError, setLookupError] = useState<string | null>(null)
    const [lookupMessage, setLookupMessage] = useState<string | null>(null)
    const navigate = useNavigate()
    const queryClient = useQueryClient()

    const handleChange = (field: keyof FormState, value: string) => {
        setForm((current) => ({ ...current, [field]: value }))
        if (error) {
            setError(null)
        }
        if (field === 'barcode') {
            setBarcodeLookup(undefined)
            setLookupError(null)
            setLookupMessage(null)
        }
    }

    const handleBarcodeDetected = (barcode: string) => {
        setBarcodeLookup(undefined)
        setLookupError(null)
        setLookupMessage(null)
        setForm((current) => ({ ...current, barcode }))
    }

    const handleBarcodeLookupResult = (barcode: string, result: BarcodeLookupResult | null) => {
        setBarcodeLookup({ barcode, result })
        setForm((current) => ({
            ...current,
            barcode,
            title: result?.title?.trim() ? result.title : current.title,
            brand: result?.brand?.trim() ? result.brand : current.brand,
            pieceCount:
                result?.piece_count == null ? current.pieceCount : String(result.piece_count),
            imageUrl: result?.image_url?.trim() ? result.image_url : current.imageUrl,
        }))
        setShowScanner(false)
    }

    const handleManualBarcodeLookup = async () => {
        const barcode = form.barcode.trim()
        if (!barcode) {
            return
        }

        setLookupLoading(true)
        setLookupError(null)
        setLookupMessage(null)
        setBarcodeLookup(undefined)

        try {
            const result = await apiRequest<BarcodeLookupResult | null>('/barcode/lookup', {
                method: 'POST',
                body: JSON.stringify({ barcode }),
            })
            handleBarcodeLookupResult(barcode, result)
            if (hasBarcodeLookupDetails(result)) {
                setLookupMessage('Product details found. Review the fields before saving.')
            }
        } catch (lookupRequestError) {
            setLookupError(
                lookupRequestError instanceof Error
                    ? lookupRequestError.message
                    : 'Barcode lookup failed. Please try again.'
            )
        } finally {
            setLookupLoading(false)
        }
    }

    const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
        event.preventDefault()
        setLoading(true)
        setError(null)

        try {
            const payload = {
                title: form.title,
                brand: form.brand || undefined,
                status: form.status,
                piece_count: form.pieceCount ? Number(form.pieceCount) : undefined,
                missing_pieces: form.missingPieces ? Number(form.missingPieces) : undefined,
                missing_pieces_notes: form.missingPiecesNotes || undefined,
                purchase_price: form.purchasePrice ? Number(form.purchasePrice) : undefined,
                purchase_currency: form.purchaseCurrency || undefined,
                barcode: form.barcode || undefined,
                image_url: form.imageUrl || undefined,
            }

            await apiRequest('/puzzles', {
                method: 'POST',
                body: JSON.stringify(payload),
            })

            await queryClient.invalidateQueries({ queryKey: puzzlesQueryKey })
            navigate('/app')
        } catch (requestError) {
            setError(
                requestError instanceof Error
                    ? requestError.message
                    : 'Failed to create puzzle. Please try again.'
            )
        } finally {
            setLoading(false)
        }
    }

    return (
        <section className="space-y-6 pb-28">
            <Card>
                <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
                    <div>
                        <p className="text-sm uppercase tracking-[0.35em] text-muted-foreground">
                            Add puzzle
                        </p>
                        <h1 className="mt-2 text-3xl font-bold">Manual puzzle entry</h1>
                        <p className="mt-2 max-w-2xl text-muted-foreground">
                            Enter a new puzzle into your collection.
                        </p>
                    </div>

                    <div className="flex gap-2">
                        <Button
                            type="button"
                            variant="secondary"
                            onClick={() => setShowScanner(true)}
                        >
                            <HugeiconsIcon icon={BarcodeScanIcon} size={16} />
                            Scan barcode
                        </Button>
                        <Button asChild variant="outline">
                            <Link to="/app">Cancel</Link>
                        </Button>
                    </div>
                </div>

                {showScanner && (
                    <div className="mt-6 border-t border-border pt-6">
                        <Suspense
                            fallback={
                                <p role="status" className="text-sm text-muted-foreground">
                                    Loading scanner…
                                </p>
                            }
                        >
                            <BarcodeScanner
                                onDetected={handleBarcodeDetected}
                                onLookupResult={handleBarcodeLookupResult}
                                onClose={() => setShowScanner(false)}
                            />
                        </Suspense>
                    </div>
                )}

                {error && (
                    <div className="mt-6 rounded-3xl border border-destructive/30 bg-destructive/10 p-4 text-sm text-destructive">
                        {error}
                    </div>
                )}
                {lookupError && (
                    <div
                        role="alert"
                        className="mt-6 rounded-3xl border border-destructive/30 bg-destructive/10 p-4 text-sm text-destructive"
                    >
                        {lookupError}
                    </div>
                )}
                {lookupMessage && (
                    <p role="status" className="mt-6 text-sm text-primary">
                        {lookupMessage}
                    </p>
                )}
                {showManualEntryFallback && (
                    <div
                        role="status"
                        className="mt-6 rounded-3xl border border-secondary/30 bg-secondary/10 p-4 text-sm text-secondary-foreground"
                    >
                        No puzzle details were found. The barcode has been retained; enter the
                        remaining details manually.
                    </div>
                )}
                <form className="mt-6 space-y-6" onSubmit={handleSubmit}>
                    <div className="grid gap-4 md:grid-cols-2">
                        <label className="space-y-2 text-sm">
                            <span className="font-medium text-foreground">Title</span>
                            <input
                                className="w-full rounded-3xl border border-border bg-background px-4 py-3 text-foreground outline-none transition focus:border-primary focus:ring-2 focus:ring-primary/10"
                                value={form.title}
                                onChange={(event) => handleChange('title', event.target.value)}
                                placeholder="e.g. Alpine Lodge"
                                required
                            />
                        </label>

                        <label className="space-y-2 text-sm">
                            <span className="font-medium text-foreground">Brand</span>
                            <input
                                className="w-full rounded-3xl border border-border bg-background px-4 py-3 text-foreground outline-none transition focus:border-primary focus:ring-2 focus:ring-primary/10"
                                value={form.brand}
                                onChange={(event) => handleChange('brand', event.target.value)}
                                placeholder="e.g. Puzzle Palace"
                            />
                        </label>
                    </div>

                    <div className="grid gap-4 md:grid-cols-2">
                        <label className="space-y-2 text-sm">
                            <span className="font-medium text-foreground">Status</span>
                            <select
                                className="w-full rounded-3xl border border-border bg-background px-4 py-3 text-foreground outline-none transition focus:border-primary focus:ring-2 focus:ring-primary/10"
                                value={form.status}
                                onChange={(event) => handleChange('status', event.target.value)}
                            >
                                {statuses.map((item) => (
                                    <option key={item.value} value={item.value}>
                                        {item.label}
                                    </option>
                                ))}
                            </select>
                        </label>

                        <label className="space-y-2 text-sm">
                            <span className="font-medium text-foreground">Piece count</span>
                            <input
                                type="number"
                                min="0"
                                className="w-full rounded-3xl border border-border bg-background px-4 py-3 text-foreground outline-none transition focus:border-primary focus:ring-2 focus:ring-primary/10"
                                value={form.pieceCount}
                                onChange={(event) => handleChange('pieceCount', event.target.value)}
                                placeholder="1000"
                            />
                        </label>
                    </div>

                    <div className="grid gap-4 md:grid-cols-2">
                        <label className="space-y-2 text-sm">
                            <span className="font-medium text-foreground">Missing pieces</span>
                            <input
                                type="number"
                                min="0"
                                className="w-full rounded-3xl border border-border bg-background px-4 py-3 text-foreground outline-none transition focus:border-primary focus:ring-2 focus:ring-primary/10"
                                value={form.missingPieces}
                                onChange={(event) =>
                                    handleChange('missingPieces', event.target.value)
                                }
                            />
                        </label>

                        <label className="space-y-2 text-sm">
                            <span className="font-medium text-foreground">Purchase price</span>
                            <div className="flex gap-3">
                                <input
                                    type="number"
                                    min="0"
                                    step="0.01"
                                    className="w-full rounded-3xl border border-border bg-background px-4 py-3 text-foreground outline-none transition focus:border-primary focus:ring-2 focus:ring-primary/10"
                                    value={form.purchasePrice}
                                    onChange={(event) =>
                                        handleChange('purchasePrice', event.target.value)
                                    }
                                    placeholder="299.99"
                                />
                                <select
                                    className="w-32 rounded-3xl border border-border bg-background px-4 py-3 text-foreground outline-none transition focus:border-primary focus:ring-2 focus:ring-primary/10"
                                    value={form.purchaseCurrency}
                                    onChange={(event) =>
                                        handleChange('purchaseCurrency', event.target.value)
                                    }
                                >
                                    {currencies.map((currency) => (
                                        <option key={currency} value={currency}>
                                            {currency}
                                        </option>
                                    ))}
                                </select>
                            </div>
                        </label>
                    </div>

                    <div className="grid gap-4 md:grid-cols-2">
                        <div className="flex items-end gap-2">
                            <label className="min-w-0 flex-1 space-y-2 text-sm">
                                <span className="font-medium text-foreground">Barcode</span>
                                <input
                                    className="w-full rounded-3xl border border-border bg-background px-4 py-3 text-foreground outline-none transition focus:border-primary focus:ring-2 focus:ring-primary/10"
                                    value={form.barcode}
                                    onChange={(event) =>
                                        handleChange('barcode', event.target.value)
                                    }
                                    placeholder="e.g. 123456789012"
                                />
                            </label>
                            <Button
                                type="button"
                                variant="outline"
                                onClick={() => void handleManualBarcodeLookup()}
                                disabled={!form.barcode.trim() || lookupLoading}
                            >
                                <HugeiconsIcon icon={Search01Icon} size={16} />
                                {lookupLoading ? 'Looking up…' : 'Look up'}
                            </Button>
                        </div>

                        <label className="space-y-2 text-sm">
                            <span className="font-medium text-foreground">Image URL</span>
                            <input
                                className="w-full rounded-3xl border border-border bg-background px-4 py-3 text-foreground outline-none transition focus:border-primary focus:ring-2 focus:ring-primary/10"
                                value={form.imageUrl}
                                onChange={(event) => handleChange('imageUrl', event.target.value)}
                                placeholder="https://..."
                            />
                        </label>
                    </div>

                    <label className="space-y-2 text-sm">
                        <span className="font-medium text-foreground">Missing pieces notes</span>
                        <textarea
                            className="min-h-28 w-full resize-none rounded-3xl border border-border bg-background px-4 py-3 text-foreground outline-none transition focus:border-primary focus:ring-2 focus:ring-primary/10"
                            value={form.missingPiecesNotes}
                            onChange={(event) =>
                                handleChange('missingPiecesNotes', event.target.value)
                            }
                            placeholder="Add notes for missing pieces or condition."
                        />
                    </label>

                    <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                        <p className="text-sm text-muted-foreground">
                            This form submits to the backend API and will create a new puzzle for
                            your account.
                        </p>
                        <Button type="submit" disabled={loading}>
                            {loading ? 'Adding…' : 'Add puzzle'}
                        </Button>
                    </div>
                </form>
            </Card>
        </section>
    )
}
