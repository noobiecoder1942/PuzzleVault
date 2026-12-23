import { NavLink, Outlet } from 'react-router-dom'
import { HugeiconsIcon, type IconSvgElement } from '@hugeicons/react'
import {
    Home01Icon,
    ShoppingCart01Icon,
    Tag01Icon,
    UserCircleIcon,
} from '@hugeicons/core-free-icons'

import { cn } from '@/lib/utils'

const navItems: { label: string; to: string; end?: boolean; icon: IconSvgElement }[] = [
    { label: 'Library', to: '/app', end: true, icon: Home01Icon },
    { label: 'Wishlist', to: '/app/wishlist', icon: ShoppingCart01Icon },
    { label: 'Tags', to: '/app/tags', icon: Tag01Icon },
    { label: 'Profile', to: '/app/profile', icon: UserCircleIcon },
]

export function AppShell() {
    return (
        <div className="min-h-dvh bg-background text-foreground">
            <header className="sticky top-0 z-30 border-b border-border bg-background/90 pt-[env(safe-area-inset-top)] backdrop-blur-xl">
                <div className="mx-auto flex h-14 max-w-6xl items-center justify-between gap-4 px-4 sm:px-6 lg:px-8">
                    <p className="text-lg font-bold tracking-tight">PuzzleVault</p>

                    <nav aria-label="Main" className="hidden items-center gap-2 md:flex">
                        {navItems.map((item) => (
                            <NavLink
                                key={item.to}
                                to={item.to}
                                end={item.end}
                                className={({ isActive }) =>
                                    cn(
                                        'rounded-full px-4 py-2 text-sm font-medium transition',
                                        isActive
                                            ? 'bg-primary text-primary-foreground'
                                            : 'text-muted-foreground hover:bg-muted hover:text-foreground'
                                    )
                                }
                            >
                                {item.label}
                            </NavLink>
                        ))}
                    </nav>
                </div>
            </header>

            <main className="mx-auto max-w-6xl px-4 pt-6 pb-28 sm:px-6 md:pb-12 lg:px-8">
                <Outlet />
            </main>

            <nav
                aria-label="Main"
                className="fixed inset-x-0 bottom-0 z-30 border-t border-border bg-card/95 pb-[env(safe-area-inset-bottom)] backdrop-blur-xl md:hidden"
            >
                <div className="mx-auto grid max-w-md grid-cols-4 px-2 pt-1">
                    {navItems.map((item) => (
                        <NavLink
                            key={item.to}
                            to={item.to}
                            end={item.end}
                            className={({ isActive }) =>
                                cn(
                                    'flex min-h-14 flex-col items-center justify-center gap-1 rounded-2xl px-2 text-xs font-medium transition-colors',
                                    isActive
                                        ? 'text-primary'
                                        : 'text-muted-foreground active:text-foreground'
                                )
                            }
                        >
                            {({ isActive }) => (
                                <>
                                    <span
                                        className={cn(
                                            'flex h-7 w-14 items-center justify-center rounded-full transition-colors',
                                            isActive && 'bg-primary/10'
                                        )}
                                    >
                                        <HugeiconsIcon icon={item.icon} size={20} />
                                    </span>
                                    <span>{item.label}</span>
                                </>
                            )}
                        </NavLink>
                    ))}
                </div>
            </nav>
        </div>
    )
}
