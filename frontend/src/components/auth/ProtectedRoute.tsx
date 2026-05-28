import { useEffect, useState, type ReactNode } from 'react'
import { Navigate } from 'react-router-dom'
import { supabase } from '@/lib/supabase'
import type { Session } from '@supabase/supabase-js'

export function ProtectedRoute({ children }: { children: ReactNode }) {
    const [session, setSession] = useState<Session | null>(null)
    const [initialized, setInitialized] = useState(false)

    useEffect(() => {
        let mounted = true

        const { data: listener } = supabase.auth.onAuthStateChange(
            (event, payload: Session | null) => {
                if (!mounted) {
                    return
                }

                if (
                    event === 'INITIAL_SESSION' ||
                    event === 'SIGNED_IN' ||
                    event === 'TOKEN_REFRESHED'
                ) {
                    setSession(payload)
                    setInitialized(true)
                    return
                }

                if (event === 'SIGNED_OUT') {
                    setSession(null)
                    setInitialized(true)
                }
            }
        )

        supabase.auth.getSession().then(({ data }) => {
            if (!mounted) {
                return
            }
            setSession(data.session)
            setInitialized(true)
        })

        return () => {
            mounted = false
            listener.subscription.unsubscribe()
        }
    }, [])

    if (!initialized) {
        return (
            <div className="min-h-screen bg-background text-foreground flex items-center justify-center">
                <p className="rounded-3xl border border-muted p-6 text-base">
                    Checking authentication…
                </p>
            </div>
        )
    }

    if (!session) {
        return <Navigate to="/sign-in" replace />
    }

    return children
}
