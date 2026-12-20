import { useEffect, useRef, useState } from 'react'
import Quagga, { type QuaggaJSResultObject } from '@ericblade/quagga2'

import { Button } from '@/components/ui/button'

type BarcodeScannerProps = {
    onDetected: (code: string) => void
    onClose?: () => void
}

export function BarcodeScanner({ onDetected, onClose }: BarcodeScannerProps) {
    const targetRef = useRef<HTMLDivElement>(null)
    const onDetectedRef = useRef(onDetected)
    const [error, setError] = useState<string | null>(null)

    useEffect(() => {
        onDetectedRef.current = onDetected
    }, [onDetected])

    useEffect(() => {
        const target = targetRef.current
        if (!target) {
            return
        }

        let mounted = true
        const handleDetected = (result: QuaggaJSResultObject) => {
            const code = result.codeResult?.code
            if (mounted && code) {
                onDetectedRef.current(code)
            }
        }

        Quagga.onDetected(handleDetected)
        void Quagga.init(
            {
                inputStream: {
                    type: 'LiveStream',
                    target,
                    constraints: { facingMode: 'environment' },
                },
                decoder: {
                    readers: ['code_128_reader', 'ean_reader', 'ean_8_reader', 'upc_reader'],
                },
                locate: true,
            },
            (initializationError) => {
                if (!mounted) {
                    if (!initializationError) {
                        void Quagga.stop()
                    }
                    return
                }

                if (initializationError) {
                    setError('Unable to start the barcode scanner.')
                    return
                }

                Quagga.start()
            }
        ).catch(() => {
            if (mounted) {
                setError('Unable to start the barcode scanner.')
            }
        })

        return () => {
            mounted = false
            Quagga.offDetected(handleDetected)
            void Quagga.stop()
        }
    }, [])

    return (
        <section aria-label="Barcode scanner" className="space-y-4">
            <div className="flex items-center justify-between gap-4">
                <h2 className="text-lg font-semibold">Barcode scanner</h2>
                {onClose && (
                    <Button type="button" variant="outline" onClick={onClose}>
                        Close
                    </Button>
                )}
            </div>

            {error ? (
                <p role="alert" className="text-sm text-destructive">
                    {error}
                </p>
            ) : (
                <div
                    ref={targetRef}
                    aria-label="Camera preview"
                    className="relative aspect-4/3 overflow-hidden rounded-xl bg-neutral-950 [&_canvas]:absolute [&_canvas]:inset-0 [&_canvas]:h-full [&_canvas]:w-full [&_video]:h-full [&_video]:w-full [&_video]:object-cover"
                />
            )}
        </section>
    )
}
