import test from 'node:test';
import assert from 'node:assert/strict';
import * as b from '../src/lib/intelBatch.mjs';
const market="J'ai pris du riz à 15 000, de l'huile à 5 000 et deux montres à 3 000.";
const turns=[
 ['J’ai acheté une montre','montre'],['Je viens de prendre une veste','veste'],['J’ai pris du riz','riz'],['J’ai acheté le pain','pain'],['J’ai achter un sac','sac'],['J’ai acheté une chemise','chemise'],['J’ai pris le taxi','taxi'],['J’ai acheté une carte','carte'],['J’ai payé le repas','repas'],['J’ai acheté une robe','robe']
];
for(const [start,label] of turns){
 for(const [ending,amount] of [['',0],[' à 3k',3000],[' pour 4 500 F',4500],[' 800 aujourd’hui',800],[' à 2 mille balles',2000],[' à 1500 hier',1500]]){
   const t=start+ending;
   test(t,()=>{
     const rows=b.conversationRows(t);
     assert.equal(rows?.length,1);
     assert.equal(rows[0].description,label);
     assert.equal(Number(rows[0].amount),amount);
     if(!amount)assert.ok(b.draftTurn(rows,'1500',[],'XAF').review);
   });
 }
 for(const prefix of ['Et si ','Imagine que ','Je voulais savoir si ','Supposons que ','Sans enregistrer, ','Pourquoi ','Comment vérifier si ','Combien si ']){
   const text=prefix+start.toLowerCase()+' à 5000 ?';
   test(text,()=>{
     assert.ok(['read','simulation','advice'].includes(b.routeTurn(text)));
     assert.equal(b.conversationRows(text),null);
     assert.ok(!b.readModelTurn(text,JSON.stringify({intent:'depense',label,price:'5000'})).rows);
   });
 }
}
for(const [label,n] of [['montres',2],['chemises',3],['cahiers',4],['sacs',5],['chaussures',2],['poulets',4],['billets',6],['stylos',10],['cartes',3],['pains',8]]){
 for(const answer of ['au total','en tout','chacun','par article','annule','oui']){
  const text='J’ai achter '+n+' '+label+' 3000 aujourd’hui';
  test(text+' → '+answer,()=>{
    const rows=b.conversationRows(text);
    assert.ok(!b.inspect(rows).valid);
    const out=b.draftTurn(rows,answer,[],'XAF');
    if(answer==='annule') return assert.ok(out.cancel);
    if(answer==='oui') return assert.ok(!out.review);
    assert.ok(out.review);
    assert.equal(b.inspect(out.rows).spent,3000*(/chacun|article/.test(answer)?n:1));
  });
 }
}
test('Marché → précision → ajout → projection → vérification',()=>{
  const rows=b.conversationRows(market);
  assert.equal(rows.length,3);
  assert.match(b.draftQuestion(rows),/montres/);
  const clarified=b.draftTurn(rows,'Chacune.',[],'XAF');
  assert.equal(b.inspect(clarified.rows).spent,26000);
  const added=b.draftTurn(clarified.rows,"Ah oui, j'ai oublié le taxi, 1 500.",[],'XAF');
  assert.equal(b.inspect(added.rows).spent,27500);
  const now=new Date();
  const projection=b.draftTurn(added.rows,'Si je continue comme ça, je vais finir le mois comment ?',[{date:+now,type:'depense',amount:1000}],'XAF',now);
  assert.match(projection.error,/estimée/);
  assert.equal(projection.rows,added.rows);
  const done=b.draftTurn(projection.rows,'Bon, vas-y, enregistre tout.',[],'XAF');
  assert.equal(done.rows.length,4);
  assert.ok(done.review);
});
for(const text of ["La montre m'a coûté 3k.","J'ai laissé 3 000 au vendeur pour une montre.","Aujourd'hui, montre, 3 mille balles.","J'ai claqué 3 000 pour une montre."]){
 test(text,()=>assert.equal(b.inspect(b.conversationRows(text)).spent,3000));
}
test('Revenu et refus des propositions inventées',()=>{
 assert.equal(b.inspect(b.conversationRows("J'ai reçu mon salaire de 250 000 F")).income,250000);
 const message='Le garage m’a pris 4000';
 const suggest=price=>b.readModelTurn(message,JSON.stringify({intent:'depense',price,label:'garage'}));
 assert.ok(suggest('4000').rows);
 assert.ok(!suggest('400').rows);
 assert.ok(!suggest('999').rows);
});

test('Hésitation, correction et changement d’avis',()=>{
 const rows=b.conversationRows('Euh, j’ai acheté une montre à 3000');
 const out=b.draftTurn(rows,'Finalement, c’était 5000',[],'XAF');
 assert.equal(b.inspect(out.rows).spent,5000);
 assert.ok(b.draftTurn(out.rows,'Laisse tomber',[],'XAF').cancel);
});
test('Consultation personnelle pendant la saisie, sans double comptage',()=>{
 const now=new Date(2026,10,10,12);
 const history=[{type:'depense',date:+now,amount:1000},{type:'depense',date:+now,amount:1500,isBusiness:true},{type:'depense',date:+now,amount:9000,category:'Épargne'}];
 const rows=b.conversationRows('J’ai pris une montre à 5000');
 const out=b.draftTurn(rows,'Combien ai-je dépensé ce mois ?',history,'XAF',now);
 assert.match(out.error.replace(/\s/g,''),/1000XAF/);
 assert.equal(out.rows,rows);
});
for(const phrase of ['Je voulais acheter un téléphone, mais j’ai renoncé','J’aimerais acheter une montre à 3000','Je veux juste discuter de mes achats','Ne crée pas les transactions','Je n’ai pas payé le taxi']){
 test(phrase,()=>assert.equal(b.routeTurn(phrase),'read'));
}
