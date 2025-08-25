import React, { useEffect, useMemo, useState } from 'react'
import { View, Text, Pressable } from 'react-native'
import { getCurrentUserId, getPairInfo, getWeekRecap, settleCurrentWeek } from '../lib/api'
import { supabase } from '../lib/supabase'

export default function HistoryScreen() {
    const [pairId, setPairId] = useState<string | null>(null)
    const [me, setMe] = useState<string | null>(null)
    const [loading, setLoading] = useState(true)
    const [msg, setMsg] = useState('')
    const [recap, setRecap] = useState<Awaited<ReturnType<typeof getWeekRecap>> | null>(null)

    async function refresh() {
        if (!pairId || !me) return
        try {
            const r = await getWeekRecap(pairId, me)
            setRecap(r)
        } catch (e: any) {
            setMsg('Error: ' + e.message)
        }
    }

    useEffect(() => {
        (async () => {
            const info = await getPairInfo()
            setPairId(info.pairId)
            const uid = await getCurrentUserId()
            setMe(uid)
            setLoading(false)
        })()
    }, [])

    useEffect(() => { refresh() }, [pairId, me])

    // refresh when logs change
    useEffect(() => {
        if (!pairId) return
        const ch = supabase
            .channel('history-logs-' + pairId)
            .on('postgres_changes', { schema: 'public', table: 'balance_logs', event: '*', filter: `pair_id=eq.${pairId}` }, () => refresh())
            .subscribe()
        return () => { supabase.removeChannel(ch) }
    }, [pairId])

    const catLines = useMemo(() => (recap?.byCategory ?? []).map(c => {
        const net = (c.gained_cents - c.lost_cents) / 100
        const sign = net > 0 ? '+' : net < 0 ? '-' : ''
        return `${c.category}: ${sign}$${Math.abs(net).toFixed(2)}`
    }), [recap])

    async function onSettle() {
        if (!pairId) return
        try {
            await settleCurrentWeek(pairId)
            setMsg('Settled!')
            refresh()
        } catch (e: any) {
            setMsg('Error: ' + e.message)
        }
    }

    if (loading) return null

    return (
        <View style={{ flex: 1, padding: 16, gap: 8 }}>
            <Text style={{ fontSize: 22, fontWeight: '600' }}>Weekly Recap</Text>
            {pairId ? (
                recap ? (
                    <>
                        <Text>Week: {recap.weekStart} → {recap.weekEnd}</Text>
                        <Text>Your tasks: ✅ {recap.youCompleted} | ❌ {recap.youMissed}</Text>
                        <Text>Friend tasks: ✅ {recap.friendCompleted} | ❌ {recap.friendMissed}</Text>
                        <View style={{ marginTop: 10 }}>
                            <Text style={{ fontWeight: '600' }}>By category</Text>
                            {catLines.length ? catLines.map((t, i) => <Text key={i}>• {t}</Text>) : <Text>—</Text>}
                        </View>
                        <Pressable onPress={onSettle} style={{ backgroundColor: '#000', padding: 12, borderRadius: 10, alignItems: 'center', marginTop: 14 }}>
                            <Text style={{ color: 'white', fontWeight: '600' }}>Settle Up</Text>
                        </Pressable>
                    </>
                ) : <Text>Loading…</Text>
            ) : <Text>🔗 Not paired yet.</Text>}

            {!!msg && <Text style={{ marginTop: 6 }}>{msg}</Text>}
        </View>
    )
}
