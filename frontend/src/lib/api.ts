import { env } from '@/lib/env'
import { supabase } from '@/lib/supabase'

export async function apiRequest<T>(path: string, init: RequestInit = {}): Promise<T> {
    const {
        data: { session },
        error: sessionError,
    } = await supabase.auth.getSession()

    if (sessionError || !session?.access_token) {
        throw new Error('Unable to authenticate. Please sign in again.')
    }

    const headers = new Headers(init.headers)
    headers.set('Authorization', `Bearer ${session.access_token}`)
    if (init.body && !headers.has('Content-Type')) {
        headers.set('Content-Type', 'application/json')
    }

    const response = await fetch(`${env.apiUrl}${path}`, { ...init, headers })
    const result = await response.json().catch(() => null)

    if (!response.ok) {
        const detail = typeof result?.detail === 'string' ? result.detail : null
        throw new Error(detail || 'Request failed. Please try again.')
    }

    return result as T
}
