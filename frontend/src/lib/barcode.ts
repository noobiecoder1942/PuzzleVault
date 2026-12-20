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
