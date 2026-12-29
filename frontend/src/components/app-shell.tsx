import { HugeiconsIcon } from '@hugeicons/react'
import {
    FavouriteIcon,
    GridViewIcon,
    PuzzleIcon,
    Tag01Icon,
    UserIcon,
} from '@hugeicons/core-free-icons'
import { NavLink, Outlet, useLocation } from 'react-router-dom'

import { cn } from '@/lib/utils'

const navItems = [
    { label: 'Library', to: '/app', icon: GridViewIcon, end: true },
    { label: 'Wishlist', to: '/app/wishlist', icon: FavouriteIcon, end: false },
    { label: 'Tags', to: '/app/tags', icon: Tag01Icon, end: false },
    { label: 'Profile', to: '/app/profile', icon: UserIcon, end: false },
]

export function AppShell() {
    const { pathname } = useLocation()
    // Keep Library highlighted while viewing a puzzle.
    const isItemActive = (to: string, active: boolean) =>
        active || (to === '/app' && pathname.startsWith('/app/puzzles/'))

    return (
        <div className="min-h-screen bg-background text-foreground md:flex">
            <aside className="sticky top-0 hidden h-screen w-60 shrink-0 flex-col gap-8 border-r border-border px-4 py-7 md:flex">
                <div className="flex items-center gap-3 px-2 text-xl font-bold tracking-tight">
                    <span className="flex size-8 items-center justify-center rounded-xl bg-primary text-primary-foreground">
                        <HugeiconsIcon icon={PuzzleIcon} size={18} />
                    </span>
                    PuzzleVault
                </div>

                <nav aria-label="Main" className="flex flex-col gap-1">
                    {navItems.map((item) => (
                        <NavLink
                            key={item.to}
                            to={item.to}
                            end={item.end}
                            className={({ isActive: active }) => {
                                const isActive = isItemActive(item.to, active)
                                return cn(
                                    'flex min-h-11 items-center gap-3 rounded-xl px-3.5 text-[15px] font-medium transition-colors',
                                    isActive
                                        ? 'bg-card text-foreground ring-1 ring-border'
                                        : 'text-muted-foreground hover:bg-card/60 hover:text-foreground'
                                )
                            }}
                        >
                            <HugeiconsIcon icon={item.icon} size={20} />
                            {item.label}
                        </NavLink>
                    ))}
                </nav>
            </aside>

            <main className="mx-auto min-w-0 max-w-6xl flex-1 px-4 pt-6 pb-28 md:px-10 md:pt-9 md:pb-12">
                <Outlet />
            </main>

            <nav
                aria-label="Main"
                className="fixed inset-x-0 bottom-0 z-40 border-t border-border bg-card/95 pb-[env(safe-area-inset-bottom)] backdrop-blur-xl md:hidden"
            >
                <div className="mx-auto flex max-w-6xl justify-around px-2 pt-1.5 pb-2">
                    {navItems.map((item) => (
                        <NavLink
                            key={item.to}
                            to={item.to}
                            end={item.end}
                            className={({ isActive: active }) => {
                                const isActive = isItemActive(item.to, active)
                                return cn(
                                    'flex min-h-11 flex-1 flex-col items-center justify-center gap-0.5 text-[11px] font-medium transition-colors',
                                    isActive ? 'text-primary' : 'text-muted-foreground'
                                )
                            }}
                        >
                            <HugeiconsIcon icon={item.icon} size={22} />
                            {item.label}
                        </NavLink>
                    ))}
                </div>
            </nav>
        </div>
    )
}
