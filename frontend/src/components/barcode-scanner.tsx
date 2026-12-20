import { useEffect, useRef, useState } from 'react'
import Quagga, { type QuaggaJSResultObject } from '@ericblade/quagga2'

import { Button } from '@/components/ui/button'
import type { BarcodeLookupResult } from '@/lib/barcode'
import { apiRequest } from '@/lib/api'

type BarcodeScannerProps = {
    onDetected: (code: string) => void
    onLookupResult?: (code: string, result: BarcodeLookupResult | null) => void
    onClose?: () => void
}

function getCameraErrorMessage(error: unknown): string {
    const name =
        typeof error === 'object' &&
        error !== null &&
        'name' in error &&
        typeof error.name === 'string'
            ? error.name
            : ''
    const message = error instanceof Error ? error.message.toLowerCase() : ''

    if (
        name === 'NotAllowedError' ||
        name === 'PermissionDeniedError' ||
        message.includes('permission denied')
    ) {
        return 'Camera access was denied. Allow camera access in your browser settings, then reopen the scanner.'
    }
    if (name === 'NotFoundError' || name === 'DevicesNotFoundError') {
        return 'No camera was found on this device.'
    }
    if (name === 'NotReadableError' || name === 'TrackStartError') {
        return 'The camera is already in use by another app. Close it and reopen the scanner.'
    }

    return 'Unable to start the barcode scanner. Check your camera settings and try again.'
}

export function BarcodeScanner({ onDetected, onLookupResult, onClose }: BarcodeScannerProps) {
    const targetRef = useRef<HTMLDivElement>(null)
    const onDetectedRef = useRef(onDetected)
    const onLookupResultRef = useRef(onLookupResult)
    const [error, setError] = useState<string | null>(null)
    const [requestingPermission, setRequestingPermission] = useState(true)
    const [lookupInProgress, setLookupInProgress] = useState(false)
    const [lookupComplete, setLookupComplete] = useState(false)
    const cameraUnavailableMessage =
        typeof navigator === 'undefined' || !navigator.mediaDevices?.getUserMedia
            ? typeof window !== 'undefined' && window.isSecureContext
                ? 'Camera access is not supported in this browser.'
                : 'Camera access requires HTTPS or localhost.'
            : null

    useEffect(() => {
        onDetectedRef.current = onDetected
    }, [onDetected])

    useEffect(() => {
        onLookupResultRef.current = onLookupResult
    }, [onLookupResult])

    useEffect(() => {
        const target = targetRef.current
        if (!target || !navigator.mediaDevices?.getUserMedia) {
            return
        }

        let mounted = true
        let detected = false
        const handleDetected = (result: QuaggaJSResultObject) => {
            const code = result.codeResult?.code
            const format = result.codeResult?.format
            const isEan13 = format === 'ean_13' && code?.length === 13
            const isUpcA = format === 'upc_a' && code?.length === 12

            if (mounted && !detected && code && (isEan13 || isUpcA)) {
                detected = true
                Quagga.offDetected(handleDetected)
                void Quagga.stop()
                setLookupInProgress(true)
                const lookupRequest = apiRequest<BarcodeLookupResult | null>('/barcode/lookup', {
                    method: 'POST',
                    body: JSON.stringify({ barcode: code }),
                })

                onDetectedRef.current(code)
                void lookupRequest
                    .then((result) => {
                        if (!mounted) {
                            return
                        }

                        setLookupInProgress(false)
                        setLookupComplete(true)
                        onLookupResultRef.current?.(code, result)
                    })
                    .catch((lookupError: unknown) => {
                        if (!mounted) {
                            return
                        }

                        setLookupInProgress(false)
                        setError(
                            lookupError instanceof Error
                                ? lookupError.message
                                : 'Barcode lookup failed. Please try again.'
                        )
                        onLookupResultRef.current?.(code, null)
                    })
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
                    readers: ['ean_reader', 'upc_reader'],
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
                    setError(getCameraErrorMessage(initializationError))
                    setRequestingPermission(false)
                    return
                }

                try {
                    Quagga.start()
                    setRequestingPermission(false)
                } catch (startError) {
                    setError(getCameraErrorMessage(startError))
                    setRequestingPermission(false)
                }
            }
        ).catch((initializationError: unknown) => {
            if (mounted) {
                setError(getCameraErrorMessage(initializationError))
                setRequestingPermission(false)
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

            {error || cameraUnavailableMessage ? (
                <p role="alert" className="text-sm text-destructive">
                    {error ?? cameraUnavailableMessage}
                </p>
            ) : (
                <>
                    <p role="status" className="text-sm text-muted-foreground">
                        {lookupInProgress
                            ? 'Looking up barcode…'
                            : lookupComplete
                              ? 'Barcode lookup complete.'
                              : requestingPermission
                                ? 'Requesting camera permission…'
                                : 'Camera ready.'}
                    </p>
                    <div
                        ref={targetRef}
                        aria-label="Camera preview"
                        className="relative aspect-4/3 overflow-hidden rounded-xl bg-neutral-950 [&_canvas]:absolute [&_canvas]:inset-0 [&_canvas]:h-full [&_canvas]:w-full [&_video]:h-full [&_video]:w-full [&_video]:object-cover"
                    />
                </>
            )}
        </section>
    )
}
