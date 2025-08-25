import { useState } from 'react'
import { View, Text, TextInput, Pressable } from 'react-native'
import { supabase } from '../lib/supabase'

export default function AuthScreen() {
    const [email, setEmail] = useState('')
    const [password, setPassword] = useState('')
    const [mode, setMode] = useState<'signin' | 'signup'>('signin')
    const [msg, setMsg] = useState<string>('')

    async function handleSubmit() {
        setMsg('Loading...')
        try {
            if (mode === 'signup') {
                const { error } = await supabase.auth.signUp({ email, password })
                if (error) throw error
                setMsg('Signed up. Check your email (if confirmation required) or try Sign In.')
            } else {
                const { error } = await supabase.auth.signInWithPassword({ email, password })
                if (error) throw error
                setMsg('Signed in!')
            }
        } catch (e: any) {
            setMsg(`Error: ${e.message}`)
        }
    }

    return (
        <View style={{ flex: 1, padding: 24, gap: 12, justifyContent: 'center' }}>
            <Text style={{ fontSize: 24, fontWeight: '600', marginBottom: 8 }}>
                {mode === 'signin' ? 'Sign In' : 'Create account'}
            </Text>

            <TextInput
                placeholder="Email"
                autoCapitalize="none"
                keyboardType="email-address"
                value={email}
                onChangeText={setEmail}
                style={{ borderWidth: 1, borderRadius: 8, padding: 12 }}
            />

            <TextInput
                placeholder="Password (min 6 chars)"
                secureTextEntry
                value={password}
                onChangeText={setPassword}
                style={{ borderWidth: 1, borderRadius: 8, padding: 12 }}
            />

            <Pressable
                onPress={handleSubmit}
                style={{ backgroundColor: 'black', padding: 14, borderRadius: 10, alignItems: 'center' }}
            >
                <Text style={{ color: 'white', fontWeight: '600' }}>
                    {mode === 'signin' ? 'Sign In' : 'Sign Up'}
                </Text>
            </Pressable>

            <Pressable
                onPress={() => setMode(mode === 'signin' ? 'signup' : 'signin')}
                style={{ padding: 10, alignItems: 'center' }}
            >
                <Text style={{ textDecorationLine: 'underline' }}>
                    {mode === 'signin' ? "Don't have an account? Sign up" : 'Already have an account? Sign in'}
                </Text>
            </Pressable>

            {!!msg && <Text style={{ marginTop: 6 }}>{msg}</Text>}
        </View>
    )
}
