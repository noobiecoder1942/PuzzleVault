import { useState, type SubmitEvent } from 'react'
import { Link } from 'react-router-dom'
import { Button } from '@/components/ui/button'
import { supabase } from '@/lib/supabase'

export function SignInPage() {
    const [email, setEmail] = useState('')
    const [status, setStatus] = useState<'idle' | 'sending' | 'success' | 'error'>('idle')
    const [message, setMessage] = useState('')

    const handleSubmit = async (event: SubmitEvent<HTMLFormElement>) => {
        event.preventDefault()
        setStatus('sending')
        setMessage('')

        const { error } = await supabase.auth.signInWithOtp({
            email,
            options: {
                emailRedirectTo: `${window.location.origin}/auth/callback`,
            },
        })

        if (error) {
            setStatus('error')
            setMessage(error.message)
            return
        }

        setStatus('success')
        setMessage('Check your inbox for a magic link to sign in.')
    }

    const handleGoogleSignIn = async () => {
        setStatus('sending')
        setMessage('')

        const { error } = await supabase.auth.signInWithOAuth({
            provider: 'google',
            options: {
                redirectTo: `${window.location.origin}/auth/callback`,
            },
        })

        if (error) {
            setStatus('error')
            setMessage(error.message)
            return
        }

        setStatus('success')
        setMessage('Redirecting to Google sign-in…')
    }

    return (
        <main className="min-h-screen bg-background text-foreground px-6 py-12">
            <div className="mx-auto max-w-md rounded-3xl border bg-card p-10 shadow-lg shadow-slate-900/10">
                <div className="space-y-3 text-center">
                    <p className="text-sm uppercase tracking-[0.3em] text-muted-foreground">
                        PuzzleVault
                    </p>
                    <h1 className="text-3xl font-bold">Sign in to PuzzleVault</h1>
                    <p className="text-sm text-muted-foreground">
                        Use email magic links or Google to access your vault.
                    </p>
                </div>

                <form className="mt-10 space-y-6" onSubmit={handleSubmit}>
                    <label className="block text-sm font-medium text-foreground">
                        Email address
                        <input
                            type="email"
                            required
                            value={email}
                            onChange={(event) => setEmail(event.target.value)}
                            className="mt-2 w-full rounded-3xl border border-input bg-input px-4 py-3 text-foreground outline-none focus:border-primary focus:ring-2 focus:ring-primary/20"
                            placeholder="you@example.com"
                        />
                    </label>

                    <Button type="submit" className="w-full" disabled={status === 'sending'}>
                        {status === 'sending' ? 'Sending magic link…' : 'Send magic link'}
                    </Button>

                    <Button
                        type="button"
                        variant="secondary"
                        className="w-full"
                        onClick={handleGoogleSignIn}
                        disabled={status === 'sending'}
                    >
                        {status === 'sending' ? 'Opening Google…' : 'Continue with Google'}
                    </Button>

                    {message ? (
                        <p
                            className={`rounded-2xl px-4 py-3 text-sm ${status === 'error' ? 'bg-rose-500/10 text-rose-300' : 'bg-slate-800 text-slate-100'}`}
                        >
                            {message}
                        </p>
                    ) : null}
                </form>

                <div className="mt-6 text-center text-sm text-muted-foreground">
                    <p>
                        Not ready yet?{' '}
                        <Link to="/" className="text-primary underline-offset-4 hover:underline">
                            Check out features
                        </Link>
                    </p>
                </div>
            </div>
        </main>
    )
}
