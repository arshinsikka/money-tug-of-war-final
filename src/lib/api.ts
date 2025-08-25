import { supabase } from './supabase'

/* ---------------- Users / Pair basics ---------------- */

export type PairRow = {
    id: string
    user_a: string
    user_b: string
    active: boolean
}

export type Profile = { id: string; display_name: string | null; avatar_url: string | null }

export async function getCurrentUserId() {
    const { data } = await supabase.auth.getUser()
    return data.user?.id ?? null
}

export async function getActivePairId(): Promise<string | null> {
    const uid = await getCurrentUserId()
    if (!uid) return null
    const { data, error } = await supabase
        .from('pairs')
        .select('id, user_a, user_b, active')
        .or(`user_a.eq.${uid},user_b.eq.${uid}`)
        .eq('active', true)
        .limit(1)
    if (error) throw error
    return data?.[0]?.id ?? null
}

export async function getPairInfo() {
    const uid = await getCurrentUserId()
    if (!uid) return { pairId: null, me: null as string | null, friend: null as string | null }

    const { data, error } = await supabase
        .from('pairs')
        .select('id, user_a, user_b, active')
        .or(`user_a.eq.${uid},user_b.eq.${uid}`)
        .eq('active', true)
        .limit(1)

    if (error) throw error
    const row = data?.[0]
    if (!row) return { pairId: null, me: uid, friend: null }
    const friend = row.user_a === uid ? row.user_b : row.user_b === uid ? row.user_a : null
    return { pairId: row.id as string, me: uid, friend }
}

export async function getProfile(userId: string): Promise<Profile | null> {
    const { data, error } = await supabase
        .from('profiles')
        .select('id, display_name, avatar_url')
        .eq('id', userId)
        .single()
    if (error) return null
    return data as Profile
}

/* ---------------- Invites (pairing) ---------------- */

export async function generateInvite(): Promise<string> {
    const { data, error } = await supabase.rpc('generate_invite')
    if (error) throw error
    return String(data)
}

export async function acceptInvite(code: string): Promise<string> {
    const { data, error } = await supabase.rpc('accept_invite', { _code: code })
    if (error) throw error
    return String(data) // pair_id
}

/* ---------------- Tasks ---------------- */

export type TaskRow = {
    id: string
    pair_id: string
    owner_id: string
    title: string
    category: 'work' | 'study' | 'fitness' | 'habit' | 'other'
    due_ts: string
    repeat_rule: string | null
    requires_proof: boolean
    penalty_cents: number
    status: 'pending' | 'completed' | 'missed'
    completed_ts: string | null
    proof_url: string | null
    created_at: string
}

export async function listTasks(pairId: string): Promise<TaskRow[]> {
    const { data, error } = await supabase
        .from('tasks')
        .select('*')
        .eq('pair_id', pairId)
        .order('due_ts', { ascending: true })
    if (error) throw error
    return data as TaskRow[]
}

export async function addTask(params: {
    pairId: string
    title: string
    category?: TaskRow['category']
    minutesFromNow?: number
    penaltyCents?: number
    requiresProof?: boolean
}) {
    const uid = await getCurrentUserId()
    if (!uid) throw new Error('No user')

    const due = new Date()
    const mins = params.minutesFromNow ?? 60
    due.setMinutes(due.getMinutes() + mins)

    const { error } = await supabase.from('tasks').insert({
        pair_id: params.pairId,
        owner_id: uid,
        title: params.title,
        category: params.category ?? 'other',
        due_ts: due.toISOString(),
        requires_proof: params.requiresProof ?? false,
        penalty_cents: params.penaltyCents ?? 100,
    })
    if (error) throw error
}

export async function getTask(taskId: string) {
    const { data, error } = await supabase.from('tasks').select('*').eq('id', taskId).single()
    if (error) throw error
    return data as TaskRow
}

export async function completeTask(taskId: string) {
    const { error } = await supabase.from('tasks').update({ status: 'completed' }).eq('id', taskId)
    if (error) throw error
}

/* ---- Proof uploads (uses helpers from upload.ts via TasksScreen) ---- */
import { uploadProof } from './upload'
export async function completeTaskWithPhoto(taskId: string, pairId: string) {
    const path = await uploadProof(pairId, taskId)
    if (!path) return
    const { error } = await supabase.from('tasks').update({ status: 'completed', proof_url: path }).eq('id', taskId)
    if (error) throw error
}
export async function getProofSignedUrl(storagePath: string) {
    const { data, error } = await supabase.storage.from('proofs').createSignedUrl(storagePath, 3600)
    if (error) throw error
    return data.signedUrl
}

