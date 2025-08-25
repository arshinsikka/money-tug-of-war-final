import React from 'react'
import { useEffect, useState } from 'react'
import { View, Text, TextInput, Pressable, FlatList } from 'react-native'
import { acceptInvite, generateInvite, getActivePairId } from '../lib/api'

export default function PairScreen() {
    const [pairId, setPairId] = useState<string | null>(null)
    const [code, setCode] = useState('')
    const [msg, setMsg] = useState('')

    useEffect(() => {
        (async () => {
            try {
                const pid = await getActivePairId()
                setPairId(pid)
            } catch (e: any) {
                setMsg('Error: ' + e.message)
            }
        })()
    }, [])

    async function onGenerate() {
        try {
            const c = await generateInvite()
            setMsg(`Share this code with your friend: ${c}`)
        } catch (e: any) {
            setMsg('Error: ' + e.message)
        }
    }

    async function onAccept() {
        setMsg('Joining...')
        try {
            const id = await acceptInvite(code.trim())
            setPairId(id)
            setMsg('Joined! Pair id: ' + id)
        } catch (e: any) {
            setMsg('Error: ' + e.message)
        }
    }

    return (
        <View style={{ flex: 1, padding: 24, gap: 12, justifyContent: 'center' }}>
            <Text style={{ fontSize: 22, fontWeight: '600' }}>Pairing</Text>

            {pairId ? (
                <Text>✅ You are in a pair: {pairId}</Text>
            ) : (
                <>
                    <Pressable onPress={onGenerate} style={{ backgroundColor: '#0a7', padding: 12, borderRadius: 10, alignItems: 'center' }}>
                        <Text style={{ color: 'white', fontWeight: '600' }}>Generate invite code</Text>
                    </Pressable>

                    <View style={{ gap: 8 }}>
                        <TextInput
                            placeholder="Enter invite code"
                            autoCapitalize="none"
                            value={code}
                            onChangeText={setCode}
                            style={{ borderWidth: 1, borderRadius: 8, padding: 12 }}
                        />
                        <Pressable onPress={onAccept} style={{ backgroundColor: 'black', padding: 12, borderRadius: 10, alignItems: 'center' }}>
                            <Text style={{ color: 'white', fontWeight: '600' }}>Join with code</Text>
                        </Pressable>
                    </View>
                </>
            )}

            {!!msg && <Text>{msg}</Text>}
        </View>
    )
}
