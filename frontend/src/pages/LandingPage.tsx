import { Link } from 'react-router-dom'

export function LandingPage() {
    return (
        <div className="min-h-screen bg-background text-foreground">
            {/* Hero */}
            <section className="mx-auto flex max-w-6xl flex-col items-center px-6 py-24 text-center">
                <div className="mb-4 rounded-full border px-4 py-1 text-sm text-muted-foreground">
                    Mobile-first puzzle inventory tracker
                </div>

                <h1 className="max-w-4xl text-5xl font-bold tracking-tight sm:text-6xl">
                    Keep your entire jigsaw puzzle collection in one place.
                </h1>

                <p className="mt-6 max-w-2xl text-lg text-muted-foreground">
                    Track owned puzzles, missing pieces, wishlist items, solve time, custom tags,
                    and more — all from a lightweight PWA built for puzzle enthusiasts.
                </p>

                <div className="mt-10 flex flex-col gap-4 sm:flex-row">
                    <Link
                        to="/sign-in"
                        className="rounded-2xl bg-black px-6 py-3 text-white transition hover:opacity-90 dark:bg-white dark:text-black"
                    >
                        Open App
                    </Link>

                    <a
                        href="#features"
                        className="rounded-2xl border px-6 py-3 transition hover:bg-muted"
                    >
                        Explore Features
                    </a>
                </div>
            </section>

            {/* Features */}
            <section
                id="features"
                className="mx-auto grid max-w-6xl gap-6 px-6 pb-24 md:grid-cols-2 lg:grid-cols-3"
            >
                {features.map((feature) => (
                    <div key={feature.title} className="rounded-3xl border bg-card p-6 shadow-sm">
                        <div className="mb-4 text-3xl">{feature.icon}</div>
                        <h3 className="text-xl font-semibold">{feature.title}</h3>
                        <p className="mt-2 text-sm leading-6 text-muted-foreground">
                            {feature.description}
                        </p>
                    </div>
                ))}
            </section>

            {/* Workflow section */}
            <section className="border-y bg-muted/30">
                <div className="mx-auto max-w-5xl px-6 py-20">
                    <div className="mb-12 text-center">
                        <h2 className="text-3xl font-bold tracking-tight">
                            Built for real puzzle workflows
                        </h2>
                        <p className="mt-4 text-muted-foreground">
                            From barcode scanning to tracking missing pieces and solve time.
                        </p>
                    </div>

                    <div className="grid gap-6 md:grid-cols-3">
                        {workflow.map((item, index) => (
                            <div key={item.title} className="rounded-3xl border bg-background p-6">
                                <div className="mb-4 text-sm font-medium text-muted-foreground">
                                    Step {index + 1}
                                </div>
                                <h3 className="text-lg font-semibold">{item.title}</h3>
                                <p className="mt-2 text-sm leading-6 text-muted-foreground">
                                    {item.description}
                                </p>
                            </div>
                        ))}
                    </div>
                </div>
            </section>

            {/* CTA */}
            <section className="mx-auto max-w-4xl px-6 py-24 text-center">
                <h2 className="text-4xl font-bold tracking-tight">
                    Your puzzle shelf deserves better tracking.
                </h2>

                <p className="mt-6 text-lg text-muted-foreground">
                    PuzzleVault helps you organize your collection, monitor progress, and rediscover
                    puzzles you forgot you owned.
                </p>

                <div className="mt-10">
                    <Link
                        to="/sign-in"
                        className="rounded-2xl bg-black px-8 py-4 text-white transition hover:opacity-90 dark:bg-white dark:text-black"
                    >
                        Launch PuzzleVault
                    </Link>
                </div>
            </section>

            {/* Footer */}
            <footer className="border-t py-8 text-center text-sm text-muted-foreground">
                <p>PuzzleVault • Built with React, FastAPI, and Supabase</p>
            </footer>
        </div>
    )
}

const features = [
    {
        icon: '🧩',
        title: 'Puzzle Library',
        description:
            'Track owned, in-progress, and completed puzzles with images, brands, and piece counts.',
    },
    {
        icon: '⏱️',
        title: 'Solve Timer',
        description:
            'Track total solve time across multiple sessions and continue where you left off.',
    },
    {
        icon: '🏷️',
        title: 'Custom Tags',
        description: 'Organize puzzles with tags like #hard, #gift, or #missing-pieces.',
    },
    {
        icon: '📦',
        title: 'Barcode Scanning',
        description: 'Quickly add puzzles using your phone camera and barcode lookup.',
    },
    {
        icon: '🎲',
        title: 'Randomizer',
        description: 'Can’t decide what to build next? Let PuzzleVault choose for you.',
    },
    {
        icon: '🛒',
        title: 'Wishlist',
        description: 'Save puzzles you want to buy later and promote them into your collection.',
    },
]

const workflow = [
    {
        title: 'Scan or add a puzzle',
        description: 'Use barcode scanning or manually enter puzzle details with images and tags.',
    },
    {
        title: 'Track progress',
        description: 'Start timer sessions, monitor total solve time, and record missing pieces.',
    },
    {
        title: 'Rediscover your collection',
        description:
            'Use filters and the randomizer to find the perfect puzzle for your next session.',
    },
]