/* ---------------- Current balance (view) ---------------- */

export type CurrentBalanceRow = { pair_id: string; user_a_cents: number; user_b_cents: number }

export async function getCurrentBalance(pairId: string): Promise<CurrentBalanceRow | null> {
    const { data, error } = await supabase.from('current_balance').select('*').eq('pair_id', pairId).single()
    if (error) {
        // if no rows yet, treat as zeros
        return { pair_id: pairId, user_a_cents: 0, user_b_cents: 0 }
    }
    return data as CurrentBalanceRow
}

/* ---------------- Reminders ---------------- */

export type ReminderRow = { id: string; task_id: string; user_id: string; offset_minutes: number }

export async function addReminder(taskId: string, userId: string, offsetMinutes: number) {
    const { error } = await supabase.from('reminders').insert({
        task_id: taskId,
        user_id: userId,
        offset_minutes: offsetMinutes,
    })
    if (error) throw error
}

export async function listRemindersForTask(taskId: string): Promise<ReminderRow[]> {
    const { data, error } = await supabase.from('reminders').select('*').eq('task_id', taskId)
    if (error) throw error
    return data as ReminderRow[]
}

/* ---------------- Week recap + settle ---------------- */

export type WeekRecap = {
    weekStart: string
    weekEnd: string
    youCompleted: number
    youMissed: number
    friendCompleted: number
    friendMissed: number
    byCategory: { category: string; gained_cents: number; lost_cents: number }[]
}

export async function settleCurrentWeek(pairId: string) {
    const { error } = await supabase.rpc('settle_current_week', { _pair_id: pairId })
    if (error) throw error
}

export async function getWeekRecap(pairId: string, me: string): Promise<WeekRecap> {
    // get week bounds from the DB
    const { data: wb, error: e1 } = await supabase.rpc('week_bounds', { ts: new Date().toISOString() })
    if (e1 || !wb?.[0]) throw e1 || new Error('week bounds error')
    const weekStart: string = wb[0].week_start
    const weekEnd: string = wb[0].week_end

    // tasks this week
    const { data: tasks, error: e2 } = await supabase
        .from('tasks')
        .select('id, owner_id, category, status, due_ts')
        .eq('pair_id', pairId)
        .gte('due_ts', weekStart)
        .lte('due_ts', new Date(new Date(weekEnd).getTime() + 24 * 3600 * 1000 - 1).toISOString())
    if (e2) throw e2

    const youCompleted = tasks?.filter((t) => t.owner_id === me && t.status === 'completed').length ?? 0
    const youMissed = tasks?.filter((t) => t.owner_id === me && t.status === 'missed').length ?? 0
    const friendCompleted = tasks?.filter((t) => t.owner_id !== me && t.status === 'completed').length ?? 0
    const friendMissed = tasks?.filter((t) => t.owner_id !== me && t.status === 'missed').length ?? 0

    // category totals from balance_logs via tasks join
    const { data: catRows, error: e3 } = await supabase
        .from('tasks')
        .select('category, balance_logs(amount_cents, to_user, from_user)')
        .eq('pair_id', pairId)
        .gte('due_ts', weekStart)
        .lte('due_ts', new Date(new Date(weekEnd).getTime() + 24 * 3600 * 1000 - 1).toISOString())
        .order('category', { ascending: true })
    if (e3) throw e3

    const byCategory: WeekRecap['byCategory'] = []
    const bucket: Record<string, { gained: number; lost: number }> = {}
        ; (catRows ?? []).forEach((row: any) => {
            const cat = row.category
            if (!bucket[cat]) bucket[cat] = { gained: 0, lost: 0 }
                ; (row.balance_logs ?? []).forEach((bl: any) => {
                    if (bl.to_user === me) bucket[cat].gained += bl.amount_cents
                    if (bl.from_user === me) bucket[cat].lost += bl.amount_cents
                })
        })
    Object.entries(bucket).forEach(([category, v]) => {
        byCategory.push({ category, gained_cents: v.gained, lost_cents: v.lost })
    })

    return { weekStart, weekEnd, youCompleted, youMissed, friendCompleted, friendMissed, byCategory }
}
