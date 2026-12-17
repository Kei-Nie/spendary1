import { supabase, userDatabase } from './supabase'

const categoryCodes = {餐饮:'food',交通:'travel',购物:'shopping',娱乐:'entertainment',生活:'life',其他:'other'}
const feelingCodes = {开心:'happy',值得:'worthwhile',平常:'neutral',后悔:'regret'}
export const LOCAL_KEY = 'spendary.entries.v1'
const CLAIM_KEY = 'spendary.migration.owner.v1'
const fields = 'id,owner_id,cents,category,note,feeling,expense_date,created_at'
export function toRow(entry) {
  const cents = Math.round(Number(entry.amount)*100)
  if (!Number.isSafeInteger(cents) || cents<1 || cents>99999999999 || !categoryCodes[entry.category]
    || typeof entry.note !== 'string' || [...entry.note].length>300
    || (entry.feeling && !feelingCodes[entry.feeling]) || !/^\d{4}-\d{2}-\d{2}$/.test(entry.date)) throw new Error('记录格式不正确，浏览器副本已保留。')
  return {id:entry.id,cents,category:categoryCodes[entry.category],note:entry.note||null,feeling:feelingCodes[entry.feeling]||null,expense_date:entry.date}
}
function fromRow(row) {
  return {id:row.id,amount:Number(row.cents)/100,category:Object.keys(categoryCodes).find(k=>categoryCodes[k]===row.category),note:row.note||'',feeling:Object.keys(feelingCodes).find(k=>feelingCodes[k]===row.feeling)||'',date:row.expense_date}
}
function check(error) { if(error) throw new Error('云端操作失败，请检查登录状态或网络后重试。') }
export async function readExpenses(owner) {
  const db=await userDatabase(owner)
  const rows=[]
  for(let offset=0;;offset+=500) {
    const {data,error}=await db.from('expenses').select(fields).eq('owner_id',owner).order('created_at').order('id').range(offset,offset+499)
    check(error); rows.push(...data)
    if(data.length<500) return rows.map(fromRow)
  }
}
export async function writeExpense(entry,owner,editing) {
  const db=await userDatabase(owner)
  const row=toRow(entry)
  let query
  if(editing) {
    const {id,...content}=row
    query=db.from('expenses').update(content).eq('id',id).eq('owner_id',owner)
  } else query=db.from('expenses').insert(row)
  let {data,error}=await query.select(fields).single()
  if(!editing && error?.code==='23505') {
    const existing=await db.from('expenses').select(fields).eq('id',row.id).eq('owner_id',owner).single()
    check(existing.error)
    if(Object.keys(row).some(k=>existing.data[k]!==row[k])) throw new Error('记录 ID 已存在且内容不同，请刷新后重试。')
    data=existing.data;error=null
  }
  check(error); if(data.owner_id!==owner) throw new Error('账号已切换，请重试。')
  return fromRow(data)
}
export async function deleteExpense(id,owner) {
  const db=await userDatabase(owner)
  const {data,error}=await db.from('expenses').delete().eq('id',id).eq('owner_id',owner).select('id')
  check(error); if(data.length!==1) throw new Error('记录已变化，请刷新后重试。')
}
async function migrate(owner) {
  const raw=localStorage.getItem(LOCAL_KEY)
  if(!raw) return
  const entries=JSON.parse(raw)
  if(!Array.isArray(entries)) throw new Error('本地记录格式无法识别，浏览器副本已保留。')
  if(!entries.length) {localStorage.removeItem(LOCAL_KEY);return}
  const claim=localStorage.getItem(CLAIM_KEY)
  if(claim && claim!==owner) throw new Error('此浏览器副本属于另一个迁移账号，请登录原账号继续迁移。')
  const db=await userDatabase(owner)
  const rows=entries.map(toRow)
  if(rows.some(r=>!/^([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})$/i.test(r.id))) throw new Error('本地记录 ID 无效，浏览器副本已保留。')
  localStorage.setItem(CLAIM_KEY,owner)
  for(const row of rows) {
    const {data:{user},error:authError}=await supabase.auth.getUser()
    if(authError || user?.id!==owner) throw new Error('账号已变化，本地副本已保留。')
    let {data,error}=await db.from('expenses').select(fields).eq('id',row.id).eq('owner_id',owner).maybeSingle()
    check(error)
    if(!data) {
      const result=await db.from('expenses').insert(row).select(fields).single()
      if(result.error?.code==='23505') {
        const retry=await db.from('expenses').select(fields).eq('id',row.id).eq('owner_id',owner).single()
        check(retry.error); data=retry.data
      } else {check(result.error);data=result.data}
    }
    if(!data || data.owner_id!==owner || Object.keys(row).some(k=>data[k]!==row[k])) throw new Error('云端记录与浏览器副本不一致，副本已保留，请勿重复导入。')
  }
  // Only clear the exact snapshot that was confirmed in the cloud.
  if(localStorage.getItem(LOCAL_KEY)===raw) localStorage.removeItem(LOCAL_KEY)
}
let migrationQueue=Promise.resolve()
export function migrateLocalExpenses(owner) {
  const run=()=>navigator.locks ? navigator.locks.request('spendary-local-migration',()=>migrate(owner)) : migrate(owner)
  const task=migrationQueue.then(run,run)
  migrationQueue=task.catch(()=>{})
  return task
}
