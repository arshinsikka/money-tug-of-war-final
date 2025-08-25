import React, { useEffect, useState } from 'react'
import { View, Text, TextInput, Image, Pressable } from 'react-native'
import { supabase } from '../lib/supabase'
import { getSignedUrl, uploadAvatar } from '../lib/upload'

export default function SettingsScreen() {
    const [userId, setUserId] = useState<string | null>(null)
    const [displayName, setDisplayName] = useState('')
    const [avatarPath, setAvatarPath] = useState<string | null>(null)
    const [avatarUrl, setAvatarUrl] = useState<string | null>(null)
    const [msg, setMsg] = useState('')

    useEffect(() => {
        (async () => {
            const { data } = await supabase.auth.getUser()
            const uid = data.user?.id ?? null
            setUserId(uid)
            if (!uid) return
            const { data: prof } = await supabase.from('profiles').select('*').eq('id', uid).single()
            if (prof?.display_name) setDisplayName(prof.display_name)
            if (prof?.avatar_url) {
                setAvatarPath(prof.avatar_url)
                const url = await getSignedUrl('avatars', prof.avatar_url)
                setAvatarUrl(url)
            }
        })()
    }, [])

    async function saveProfile() {
        if (!userId) return
        const { error } = await supabase.from('profiles').update({
            display_name: displayName,
            avatar_url: avatarPath
        }).eq('id', userId)
        if (error) setMsg('Error: ' + error.message)
        else setMsg('Saved')
    }

    async function changeAvatar() {
        if (!userId) return
        try {
            const path = await uploadAvatar(userId)
            if (!path) return
            setAvatarPath(path)
            const url = await getSignedUrl('avatars', path)
            setAvatarUrl(url)
            await saveProfile()
        } catch (e: any) {
            setMsg('Error: ' + e.message)
        }
    }

    return (
        <View style={{ flex: 1, padding: 24, gap: 12 }}>
            <Text style={{ fontSize: 22, fontWeight: '600' }}>Settings</Text>

            {avatarUrl ? (
                <Image source={{ uri: avatarUrl }} style={{ width: 96, height: 96, borderRadius: 48 }} />
            ) : (
                <View style={{ width: 96, height: 96, borderRadius: 48, backgroundColor: '#ddd' }} />
            )}
            <Pressable onPress={changeAvatar} style={{ backgroundColor: '#444', padding: 10, borderRadius: 8, alignItems: 'center' }}>
                <Text style={{ color: 'white' }}>Change avatar</Text>
            </Pressable>

            <TextInput
                placeholder="Display name"
                value={displayName}
                onChangeText={setDisplayName}
                style={{ borderWidth: 1, borderRadius: 8, padding: 12 }}
            />

            <Pressable onPress={saveProfile} style={{ backgroundColor: 'black', padding: 12, borderRadius: 10, alignItems: 'center' }}>
                <Text style={{ color: 'white', fontWeight: '600' }}>Save</Text>
            </Pressable>

            {!!msg && <Text>{msg}</Text>}
        </View>
    )
}
