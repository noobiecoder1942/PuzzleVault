export type BarcodeLookupResult = {
    title?: string | null
    brand?: string | null
    piece_count?: number | null
    image_url?: string | null
}

export type BarcodeLookupPrefill = {
    barcode: string
    result: BarcodeLookupResult | null
}

export type AddPuzzleRouteState = {
    barcodeLookup?: BarcodeLookupPrefill
}

export function hasBarcodeLookupDetails(result: BarcodeLookupResult | null): boolean {
    if (!result) {
        return false
    }

    return Boolean(
        result.title?.trim() ||
        result.brand?.trim() ||
        result.piece_count != null ||
        result.image_url?.trim()
    )
}
