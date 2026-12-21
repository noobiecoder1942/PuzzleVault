import { Link, useParams } from 'react-router-dom'

import { Card } from '@/components/ui/card'
import { PuzzleTimer } from '@/components/puzzle-timer'

export function PuzzlePage() {
    const { id } = useParams()

    // Dummy page for now — will fetch real puzzle by id later
    return (
        <section className="p-6">
            <Card>
                <h1 className="text-2xl font-semibold">Puzzle details</h1>
                <p className="mt-2 text-muted-foreground">ID: {id}</p>

                <div className="mt-6 grid gap-4 sm:grid-cols-2">
                    <div>
                        <div className="h-64 w-full rounded-md bg-muted" />
                    </div>
                    <div>
                        <p className="text-lg font-medium">Title placeholder</p>
                        <p className="mt-2 text-sm text-muted-foreground">Brand placeholder</p>
                        <div className="mt-4 text-sm text-muted-foreground">
                            <p>Pieces: —</p>
                            <p>Missing: —</p>
                            <p>Purchase price: —</p>
                        </div>
                    </div>
                </div>

                <div className="mt-6">
                    <Link to="/app" className="text-primary">
                        ← Back to library
                    </Link>
                </div>

                {id && <PuzzleTimer puzzleId={id} />}
            </Card>
        </section>
    )
}

export default PuzzlePage
