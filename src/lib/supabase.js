import { createClient } from '@supabase/supabase-js'

// Public client configuration; never use a secret or service-role key here.
const projectUrl = import.meta.env.VITE_SUPABASE_URL
const publishableKey = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY
if (!projectUrl || !publishableKey?.startsWith('sb_publishable_')) {
  throw new Error('请配置 VITE_SUPABASE_URL 和 VITE_SUPABASE_PUBLISHABLE_KEY。')
}
export const supabase = createClient(projectUrl, publishableKey)

// Bind every operation to the initiating session, even if another tab switches accounts.
export async function userDatabase(owner) {
  const { data: { session }, error } = await supabase.auth.getSession()
  if (error || session?.user.id !== owner) throw new Error('账号已变化，请重新登录后重试。')
  return createClient(projectUrl, publishableKey, {
    accessToken: async () => session.access_token,
  })
}
