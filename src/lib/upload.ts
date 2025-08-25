import * as ImagePicker from 'expo-image-picker'
import { supabase } from './supabase'

/** Pick an image from library; returns { uri, name, type } or null */
export async function pickImage(): Promise<{ uri: string; name: string; type: string } | null> {
    const { status } = await ImagePicker.requestMediaLibraryPermissionsAsync()
    if (status !== 'granted') return null

    const res = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ImagePicker.MediaTypeOptions.Images,
        allowsEditing: true,
        quality: 0.8
    })
    if (res.canceled) return null

    const asset = res.assets[0]
    const uri = asset.uri
    const name = asset.fileName ?? `image_${Date.now()}.jpg`
    const type = asset.mimeType ?? 'image/jpeg'
    return { uri, name, type }
}

/** Convert a local URI (Expo) to a File that supabase-js can upload */
async function uriToFile(uri: string, name: string, type: string): Promise<File> {
    const resp = await fetch(uri)
    const blob = await resp.blob()
    // @ts-ignore - React Native File polyfill is provided by expo
    return new File([blob], name, { type })
}

/** Upload avatar and return the storage PATH (not URL) */
export async function uploadAvatar(userId: string): Promise<string | null> {
    const picked = await pickImage()
    if (!picked) return null
    const file = await uriToFile(picked.uri, picked.name, picked.type)

    const path = `avatars/${userId}/${Date.now()}_${picked.name}`
    const { error } = await supabase.storage.from('avatars').upload(path, file, { upsert: true })
    if (error) throw error
    return path
}

/** Get a short-lived signed URL for any storage object path */
export async function getSignedUrl(bucket: 'avatars' | 'proofs', path: string, seconds = 3600) {
    const { data, error } = await supabase.storage.from(bucket).createSignedUrl(path, seconds)
    if (error) throw error
    return data.signedUrl
}

/** Upload a proof photo for a task and return the storage PATH */
export async function uploadProof(pairId: string, taskId: string): Promise<string | null> {
    const picked = await pickImage()
    if (!picked) return null
    const file = await uriToFile(picked.uri, picked.name, picked.type)

    const path = `proofs/${pairId}/${taskId}/${Date.now()}_${picked.name}`
    const { error } = await supabase.storage.from('proofs').upload(path, file, { upsert: true })
    if (error) throw error
    return path
}
