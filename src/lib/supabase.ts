import 'react-native-url-polyfill/auto'
import AsyncStorage from '@react-native-async-storage/async-storage'
import { createClient } from '@supabase/supabase-js'

const supabaseUrl = process.env.EXPO_PUBLIC_SUPABASE_URL!
const supabaseAnonKey = process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY!

export const supabase = createClient(supabaseUrl, supabaseAnonKey, {
    auth: {
        persistSession: true,
        autoRefreshToken: true,
        storage: {
            getItem: (key: string) => AsyncStorage.getItem(key),
            setItem: (key: string, value: string) => AsyncStorage.setItem(key, value),
            removeItem: (key: string) => AsyncStorage.removeItem(key),
        },
    },
})
