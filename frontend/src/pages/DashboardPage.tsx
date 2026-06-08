import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Button } from '@/components/ui/button'
import { supabase } from '@/lib/supabase'

export function DashboardPage() {
    const navigate = useNavigate()
    const [signingOut, setSigningOut] = useState(false)

    const handleSignOut = async () => {
        setSigningOut(true)
        await supabase.auth.signOut()
        navigate('/', { replace: true })
    }

    return (
        <main className="bg-background text-foreground px-0 py-4 sm:px-6 sm:py-8">
            <div className="mx-auto max-w-4xl rounded-3xl border bg-card p-10 shadow-lg shadow-slate-900/10">
                <div className="flex flex-col gap-6 sm:flex-row sm:items-start sm:justify-between">
                    <div>
                        <p className="text-sm uppercase tracking-[0.3em] text-muted-foreground">
                            PuzzleVault
                        </p>
                        <h1 className="text-3xl font-bold">Welcome to your vault</h1>
                        <p className="mt-3 max-w-2xl text-muted-foreground">
                            This is a placeholder dashboard. The real app UI is coming soon.
                        </p>
                    </div>
                    <div className="flex items-center gap-3">
                        <Button variant="secondary" onClick={handleSignOut} disabled={signingOut}>
                            {signingOut ? 'Signing out…' : 'Sign out'}
                        </Button>
                    </div>
                </div>

                <div className="mt-10 grid gap-6 md:grid-cols-2">
                    <div className="rounded-3xl border border-slate-800 bg-background p-6">
                        <p className="text-sm uppercase tracking-[0.3em] text-muted-foreground">
                            Status
                        </p>
                        <p className="mt-3 text-base text-foreground">
                            Your session is active and your vault is ready.
                        </p>
                    </div>

                    <div className="rounded-3xl border border-slate-800 bg-background p-6">
                        <p className="text-sm uppercase tracking-[0.3em] text-muted-foreground">
                            Next step
                        </p>
                        <p className="mt-3 text-base text-foreground">
                            Replace this placeholder with your dashboard components when ready.
                        </p>
                    </div>
                </div>
            </div>
        </main>
    )
}
