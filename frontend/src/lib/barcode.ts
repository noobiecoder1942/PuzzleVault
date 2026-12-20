export type BarcodeLookupResult = {
    title?: string | null
    brand?: string | null
    piece_count?: number | null
    image_url?: string | null
}

export type BarcodeProvider = 'upcitemdb' | 'barcode_spider' | 'open_food_facts'

export type ProfileSettings = {
    id: string
    display_name: string | null
    preferred_currency: 'USD' | 'INR' | 'NOK' | 'EUR'
    barcode_providers: BarcodeProvider[]
    barcode_spider_available: boolean
}

export const profileQueryKey = ['profile'] as const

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
