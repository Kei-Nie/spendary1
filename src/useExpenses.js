import { useCallback, useEffect, useRef, useState } from 'react'
import { supabase } from './lib/supabase'
import { deleteExpense, migrateLocalExpenses, readExpenses, writeExpense } from './lib/expenses'

export default function useExpenses() {
  const [owner,setOwner]=useState(null)
  const ownerRef=useRef(null)
  const [snapshot,setSnapshot]=useState({owner:null,entries:[]})
  const [loading,setLoading]=useState(true)
  const [busy,setBusy]=useState(false)
  const busyRef=useRef(false)
  const [error,setError]=useState('')
  useEffect(()=>{
    const {data:{subscription}}=supabase.auth.onAuthStateChange((_event,session)=>{
      const next=session?.user?.id??null
      if(ownerRef.current!==next) {
        ownerRef.current=next;setLoading(!!next);setOwner(next);setSnapshot({owner:null,entries:[]});setError('')
      }
      if(!next)setLoading(false)
    })
    return ()=>subscription.unsubscribe()
  },[])
  const refresh=useCallback(async()=>{
    if(!owner)return
    setLoading(true);setError('')
    try {
      await migrateLocalExpenses(owner)
      const entries=await readExpenses(owner)
      if(ownerRef.current===owner)setSnapshot({owner,entries})
    } catch(e) {if(ownerRef.current===owner)setError(e.message||'无法加载消费记录，请重试。')}
    finally {if(ownerRef.current===owner)setLoading(false)}
  },[owner])
  useEffect(()=>{queueMicrotask(()=>void refresh())},[refresh])
  async function mutate(action) {
    const id=ownerRef.current
    if(!id)throw new Error('请先登录，再记录消费。')
    if(loading||busyRef.current||error)throw new Error('请等待加载完成，或先重试同步。')
    busyRef.current=true;setBusy(true)
    try {return await action(id)}finally{busyRef.current=false;setBusy(false)}
  }
  const save=(entry,editing)=>mutate(async id=>{
    const saved=await writeExpense(entry,id,editing)
    if(ownerRef.current!==id)return false
    setSnapshot(old=>({owner:id,entries:editing?old.entries.map(e=>e.id===saved.id?saved:e):[...old.entries,saved]}))
    return true
  })
  const remove=entryId=>mutate(async id=>{
    await deleteExpense(entryId,id)
    if(ownerRef.current!==id)return false
    setSnapshot(old=>({owner:id,entries:old.entries.filter(e=>e.id!==entryId)}))
    return true
  })
  return {owner,entries:snapshot.owner===owner?snapshot.entries:[],loading,busy,error,refresh,save,remove}
}
