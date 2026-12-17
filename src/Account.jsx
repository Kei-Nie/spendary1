import { useEffect, useState } from 'react'
import { supabase } from './lib/supabase'

function errorMessage(error) {
  if (error.status >= 500) return '账号服务暂时不可用，请稍后再试。'
  if (error.code === 'invalid_credentials') return '邮箱或密码不正确，请重试。'
  if (error.code === 'email_not_confirmed') return '请先在邮箱中确认注册，再登录。'
  if (error.code === 'user_already_exists') return '该邮箱已注册，请切换到登录。'
  if (error.status === 429) return '操作太频繁，请稍后再试。'
  if (error.code === 'weak_password') return '密码强度不足，请使用更长、更复杂的密码。'
  if (error.code === 'email_address_invalid') return '请使用有效的邮箱地址。'
  if (error.code === 'signup_disabled') return '当前项目暂未开放注册。'
  return '暂时无法完成操作，请检查网络或稍后重试。'
}

export default function Account() {
  const [user, setUser] = useState(null)
  const [ready, setReady] = useState(false)
  const [mode, setMode] = useState(null)
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [repeat, setRepeat] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [message, setMessage] = useState('')

  useEffect(() => {
    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, session) => {
      setUser(session?.user ?? null)
      setReady(true)
    })
    supabase.auth.getSession().then(({ error }) => {
      if (error) setError('无法恢复登录状态，请重新登录。')
      setReady(true)
    }).catch(() => setReady(true))
    return () => subscription.unsubscribe()
  }, [])

  function open(next) { setMode(next); setPassword(''); setRepeat(''); setError(''); setMessage('') }
  async function submit(event) {
    event.preventDefault()
    if (busy) return
    setError(''); setMessage('')
    if (mode === 'signup' && password !== repeat) {setError('两次输入的密码不一致，请重新确认。'); return}
    setBusy(true)
    try {
      const { data, error } = mode === 'signup'
        ? await supabase.auth.signUp({ email: email.trim(), password })
        : await supabase.auth.signInWithPassword({ email: email.trim(), password })
      if (error) {setError(errorMessage(error)); return}
      setPassword(''); setRepeat('')
      if (data.session) {setUser(data.session.user); setMode(null)}
      else {setMessage('注册请求已提交。如邮箱可用于注册，请查收确认邮件，完成验证后回来登录。'); setMode('login')}
    } catch {setError('网络连接失败，请稍后再试。')}
    finally {setBusy(false)}
  }
  async function logout() {
    setBusy(true); setError('')
    try {
      const { error } = await supabase.auth.signOut({scope:'local'})
      if (error) {setError(errorMessage(error)); return}
      setUser(null)
    } catch {setError('退出失败，请检查网络后重试。')}
    finally {setBusy(false)}
  }
  return <div className="account">
    {user ? <><span className="account-email" title={user.email}>{user.email}</span><button disabled={busy} onClick={logout}>{busy?'退出中…':'退出登录'}</button></> : <button disabled={!ready} onClick={()=>open('login')}>{ready?'登录 / 创建账号':'加载账号…'}</button>}
    {!mode && error && <span className="account-error" role="alert">{error}</span>}
    {mode && <div className="modal-backdrop" onClick={()=>{if(!busy)setMode(null)}}><section className="detail-modal auth-modal" role="dialog" aria-modal="true" aria-labelledby="auth-title" onClick={e=>e.stopPropagation()} onKeyDown={e=>{if(e.key==='Escape'&&!busy)setMode(null);if(e.key==='Tab'){const items=[...e.currentTarget.querySelectorAll('button:not(:disabled), input')];const first=items[0],last=items.at(-1);if(e.shiftKey&&document.activeElement===first){e.preventDefault();last.focus()}else if(!e.shiftKey&&document.activeElement===last){e.preventDefault();first.focus()}}}}>
      <button className="close-button" aria-label="关闭账号窗口" disabled={busy} onClick={()=>setMode(null)}>×</button>
      <span className="eyebrow">YOUR LITTLE CORNER</span><h2 id="auth-title">{mode==='signup'?'创建 Spendary 账号':'欢迎回到 Spendary'}</h2>
      <p className="auth-intro">记录生活，从这里开始。</p>
      <form onSubmit={submit}>
        <label htmlFor="auth-email">邮箱</label><input autoFocus id="auth-email" type="email" autoComplete="email" required value={email} disabled={busy} onChange={e=>setEmail(e.target.value)}/>
        <label htmlFor="auth-password">密码{mode==='signup'&&<small>至少 6 位</small>}</label><input id="auth-password" type="password" autoComplete={mode==='signup'?'new-password':'current-password'} minLength={mode==='signup'?6:undefined} required disabled={busy} value={password} onChange={e=>setPassword(e.target.value)}/>
        {mode==='signup'&&<><label htmlFor="auth-repeat">再次输入密码</label><input id="auth-repeat" type="password" autoComplete="new-password" required disabled={busy} value={repeat} onChange={e=>setRepeat(e.target.value)} aria-invalid={!!repeat&&repeat!==password}/></>}
        {error&&<p className="auth-error" role="alert">{error}</p>}{message&&<p className="auth-message" role="status">{message}</p>}
        <button className="primary" disabled={busy} type="submit">{busy?'处理中…':mode==='signup'?'创建账号':'登录'}</button>
      </form>
      <button className="auth-switch" disabled={busy} onClick={()=>open(mode==='signup'?'login':'signup')}>{mode==='signup'?'已有账号？登录':'还没有账号？创建账号'}</button>
      <p className="gentle-note">消费记录安全保存在云端，仅你本人可访问。</p>
    </section></div>}
  </div>
}
