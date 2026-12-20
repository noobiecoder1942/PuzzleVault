import { apiRequest } from '@/lib/api'

export type PuzzleStatus = 'owned' | 'in_progress' | 'completed'

export type Puzzle = {
    id: string
    title: string
    brand: string | null
    status: PuzzleStatus
    piece_count: number | null
    missing_pieces: number
    missing_pieces_notes: string | null
    purchase_price: number | null
    purchase_currency: string | null
    barcode: string | null
    image_url: string | null
    total_seconds: number
    completed_at: string | null
    created_at: string
}

export const puzzlesQueryKey = ['puzzles'] as const

export function fetchPuzzles(): Promise<Puzzle[]> {
    return apiRequest<Puzzle[]>('/puzzles')
}
