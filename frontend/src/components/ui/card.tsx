import * as React from 'react'

import { cn } from '@/lib/utils'

type CardProps = React.HTMLAttributes<HTMLDivElement>

function Card({ className, ...props }: CardProps) {
    return (
        <div
            className={cn(
                'rounded-3xl border border-border bg-card p-6 shadow-sm transition-colors',
                className
            )}
            {...props}
        />
    )
}

export { Card }
