import {registerHooks} from 'node:module';
import test from 'node:test';
import assert from 'node:assert/strict';
const hooks=registerHooks({
  resolve(s,c,next){
    if(c.parentURL?.endsWith('/lib/sync.ts') && s==='./api')
      return {shortCircuit:true,url:'data:text/javascript,export const API_BASE_URL="",TOKEN_KEYS={ACCESS:"access"},syncApi=globalThis.syncFixture'};
    if(s==='./storage'||s==='./constants') return next(s+'.ts',c);
    return next(s,c);
  }
});
const values=new Map();
globalThis.window={localStorage:{getItem:key=>values.get(key)??null,setItem:(k,v)=>values.set(k,v),removeItem:k=>values.delete(k)}};
globalThis.localStorage=window.localStorage;
const api=globalThis.syncFixture={};
const {SyncService,loadCollections,saveCollections,loadQueue,saveQueue,buildPayload,mapServerData,clearCollections}=await import('../src/lib/sync.ts');
const {storage}=await import('../src/lib/storage.ts');
const {calculateFortune}=await import('../src/lib/format.ts');
hooks.deregister();
const fixture=()=>{
  values.clear();storage.set('access','token');
  api.pull=async()=>({changes:[],meta:{hasMore:false}});
  api.push=async ops=>({results:ops,errors:[]});
  return new SyncService();
};
test('Rappel historique, conflit et conservation du titre',async()=>{
  const service=fixture();
  const n={id:'9',kind:'rappel',title:'2026-12-01',clientUpdatedAt:123,remindAt:1000};
  saveCollections({...loadCollections(),intel_note:[n]});
  assert.equal(loadCollections().intel_note[0].kind,'reminder');
  assert.equal(buildPayload('intel_note',n).kind,'reminder');
  saveQueue([{id:'q',entity:'intel_note',localId:'9',payload:n,operation:'UPDATE',retries:0}]);
  api.push=async ([op])=>{
    assert.equal(op.payload.kind,'reminder');
    return {results:[{...op,status:'conflict_server_wins',serverData:{...n,localId:9,kind:'reminder',clientUpdatedAt:456}}],errors:[]};
  };
  assert.equal(await service.sync(),true);
  const stored=loadCollections().intel_note[0];
  assert.equal(stored.clientUpdatedAt,456);
  assert.equal(stored.title,n.title);
});
test('Champs communs sur aller et retour',()=>{
  for(const [entity,fields] of Object.entries({transaction:{expenseKind:'fixed',moduleType:'recurring'},savings_goal:{status:'archived'},business_profile:{logo:'logo'},intel_note:{clientUpdatedAt:456},activity_recette:{invoiceId:'55'}})){
    const payload=buildPayload(entity,{...fields,id:'3',spaceId:'local'});
    assert.deepEqual(mapServerData(entity,payload),{...fields,id:'3'});
  }
  assert.equal(mapServerData('activity_recette',{localId:2,invoiceId:55}).invoiceId,'55');
});
test('Aucun acquittement implicite ou attribué au mauvais lot',async()=>{
 for(const batchId of [undefined,'lot_001']){
  const service=fixture();
  saveQueue([{id:'q',entity:'transaction',localId:'9',payload:{},operation:'INSERT',retries:0,batchId,batchSize:1}]);
  api.push=async()=>({results:batchId?[{entity:'transaction',localId:'10'}]:[],errors:[],batchId});
  assert.equal(await service.sync(),false);
  assert.ok(!loadQueue()[0].syncedAt);
 }
});
test('Chaque push reçoit l’identifiant persistant de cet appareil',async()=>{
 const service=fixture();
 storage.set('device_id','device-test-web');
 saveQueue([{id:'q',entity:'transaction',localId:'9',payload:{amount:1200},operation:'INSERT',retries:0}]);
 let sent;
 api.push=async ops=>{sent=ops;return {results:ops,errors:[]};};
 assert.equal(await service.sync(),true);
 assert.equal(sent[0].payload.deviceId,'device-test-web');
});
test('Les écritures différées ne rejoignent pas la session suivante',async()=>{
 const service=fixture();
 api.pull=async()=>{clearCollections();return {changes:[{entity:'transaction',operation:'INSERT',data:{localId:1}}]}};
 assert.equal(await service.sync(),false);
 assert.equal(loadCollections().transaction.length,0);
});
test('Deux pages, 222 mouvements, solde et retrait libre, puis rejeu',async()=>{
 const service=fixture();
 const changes=Array.from({length:220},(_,i)=>({entity:'transaction',operation:'INSERT',data:{localId:i+1,date:1,type:'revenu',amount:1000}}));
 for(const [id,type,amount] of [[221,'depense',30000],[222,'retrait_epargne',10000]])
   changes.push({entity:'transaction',operation:'INSERT',data:{localId:id,type,amount,category:'Épargne',moduleType:'personal',date:id}});
 api.pull=async({cursor})=>cursor?{changes:changes.slice(200),meta:{hasMore:false,nextCursor:'end'}}:{changes:changes.slice(0,200),meta:{hasMore:true,nextCursor:'p2'}};
 for(let i=0;i<2;i++){
   assert.equal(await service.sync(true),true);
   const {transaction}=loadCollections();
   assert.equal(transaction.length,222);
   const fortune=calculateFortune(transaction,[]);
   assert.equal(fortune.savings,20000);assert.equal(fortune.available,200000);
 }
});
