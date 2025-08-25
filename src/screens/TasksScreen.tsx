import React, { useEffect, useState } from 'react'
import { View, Text, TextInput, Pressable, FlatList, Image } from 'react-native'
import DateTimePicker from '@react-native-community/datetimepicker'
import { supabase } from '../lib/supabase'
import {
    addTask,
    completeTask,
    getActivePairId,
    listTasks,
    TaskRow,
    getTask,
    completeTaskWithPhoto,
    getProofSignedUrl,
    addReminder,
} from '../lib/api'
import { ensurePushPermission, scheduleLocalReminder } from '../lib/notifications'

export default function TasksScreen() {
    const [pairId, setPairId] = useState<string | null>(null)
    const [tasks, setTasks] = useState<TaskRow[]>([])
    const [msg, setMsg] = useState('')
    const [proofPreview, setProofPreview] = useState<Record<string, string>>({})

    // new task form
    const [title, setTitle] = useState('')
    const [category, setCategory] = useState<TaskRow['category']>('other')
    const [due, setDue] = useState<Date>(() => { const d = new Date(); d.setMinutes(d.getMinutes() + 60); return d })
    const [requiresProof, setRequiresProof] = useState(false)
    const [penalty, setPenalty] = useState('100') // cents
    const [reminder, setReminder] = useState<number | null>(120) // minutes before due

    useEffect(() => {
        (async () => {
            try {
                const pid = await getActivePairId()
                setPairId(pid)
                if (pid) {
                    const t = await listTasks(pid)
                    setTasks(t)
                }
            } catch (e: any) {
                setMsg('Error: ' + e.message)
            }
        })()
    }, [])

    useEffect(() => {
        if (!pairId) return
        const channel = supabase
            .channel('tasks-realtime-' + pairId)
            .on(
                'postgres_changes',
                { schema: 'public', table: 'tasks', event: '*', filter: `pair_id=eq.${pairId}` },
                async () => {
                    try {
                        const t = await listTasks(pairId)
                        setTasks(t)
                    } catch { }
                }
            )
            .subscribe()
        return () => { supabase.removeChannel(channel) }
    }, [pairId])

    async function createTask() {
        if (!pairId) return setMsg('You are not paired yet.')
        const cents = Math.max(50, Math.min(1000, parseInt(penalty || '100', 10) || 100))
        try {
            await addTask({
                pairId,
                title: title.trim(),
                category,
                penaltyCents: cents,
                requiresProof,
                minutesFromNow: Math.max(1, Math.round((+due - Date.now()) / 60000)),
            })
            // schedule local reminder (client-side convenience)
            if (reminder && reminder > 0) {
                const ok = await ensurePushPermission()
                if (ok) {
                    const fireAt = new Date(due.getTime() - reminder * 60000)
                    if (fireAt > new Date()) {
                        await scheduleLocalReminder('⏰ Task reminder', `“${title}” due soon`, fireAt)
                    }
                }
                // also store in DB so other device can show context
                const { data } = await supabase.auth.getUser()
                const uid = data.user?.id
                if (uid) {
                    // need the task id we just inserted: reload latest by title
                    const latest = await listTasks(pairId)
                    const created = [...latest].reverse().find(t => t.title === title)
                    if (created) await addReminder(created.id, uid, reminder)
                }
            }

            // reset form and refresh list
            setTitle(''); setCategory('other'); setRequiresProof(false); setPenalty('100')
            const d = new Date(); d.setMinutes(d.getMinutes() + 60); setDue(d)
            const t = await listTasks(pairId)
            setTasks(t)
        } catch (e: any) {
            setMsg('Error: ' + e.message)
        }
    }

    async function onComplete(id: string) {
        try {
            const t = await getTask(id)
            if (t.requires_proof) {
                setMsg('This task requires proof. Use "Complete with photo".')
                return
            }
            await completeTask(id)
        } catch (e: any) {
            setMsg('Error: ' + e.message)
        }
    }

    async function onCompleteWithPhoto(item: TaskRow) {
        try {
            await completeTaskWithPhoto(item.id, item.pair_id)
            setTimeout(() => loadProofPreview(item.id, item.proof_url), 400)
        } catch (e: any) {
            setMsg('Error: ' + e.message)
        }
    }

    async function loadProofPreview(taskId: string, storagePath: string | null) {
        if (!storagePath) return
        if (proofPreview[taskId]) return
        try {
            const url = await getProofSignedUrl(storagePath)
            setProofPreview(prev => ({ ...prev, [taskId]: url }))
        } catch { }
    }

    const renderItem = ({ item }: { item: TaskRow }) => (
        <View style={{ borderWidth: 1, borderRadius: 10, padding: 12, marginBottom: 8 }}>
            <Text style={{ fontWeight: '600' }}>{item.title}</Text>
            <Text>Category: {item.category}</Text>
            <Text>Penalty: ${(item.penalty_cents / 100).toFixed(2)}</Text>
            <Text>Status: {item.status}{item.requires_proof ? ' (proof req.)' : ''}</Text>
            <Text>Due: {new Date(item.due_ts).toLocaleString()}</Text>

            {item.proof_url && (
                <>
                    <Pressable onPress={() => loadProofPreview(item.id, item.proof_url)} style={{ marginTop: 6 }}>
                        <Text style={{ textDecorationLine: 'underline' }}>Load proof preview</Text>
                    </Pressable>
                    {proofPreview[item.id] ? (
                        <Image source={{ uri: proofPreview[item.id] }} style={{ width: 140, height: 140, marginTop: 6, borderRadius: 8 }} />
                    ) : null}
                </>
            )}

            {item.status === 'pending' && (
                <View style={{ flexDirection: 'row', gap: 8, marginTop: 8 }}>
                    <Pressable
                        onPress={() => onComplete(item.id)}
                        disabled={item.requires_proof}
                        style={{ opacity: item.requires_proof ? 0.5 : 1, backgroundColor: '#0a7', padding: 8, borderRadius: 8, alignItems: 'center', flex: 1 }}
                    >
                        <Text style={{ color: 'white' }}>Mark complete</Text>
                    </Pressable>
                    <Pressable
                        onPress={() => onCompleteWithPhoto(item)}
                        style={{ backgroundColor: '#0369', padding: 8, borderRadius: 8, alignItems: 'center', flex: 1 }}
                    >
                        <Text style={{ color: 'white' }}>Complete with photo</Text>
                    </Pressable>
                </View>
            )}
        </View>
    )

    return (
        <View style={{ flex: 1, padding: 16, gap: 8 }}>
            <Text style={{ fontSize: 22, fontWeight: '600' }}>Tasks</Text>
            {pairId ? <Text>Pair: {pairId}</Text> : <Text>🔗 Not paired. Go to Pairing first.</Text>}

            {/* Create task form */}
            <View style={{ borderWidth: 1, borderRadius: 12, padding: 12, marginTop: 8, gap: 10 }}>
                <Text style={{ fontWeight: '600' }}>New task</Text>

                <TextInput placeholder="Title" value={title} onChangeText={setTitle} style={{ borderWidth: 1, borderRadius: 8, padding: 10 }} />

                {/* Category chips */}
                <View style={{ flexDirection: 'row', gap: 8, flexWrap: 'wrap' }}>
                    {(['work', 'study', 'fitness', 'habit', 'other'] as const).map(c => (
                        <Pressable key={c}
                            onPress={() => setCategory(c)}
                            style={{ paddingVertical: 6, paddingHorizontal: 10, borderRadius: 20, borderWidth: 1, backgroundColor: category === c ? '#000' : 'transparent' }}>
                            <Text style={{ color: category === c ? '#fff' : '#000' }}>{c}</Text>
                        </Pressable>
                    ))}
                </View>

                {/* Due date/time */}
                <View style={{ gap: 6 }}>
                    <Text>Due</Text>
                    <DateTimePicker value={due} mode="datetime" onChange={(_, d) => d && setDue(d)} />
                </View>

                {/* Penalty + proof */}
                <View style={{ flexDirection: 'row', gap: 10 }}>
                    <View style={{ flex: 1 }}>
                        <Text>Penalty (cents, 50–1000)</Text>
                        <TextInput value={penalty} onChangeText={setPenalty} keyboardType="number-pad" style={{ borderWidth: 1, borderRadius: 8, padding: 10 }} />
                    </View>
                    <Pressable
                        onPress={() => setRequiresProof(p => !p)}
                        style={{ flex: 1, borderWidth: 1, borderRadius: 8, padding: 10, alignItems: 'center', justifyContent: 'center', backgroundColor: requiresProof ? '#000' : 'transparent' }}
                    >
                        <Text style={{ color: requiresProof ? '#fff' : '#000' }}>{requiresProof ? 'Proof required' : 'No proof'}</Text>
                    </Pressable>
                </View>

                {/* Reminder */}
                <View style={{ flexDirection: 'row', gap: 8, alignItems: 'center' }}>
                    <Text>Reminder:</Text>
                    {[120, 60, 30, 10, null].map(v => (
                        <Pressable key={String(v)} onPress={() => setReminder(v as any)}
                            style={{ borderWidth: 1, borderRadius: 14, paddingHorizontal: 10, paddingVertical: 6, backgroundColor: reminder === v ? '#000' : 'transparent' }}>
                            <Text style={{ color: reminder === v ? '#fff' : '#000' }}>{v ? `${v}m` : 'Off'}</Text>
                        </Pressable>
                    ))}
                </View>

                <Pressable onPress={createTask} style={{ backgroundColor: 'black', padding: 12, borderRadius: 10, alignItems: 'center' }}>
                    <Text style={{ color: 'white', fontWeight: '600' }}>Create task</Text>
                </Pressable>
            </View>

            <FlatList data={tasks} keyExtractor={(t) => t.id} renderItem={renderItem} ListEmptyComponent={<Text>No tasks yet.</Text>} />

            {!!msg && <Text style={{ marginTop: 8 }}>{msg}</Text>}
        </View>
    )
}
