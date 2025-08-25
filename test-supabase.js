import { createClient } from "@supabase/supabase-js"

const supabaseUrl = process.env.EXPO_PUBLIC_SUPABASE_URL
const supabaseAnonKey = process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY

const supabase = createClient(supabaseUrl, supabaseAnonKey)

async function test() {
    const { data, error } = await supabase.from("profiles").select("id").limit(1)

    if (error) {
        console.error("❌ Error:", error.message)
    } else {
        console.log("✅ Connected! Profiles table rows:", data.length)
    }
}

test()
