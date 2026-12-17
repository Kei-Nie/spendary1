import { useEffect, useState } from 'react'
import './App.css'
import Account from './Account'
import useExpenses from './useExpenses'

const categories = [ ['餐饮', '#dfad91', '◒'], ['交通', '#a9becb', '↗'], ['购物', '#c1afd0', '◇'], ['娱乐', '#e3c674', '✳'], ['生活', '#a8b99b', '⌂'], ['其他', '#c6bcb0', '…'] ]
const feelings = [['开心', '☺'], ['值得', '♡'], ['平常', '◡'], ['后悔', '☁']]
const dayKey = (date) => `${date.getFullYear()}-${String(date.getMonth()+1).padStart(2,'0')}-${String(date.getDate()).padStart(2,'0')}`
const money = (value) => Number(value).toLocaleString('zh-CN', {minimumFractionDigits:2, maximumFractionDigits:2})
const blank = (date) => ({amount:'', category:'餐饮', note:'', feeling:'', date})

export default function App() {
  const [today] = useState(() => dayKey(new Date()))
  const [date, setDate] = useState(today)
  const cloud = useExpenses()
  const { entries } = cloud
  const [page, setPage] = useState('map')
  const [draft, setDraft] = useState(null)
  const [selected, setSelected] = useState(null)
  const [deleting, setDeleting] = useState(false)
  const [notice, setNotice] = useState('')
  useEffect(() => { window.scrollTo(0, 0) }, [page])
  const current = entries.filter(e => e.date === date)
  const total = current.reduce((sum,e) => sum + e.amount, 0)
  const parsed = new Date(`${date}T12:00:00`)
  function moveDay(delta) { const d = new Date(`${date}T12:00:00`); d.setDate(d.getDate()+delta); setDate(dayKey(d)); setNotice('') }
  function update(key, value) { setDraft(d => ({...d, [key]:value})) }
  async function save(event) {
    event.preventDefault()
    if (!Number.isFinite(Number(draft.amount)) || Number(draft.amount) <= 0) return
    const entry = {...draft, amount:Number(draft.amount), id:draft.id || draft.pendingId || crypto.randomUUID()}
    setDraft({...draft, pendingId:entry.id})
    try {
      if (!await cloud.save(entry, !!draft.id)) return
      setDate(draft.date); setDraft(null); setPage('map'); setNotice('已收好这一笔生活。')
    } catch(error) {setNotice(error.message)}
  }
  useEffect(() => { queueMicrotask(() => {setDraft(null); setSelected(null); setPage('map'); setNotice('')}) }, [cloud.owner])
  async function removeSelected() {
    try {if(await cloud.remove(selected.id)){setSelected(null);setNotice('已删除这笔消费。')}} catch(error){setNotice(error.message)}
  }
  function openEntry(entry) {setSelected(entry); setDeleting(false)}
  return <div className="app-shell">
    <header className="site-header"><a className="brand" href="#" onClick={e=>{e.preventDefault();setPage('map')}}><span className="brand-mark"><i/><i/><i/></span>Spendary<span className="brand-period">.</span></a><span className="header-note">把花费，记成生活。</span><Account /></header>
    <div className="cloud-status" role="status">{!cloud.owner ? '请登录后查看和记录消费；原有浏览器副本会在登录后安全迁移。' : cloud.loading ? '正在同步你的消费记录…' : cloud.error ? <>{cloud.error} <button onClick={cloud.refresh}>重试同步</button></> : ''}</div>
    {notice && <p className="notice" role="status">{notice}</p>}
    {page === 'map' ? <main>
      <section className="intro"><div><span className="eyebrow">A LITTLE EVERYDAY, A LITTLE MORE YOU</span><h1>每一笔，都有生活的形状<span>。</span></h1><p>记录花费，也留住那些小小的感受。</p></div><div className="intro-doodle" aria-hidden="true"><span>✳</span><small>little things matter</small></div></section>
      <div className="journal-grid"><section className="map-card">
        <div className="map-top"><div><span className="eyebrow">DAILY SPENDING MAP</span><h2>我的消费地图</h2></div><span className="pill">{date===today?'今天':`${parsed.getMonth()+1} 月 ${parsed.getDate()} 日`}</span></div>
        <div className="date-nav"><button aria-label="前一天" onClick={()=>moveDay(-1)}>←</button><div><strong>{parsed.getMonth()+1} 月 {parsed.getDate()} 日</strong><span>{parsed.toLocaleDateString('zh-CN',{weekday:'long'})} · {parsed.getFullYear()}</span></div><button aria-label="后一天" onClick={()=>moveDay(1)}>→</button>{date!==today&&<button className="today-link" onClick={()=>setDate(today)}>回到今天</button>}</div>
        <div className={`map-field ${current.length?'has-dots':''}`}>
          {current.length ? <div className="dot-cloud">{current.map((e,i) => {const color=categories.find(c=>c[0]===e.category)[1];return <button key={e.id} className="spending-dot" style={{'--dot-color':color, '--dot-size':`${Math.min(98,44+Math.sqrt(e.amount)*3)}px`, '--tilt':`${(i%3-1)*7}deg`}} aria-label={`${e.category} ¥${money(e.amount)}，查看详情`} onClick={()=>openEntry(e)}><span>¥{Number(e.amount.toFixed(2))}</span></button>})}</div> : <div className="empty-map"><div className="empty-orbit" aria-hidden="true"><i/><i/><i/><span>＋</span></div><h3>今天的故事，还等你落笔</h3><p>记下第一笔消费，<br/>让生活在这里，慢慢长成一张地图。</p><button className="text-link" disabled={!cloud.owner || cloud.loading || cloud.busy || !!cloud.error} onClick={()=>{setDraft(draft||blank(date));setNotice('');setPage('form')}}>从第一颗圆点开始 ↗</button></div>}
          <span className="map-caption">一颗圆点，一笔生活。</span>
        </div>
        <div className="legend">{categories.map(c=><span key={c[0]}><i style={{background:c[1]}}/>{c[0]}</span>)}</div><div className="map-footnote"><span>颜色代表分类</span><span>圆点越大，花费越多</span></div>
      </section>
      <aside className="side-column"><section className="summary-card"><span className="eyebrow">TODAY, IN NUMBERS</span><h2>这一天的小计</h2><div className="total"><span>¥</span>{money(total)}</div><div className="summary-line"><span>共记录 <strong>{current.length}</strong> 笔消费</span><span className="tiny-flower">✳</span></div><button className="primary" disabled={!cloud.owner || cloud.loading || cloud.busy || !!cloud.error} onClick={()=>{setDraft(draft||blank(date));setNotice('');setPage('form')}}><span>＋</span>{draft?'继续记录':'记一笔消费'}<span>↗</span></button><p className="gentle-note">不用每一笔都完美，只要开始记录。</p></section>
      <section className="entries-card"><div className="section-title"><h2>生活的明细</h2><span>{String(current.length).padStart(2,'0')}</span></div>{current.length ? <ul className="entry-list">{current.map(e=><li key={e.id}><button onClick={()=>openEntry(e)}><span className="category-icon" style={{background:categories.find(c=>c[0]===e.category)[1]}}>{categories.find(c=>c[0]===e.category)[2]}</span><span className="entry-copy"><strong>{e.category}</strong><small>{e.note||e.feeling||'一笔日常，一点生活'}</small></span><strong className="entry-price">¥{money(e.amount)}</strong></button></li>)}</ul>:<div className="empty-list"><span>≋</span><p>还没有消费记录</p><small>平淡的一天，也值得被记住。</small></div>}</section><div className="quote"><span>“</span>花在哪里，也是在乎什么。<small>A small note to yourself.</small></div></aside></div>

    </main> : <main className="form-main"><button className="back-link" onClick={()=>setPage('map')}>← 返回消费地图</button><div className="form-heading"><span className="eyebrow">A MOMENT WORTH REMEMBERING</span><h1>{draft.id?'编辑这一笔':'记下一笔生活'}<span>。</span></h1><p>花了多少，为什么花，当时是什么心情？</p></div><form className="entry-form" onSubmit={save}><label className="field-label" htmlFor="amount">消费金额 <span>必填</span></label><div className="amount-input"><span>¥</span><input id="amount" type="number" inputMode="decimal" min="0.01" max="999999999" step="0.01" placeholder="0.00" required value={draft.amount} onChange={e=>update('amount',e.target.value)}/></div><fieldset><legend>消费分类</legend><div className="category-options">{categories.map(c=><button type="button" key={c[0]} aria-pressed={draft.category===c[0]} className={draft.category===c[0]?'chosen':''} onClick={()=>update('category',c[0])}><span style={{background:c[1]}}>{c[2]}</span>{c[0]}</button>)}</div></fieldset><label className="field-label" htmlFor="date">记录日期</label><input className="date-input" id="date" type="date" required value={draft.date} onChange={e=>update('date',e.target.value)}/><label className="field-label note-label" htmlFor="note">写两句 <span>选填 · 留住这个瞬间</span></label><textarea id="note" placeholder="一杯让下午变好的咖啡，或是一份期待已久的礼物……" maxLength={300} value={draft.note} onChange={e=>update('note',e.target.value)}/><div className="char-count">{draft.note.length} / 300</div><fieldset><legend>这笔消费，让你觉得 <span>选填</span></legend><div className="feeling-options">{feelings.map(f=><button type="button" key={f[0]} aria-pressed={draft.feeling===f[0]} className={draft.feeling===f[0]?'chosen':''} onClick={()=>update('feeling',draft.feeling===f[0]?'':f[0])}><span>{f[1]}</span>{f[0]}</button>)}</div></fieldset><button className="primary save-button" type="submit" disabled={!cloud.owner || cloud.loading || cloud.busy || !!cloud.error}>收好这一笔 <span>↗</span></button><p className="gentle-note">每个小小的选择，都组成了你的生活。</p></form></main>}
    {page === 'map' && <div className="mobile-add"><button className="primary" disabled={!cloud.owner || cloud.loading || cloud.busy || !!cloud.error} onClick={()=>{setDraft(draft||blank(date));setNotice('');setPage('form')}}>＋ {draft?'继续记录':'记一笔消费'} <span>↗</span></button></div>}
    <footer><span>Spendary · 消费有迹，生活有形</span><span>慢慢记录，好好生活 <i>✳</i></span></footer>
    {selected&&<div className="modal-backdrop" onClick={()=>setSelected(null)}><section className="detail-modal" role="dialog" aria-modal="true" aria-labelledby="detail-title" onClick={e=>e.stopPropagation()} onKeyDown={e=>{if(e.key==='Escape')setSelected(null); if(e.key==='Tab'){const buttons=[...e.currentTarget.querySelectorAll('button')];const first=buttons[0],last=buttons[buttons.length-1];if(e.shiftKey&&document.activeElement===first){e.preventDefault();last.focus()}else if(!e.shiftKey&&document.activeElement===last){e.preventDefault();first.focus()}}}}><button autoFocus className="close-button" aria-label="关闭详情" onClick={()=>setSelected(null)}>×</button><span className="eyebrow">A LITTLE PIECE OF YOUR DAY</span><h2 id="detail-title">{selected.category}</h2><div className="detail-amount">¥{money(selected.amount)}</div><p className="detail-date">{selected.date} {selected.feeling&&` · ${selected.feeling}`}</p><p className="detail-note">{selected.note||'一笔日常，一点生活。'}</p>{deleting?<div className="delete-confirm"><p>要删除这颗圆点吗？</p><button className="danger" disabled={cloud.busy} onClick={removeSelected}>确认删除</button><button onClick={()=>setDeleting(false)}>保留</button></div>:<div className="detail-actions"><button onClick={()=>{setDraft({...selected});setSelected(null);setPage('form')}}>编辑记录 ↗</button><button className="danger" onClick={()=>setDeleting(true)}>删除</button></div>}</section></div>}
  </div>
}
