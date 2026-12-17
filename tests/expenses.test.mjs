import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { SourceTextModule, SyntheticModule, createContext } from 'node:vm'

const source = await readFile(new URL('../src/lib/expenses.js', import.meta.url), 'utf8')
const key='spendary.entries.v1'
const one={id:'7c155a0a-be65-44df-a603-34d5ff3efc21',amount:12.34,category:'娱乐',note:'test',feeling:'开心',date:'2026-12-16'}
const two={...one,id:'7c155a0a-be65-44df-a603-34d5ff3efc22'}
async function fixture(entries) {
  const storage=new Map([[key,JSON.stringify(entries)]])
  const rows=new Map()
  let owner='user-a', failId=null, inserts=0
  const db={from(){
    let id,filterOwner,row,insert=false
    const query={select(){return query},eq(k,v){if(k==='id')id=v;if(k==='owner_id')filterOwner=v;return query},
      insert(value){row=value;insert=true;return query},
      async single(){if(insert){if(row.id===failId)return {error:{code:'offline'}};inserts++;const result={...row,owner_id:owner};rows.set(row.id,result);return {data:result}}
        return query.maybeSingle()},
      async maybeSingle(){const result=rows.get(id);return {data:result?.owner_id===filterOwner?result:null}}
    };return query
  }}
  const context=createContext({localStorage:{getItem:k=>storage.get(k)??null,setItem:(k,v)=>storage.set(k,v),removeItem:k=>storage.delete(k)},navigator:{},console})
  const dependencies=new SyntheticModule(['supabase','userDatabase'],function(){this.setExport('supabase',{auth:{getUser:async()=>({data:{user:{id:owner}}})}});this.setExport('userDatabase',async expected=>{assert.equal(expected,owner);return db})},{context})
  const module=new SourceTextModule(source,{context})
  await module.link(()=>dependencies);await module.evaluate()
  return {api:module.namespace,storage,rows,setOwner:v=>owner=v,setFailure:v=>failId=v,get inserts(){return inserts}}
}
test('migration confirms exact values before removing snapshot; repeat is idempotent',async()=>{
  const f=await fixture([one]);await f.api.migrateLocalExpenses('user-a')
  assert.equal(f.storage.has(key),false);assert.equal(f.rows.get(one.id).cents,1234)
  assert.equal(f.rows.get(one.id).category,'entertainment');assert.equal(f.rows.get(one.id).feeling,'happy')
  await f.api.migrateLocalExpenses('user-a');assert.equal(f.inserts,1)
})
test('interrupted migration retains all local data and retries without duplicates',async()=>{
  const f=await fixture([one,two]);f.setFailure(two.id)
  await assert.rejects(f.api.migrateLocalExpenses('user-a'))
  assert.equal(JSON.parse(f.storage.get(key)).length,2);assert.equal(f.rows.size,1)
  f.setFailure(null);await f.api.migrateLocalExpenses('user-a')
  assert.equal(f.rows.size,2);assert.equal(f.inserts,2);assert.equal(f.storage.has(key),false)
})
test('another account cannot claim a partially migrated browser snapshot',async()=>{
  const f=await fixture([one,two]);f.setFailure(two.id)
  await assert.rejects(f.api.migrateLocalExpenses('user-a'));f.setOwner('user-b')
  await assert.rejects(f.api.migrateLocalExpenses('user-b'));assert.equal(f.rows.size,1);assert.ok(f.storage.has(key))
})
test('conflicting cloud content and invalid local records preserve the browser copy',async()=>{
  const f=await fixture([one]);f.rows.set(one.id,{...f.api.toRow(one),owner_id:'user-a',cents:999})
  await assert.rejects(f.api.migrateLocalExpenses('user-a'));assert.ok(f.storage.has(key));assert.equal(f.inserts,0)
  const invalid=await fixture([{...one,category:'invalid'}]);await assert.rejects(invalid.api.migrateLocalExpenses('user-a'));assert.ok(invalid.storage.has(key))
})
