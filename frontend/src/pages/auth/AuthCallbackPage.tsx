import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { supabase } from '@/lib/supabase'

export function AuthCallbackPage() {
    const navigate = useNavigate()
    const [message, setMessage] = useState('Completing sign in...')
    const [showLoginAction, setShowLoginAction] = useState(false)

    useEffect(() => {
        let mounted = true
        let unsubscribe: (() => void) | undefined

        const checkSession = async () => {
            const { data: listener } = supabase.auth.onAuthStateChange((_, session) => {
                if (!mounted) {
                    return
                }

                if (session) {
                    unsubscribe?.()
                    navigate('/app', { replace: true })
                }
            })
            unsubscribe = () => listener.subscription.unsubscribe()

            const initialSession = await supabase.auth.getSession()
            if (!mounted) {
                return
            }

            if (initialSession.error) {
                setMessage(initialSession.error.message)
                setShowLoginAction(true)
                return
            }

            if (initialSession.data.session) {
                navigate('/app', { replace: true })
                return
            }

            if (typeof supabase.auth.initialize === 'function') {
                const initResult = await supabase.auth.initialize()
                if (!mounted) {
                    return
                }
                if (initResult.error) {
                    setMessage(initResult.error.message)
                    setShowLoginAction(true)
                    return
                }

                const postInitSession = await supabase.auth.getSession()
                if (!mounted) {
                    return
                }
                if (postInitSession.data.session) {
                    navigate('/app', { replace: true })
                    return
                }
            }

            const hasRedirectPayload =
                window.location.hash.length > 0 || window.location.search.length > 0

            if (!hasRedirectPayload) {
                setMessage('No auth callback detected. This page expects a Supabase auth redirect.')
                setShowLoginAction(true)
                return
            }

            setMessage(
                'Auth callback payload detected. Waiting for Supabase to finish authentication...'
            )
            setShowLoginAction(false)
        }

        checkSession()

        return () => {
            mounted = false
            unsubscribe?.()
        }
    }, [navigate])

    return (
        <main className="min-h-screen bg-background text-foreground px-6 py-12">
            <div className="mx-auto max-w-xl rounded-3xl border bg-card p-10 shadow-lg shadow-slate-900/10">
                <div className="space-y-4 text-center">
                    <p className="text-sm uppercase tracking-[0.3em] text-muted-foreground">
                        PuzzleVault
                    </p>
                    <h1 className="text-3xl font-bold">Authenticating</h1>
                    <p className="text-sm text-muted-foreground">{message}</p>
                </div>
                {showLoginAction ? (
                    <div className="mt-6 rounded-3xl border border-muted p-6 text-center text-sm text-muted-foreground">
                        <p className="mb-4">
                            If you reached this page by mistake, return to login and try again.
                        </p>
                        <button
                            type="button"
                            onClick={() => navigate('/sign-in')}
                            className="inline-flex rounded-full bg-primary px-5 py-3 text-sm font-semibold text-card shadow-sm hover:bg-primary/90"
                        >
                            Return to login
                        </button>
                    </div>
                ) : null}
            </div>
        </main>
    )
}
