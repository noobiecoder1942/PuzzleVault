import { Card } from '@/components/ui/card'

export function LibraryPage() {
    return (
        <section className="space-y-6">
            <Card>
                <p className="text-sm uppercase tracking-[0.35em] text-muted-foreground">Library</p>
                <h2 className="text-2xl font-bold">Puzzle library</h2>
                <p className="mt-2 text-muted-foreground">
                    This placeholder will be replaced with the library grid and filters.
                </p>
            </Card>
        </section>
    )
}
