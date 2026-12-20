import { NavLink, Outlet } from 'react-router-dom'

import { cn } from '@/lib/utils'

const navItems = [
    { label: 'Library', to: '/app', icon: '🧩' },
    { label: 'Wishlist', to: '/app/wishlist', icon: '🛒' },
    { label: 'Tags', to: '/app/tags', icon: '🏷️' },
    { label: 'Profile', to: '/app/profile', icon: '👤' },
]

export function AppShell() {
    return (
        <div className="min-h-screen bg-background text-foreground">
            <div className="mx-auto flex min-h-[calc(100vh-5rem)] max-w-6xl flex-col px-4 pt-6 sm:px-6 lg:px-8">
                <div className="mb-6 flex items-center justify-between gap-4 rounded-3xl border border-border bg-card p-5 shadow-sm shadow-slate-900/5">
                    <div>
                        <p className="text-sm uppercase tracking-[0.35em] text-muted-foreground">
                            PuzzleVault
                        </p>
                        <h1 className="mt-2 text-3xl font-bold tracking-tight text-foreground">
                            Your collection shell
                        </h1>
                    </div>
                    <div className="hidden items-center gap-3 md:flex">
                        {navItems.map((item) => (
                            <NavLink
                                key={item.to}
                                to={item.to}
                                className={({ isActive }) =>
                                    cn(
                                        'rounded-2xl border px-4 py-2 text-sm transition',
                                        isActive
                                            ? 'border-primary bg-primary/10 text-primary'
                                            : 'border-border bg-background text-foreground hover:border-primary/50 hover:bg-primary/5'
                                    )
                                }
                            >
                                {item.label}
                            </NavLink>
                        ))}
                    </div>
                </div>

                <div className="flex-1">
                    <Outlet />
                </div>
            </div>

            <nav className="fixed inset-x-0 bottom-0 border-t border-border bg-card/95 backdrop-blur-xl md:hidden">
                <div className="mx-auto flex max-w-6xl justify-between px-4 py-3">
                    {navItems.map((item) => (
                        <NavLink
                            key={item.to}
                            to={item.to}
                            className={({ isActive }) =>
                                cn(
                                    'flex flex-col items-center gap-1 rounded-3xl px-3 py-2 text-xs font-medium transition',
                                    isActive
                                        ? 'text-primary'
                                        : 'text-muted-foreground hover:text-foreground'
                                )
                            }
                        >
                            <span>{item.icon}</span>
                            <span>{item.label}</span>
                        </NavLink>
                    ))}
                </div>
            </nav>

            <div className="h-20 md:hidden" />
        </div>
    )
}
