import React, { useEffect, useState } from 'react'
import { View, Text, Pressable } from 'react-native'
import { supabase } from './src/lib/supabase'
import { ensurePushPermission } from './src/lib/notifications'

import AuthScreen from './src/screens/AuthScreen'
import HomeScreen from './src/screens/HomeScreen'
import PairScreen from './src/screens/PairScreen'
import TasksScreen from './src/screens/TasksScreen'
import HistoryScreen from './src/screens/HistoryScreen'
import SettingsScreen from './src/screens/SettingsScreen'

function Tabs() {
    const [tab, setTab] = useState<'home' | 'pair' | 'tasks' | 'history' | 'settings'>('home')

    return (
        <View style={{ flex: 1 }}>
            <View style={{ flex: 1 }}>
                {tab === 'home' && <HomeScreen />}
                {tab === 'pair' && <PairScreen />}
                {tab === 'tasks' && <TasksScreen />}
                {tab === 'history' && <HistoryScreen />}
                {tab === 'settings' && <SettingsScreen />}
            </View>

            <View style={{ flexDirection: 'row', borderTopWidth: 1 }}>
                {(['home', 'pair', 'tasks', 'history', 'settings'] as const).map((t) => (
                    <Pressable key={t} onPress={() => setTab(t)} style={{ flex: 1, padding: 12, alignItems: 'center' }}>
                        <Text style={{ fontWeight: tab === t ? '700' : '400' }}>{t.toUpperCase()}</Text>
                    </Pressable>
                ))}
            </View>
        </View>
    )
}

export default function App() {
    const [loading, setLoading] = useState(true)
    const [isAuthed, setIsAuthed] = useState(false)

    useEffect(() => {
        // ask once for notification permission (safe on web too)
        ensurePushPermission().catch(() => { })

        // initial session
        supabase.auth.getSession().then(({ data }) => {
            setIsAuthed(!!data.session)
            setLoading(false)
        })

        // react to auth changes
        const { data: sub } = supabase.auth.onAuthStateChange((_event, session) => {
            setIsAuthed(!!session)
        })
        return () => sub.subscription.unsubscribe()
    }, [])

    if (loading) return null
    return isAuthed ? <Tabs /> : <AuthScreen />
}
