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

export type PuzzleTag = {
    id: string
    name: string
    color: string
}

export type PuzzleDetail = Puzzle & { tags: PuzzleTag[] }

export const puzzleQueryKey = (id: string) => ['puzzles', id] as const

export function fetchPuzzle(id: string): Promise<PuzzleDetail> {
    return apiRequest<PuzzleDetail>(`/puzzles/${encodeURIComponent(id)}`)
}

export function formatDuration(seconds: number) {
    if (seconds < 60) return `${seconds}s`
    const hours = Math.floor(seconds / 3600)
    const minutes = Math.floor((seconds % 3600) / 60)
    return hours > 0 ? `${hours}h ${minutes}m` : `${minutes}m`
}
