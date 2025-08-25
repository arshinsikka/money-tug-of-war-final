import React, { useEffect, useMemo, useState } from 'react'
import { View, Text, Pressable } from 'react-native'
import { supabase } from '../lib/supabase'
import { getCurrentBalance, getPairInfo, getProfile } from '../lib/api'

export default function HomeScreen() {
    const [pairId, setPairId] = useState<string | null>(null)
    const [me, setMe] = useState<string | null>(null)
    const [friendId, setFriendId] = useState<string | null>(null)
    const [friendName, setFriendName] = useState<string>('Friend')
    const [youCents, setYouCents] = useState(0)
    const [friendCents, setFriendCents] = useState(0)
    const [msg, setMsg] = useState('')

    async function refresh() {
        try {
            if (!pairId || !me) return
            const row = await getCurrentBalance(pairId)
            if (!row) {
                setYouCents(0); setFriendCents(0)
                return
            }
            // Figure out which side is "me"
            // We don't have user_a/user_b here, so re-fetch minimal pair mapping
            const { data: pairRow } = await supabase
                .from('pairs')
                .select('user_a, user_b')
                .eq('id', pairId)
                .single()

            if (!pairRow) { setYouCents(0); setFriendCents(0); return }

            if (pairRow.user_a === me) {
                setYouCents(row.user_a_cents ?? 0)
                setFriendCents(row.user_b_cents ?? 0)
            } else {
                setYouCents(row.user_b_cents ?? 0)
                setFriendCents(row.user_a_cents ?? 0)
            }
        } catch (e: any) {
            setMsg('Error: ' + e.message)
        }
    }

    // Initial load: who am I paired with?
    useEffect(() => {
        (async () => {
            const info = await getPairInfo()
            setPairId(info.pairId)
            setMe(info.me)
            setFriendId(info.friend)
            if (info.friend) {
                const prof = await getProfile(info.friend)
                if (prof?.display_name) setFriendName(prof.display_name)
            }
        })()
    }, [])

    // Load first balance once pair known
    useEffect(() => {
        if (pairId && me) refresh()
    }, [pairId, me])

    // Realtime: whenever balance_logs change for our pair, refresh the totals
    useEffect(() => {
        if (!pairId) return
        const channel = supabase
            .channel('balance-logs-' + pairId)
            .on(
                'postgres_changes',
                { schema: 'public', table: 'balance_logs', event: '*', filter: `pair_id=eq.${pairId}` },
                () => refresh()
            )
            .subscribe()
        return () => { supabase.removeChannel(channel) }
    }, [pairId])

    const you = useMemo(() => (youCents / 100).toFixed(2), [youCents])
    const friend = useMemo(() => (friendCents / 100).toFixed(2), [friendCents])

    async function signOut() {
        await supabase.auth.signOut()
    }

    // Simple rope placeholder (we’ll do the animated hero later)
    const delta = youCents - friendCents // positive => you are up
    const pos = Math.max(0, Math.min(20, 10 + Math.round(delta / 200))) // map to [0..20]
    const rope = '—'.repeat(pos) + '💰' + '—'.repeat(20 - pos)

    return (
        <View style={{ flex: 1, padding: 24, gap: 16, justifyContent: 'center' }}>
            <Text style={{ fontSize: 20, fontWeight: '600', textAlign: 'center' }}>
                {pairId ? 'Tug-of-War' : 'Not paired yet'}
            </Text>

            {pairId ? (
                <>
                    <Text style={{ textAlign: 'center' }}>You: ${you}   |   {friendName}: ${friend}</Text>
                    <Text style={{ fontSize: 22, textAlign: 'center' }}>{rope}</Text>
                    <Text style={{ textAlign: 'center', opacity: 0.7 }}>
                        {delta === 0 ? 'Even this week' : delta > 0 ? 'You are ahead' : `${friendName} is ahead`}
                    </Text>
                </>
            ) : (
                <Text style={{ textAlign: 'center' }}>Go to the Pair tab to link with a friend.</Text>
            )}

            <Pressable
                onPress={refresh}
                style={{ backgroundColor: 'black', padding: 12, borderRadius: 10, alignItems: 'center' }}
            >
                <Text style={{ color: 'white', fontWeight: '600' }}>Refresh balance</Text>
            </Pressable>

            <Pressable
                onPress={signOut}
                style={{ backgroundColor: '#c00', padding: 12, borderRadius: 10, alignItems: 'center' }}
            >
                <Text style={{ color: 'white', fontWeight: '600' }}>Sign out</Text>
            </Pressable>

            {!!msg && <Text style={{ marginTop: 6 }}>{msg}</Text>}
        </View>
    )
}
