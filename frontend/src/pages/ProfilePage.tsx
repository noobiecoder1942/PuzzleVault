import { useState } from 'react'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { HugeiconsIcon } from '@hugeicons/react'
import { ArrowDown01Icon, ArrowUp01Icon } from '@hugeicons/core-free-icons'

import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { apiRequest } from '@/lib/api'
import { profileQueryKey, type BarcodeProvider, type ProfileSettings } from '@/lib/barcode'

const providerOptions: {
    id: BarcodeProvider
    label: string
    description: string
}[] = [
    {
        id: 'upcitemdb',
        label: 'UPCitemdb',
        description: 'Trial lookup with a daily request limit.',
    },
    {
        id: 'barcode_spider',
        label: 'Barcode Spider',
        description: 'Uses the server-side API key when configured.',
    },
    {
        id: 'open_food_facts',
        label: 'Open Food Facts',
        description: 'Community-maintained product catalog.',
    },
]

export function ProfilePage() {
    const queryClient = useQueryClient()
    const [editedProviders, setEditedProviders] = useState<BarcodeProvider[] | null>(null)
    const [saving, setSaving] = useState(false)
    const [message, setMessage] = useState<string | null>(null)
    const [error, setError] = useState<string | null>(null)
    const {
        data: profile,
        isPending,
        isError,
        refetch,
    } = useQuery({
        queryKey: profileQueryKey,
        queryFn: () => apiRequest<ProfileSettings>('/profile'),
    })

    const providers = editedProviders ?? profile?.barcode_providers ?? []
    const orderedOptions = [
        ...providers,
        ...providerOptions.map((option) => option.id).filter((id) => !providers.includes(id)),
    ]

    const toggleProvider = (provider: BarcodeProvider, enabled: boolean) => {
        setEditedProviders((current) => {
            const selected = current ?? profile?.barcode_providers ?? []
            return enabled ? [...selected, provider] : selected.filter((item) => item !== provider)
        })
        setMessage(null)
        setError(null)
    }

    const moveProvider = (provider: BarcodeProvider, direction: -1 | 1) => {
        setEditedProviders((current) => {
            const selected = [...(current ?? profile?.barcode_providers ?? [])]
            const index = selected.indexOf(provider)
            const nextIndex = index + direction
            if (index < 0 || nextIndex < 0 || nextIndex >= selected.length) {
                return selected
            }
            ;[selected[index], selected[nextIndex]] = [selected[nextIndex], selected[index]]
            return selected
        })
        setMessage(null)
        setError(null)
    }

    const hasChanges = Boolean(
        profile &&
        editedProviders &&
        (editedProviders.length !== profile.barcode_providers.length ||
            editedProviders.some(
                (provider, index) => provider !== profile.barcode_providers[index]
            ))
    )

    const saveProviders = async () => {
        setSaving(true)
        setMessage(null)
        setError(null)
        try {
            const updatedProfile = await apiRequest<ProfileSettings>('/profile', {
                method: 'PATCH',
                body: JSON.stringify({ barcode_providers: providers }),
            })
            queryClient.setQueryData(profileQueryKey, updatedProfile)
            setEditedProviders(null)
            setMessage('Provider order saved.')
        } catch (saveError) {
            setError(saveError instanceof Error ? saveError.message : 'Unable to save settings.')
        } finally {
            setSaving(false)
        }
    }

    return (
        <section className="space-y-6 pb-28">
            <header>
                <p className="text-sm uppercase tracking-[0.35em] text-muted-foreground">
                    My profile
                </p>
                <h1 className="mt-2 text-3xl font-bold">Barcode lookup preferences</h1>
            </header>

            {isPending ? (
                <p role="status" className="py-10 text-center text-muted-foreground">
                    Loading profile settings…
                </p>
            ) : isError || !profile ? (
                <div role="alert" className="space-y-3 py-10 text-center">
                    <p className="text-destructive">Unable to load your profile settings.</p>
                    <Button variant="outline" onClick={() => void refetch()}>
                        Retry
                    </Button>
                </div>
            ) : (
                <Card className="space-y-6">
                    <div>
                        <h2 className="text-lg font-semibold">Provider priority</h2>
                        <p className="mt-1 text-sm text-muted-foreground">
                            Enabled providers are queried in order. A no-match result moves to the
                            next provider; each provider is tried at most once per scan.
                        </p>
                    </div>

                    <div className="divide-y divide-border">
                        {orderedOptions.map((provider) => {
                            const option = providerOptions.find((item) => item.id === provider)!
                            const position = providers.indexOf(provider)
                            const enabled = position >= 0
                            const spiderUnavailable =
                                provider === 'barcode_spider' && !profile.barcode_spider_available

                            return (
                                <div
                                    key={provider}
                                    className="flex items-center gap-3 py-4 first:pt-0 last:pb-0"
                                >
                                    <input
                                        id={`provider-${provider}`}
                                        type="checkbox"
                                        checked={enabled}
                                        disabled={spiderUnavailable && !enabled}
                                        onChange={(event) =>
                                            toggleProvider(provider, event.target.checked)
                                        }
                                        className="size-4 shrink-0 accent-primary"
                                    />
                                    <label
                                        htmlFor={`provider-${provider}`}
                                        className="min-w-0 flex-1"
                                    >
                                        <span className="block font-medium">{option.label}</span>
                                        <span className="block text-sm text-muted-foreground">
                                            {spiderUnavailable
                                                ? 'Unavailable until BARCODE_SPIDER_API_KEY is set on the backend.'
                                                : option.description}
                                        </span>
                                    </label>
                                    {enabled && (
                                        <div className="flex shrink-0 items-center gap-1">
                                            <span className="mr-1 text-sm text-muted-foreground">
                                                {position + 1}
                                            </span>
                                            <Button
                                                type="button"
                                                size="icon"
                                                variant="outline"
                                                aria-label={`Move ${option.label} up`}
                                                title="Move up"
                                                disabled={position === 0}
                                                onClick={() => moveProvider(provider, -1)}
                                            >
                                                <HugeiconsIcon icon={ArrowUp01Icon} size={16} />
                                            </Button>
                                            <Button
                                                type="button"
                                                size="icon"
                                                variant="outline"
                                                aria-label={`Move ${option.label} down`}
                                                title="Move down"
                                                disabled={position === providers.length - 1}
                                                onClick={() => moveProvider(provider, 1)}
                                            >
                                                <HugeiconsIcon icon={ArrowDown01Icon} size={16} />
                                            </Button>
                                        </div>
                                    )}
                                </div>
                            )
                        })}
                    </div>

                    {profile.barcode_spider_available && (
                        <p className="text-sm text-muted-foreground">
                            Barcode Spider is configured on the backend; its key is never sent to
                            your browser.
                        </p>
                    )}
                    {message && (
                        <p role="status" className="text-sm text-primary">
                            {message}
                        </p>
                    )}
                    {error && (
                        <p role="alert" className="text-sm text-destructive">
                            {error}
                        </p>
                    )}

                    <div className="flex justify-end border-t border-border pt-4">
                        <Button
                            onClick={() => void saveProviders()}
                            disabled={!hasChanges || saving}
                        >
                            {saving ? 'Saving…' : 'Save preferences'}
                        </Button>
                    </div>
                </Card>
            )}
        </section>
    )
}
