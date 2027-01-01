import test from 'node:test';
import assert from 'node:assert/strict';
import {receiptRows,inspect} from '../src/lib/intelBatch.mjs';

test('Photo : deux colonnes et lignes alternées avec total',()=>{
  for(const text of ['Riz\nHuile\n15 000\n5 000\nTotal\n20 000','Riz\n15 000\nHuile\n5 000\nTotal 20 000']){
    const rows=receiptRows(text);
    assert.equal(rows.length,2);
    assert.equal(inspect(rows).spent,20000);
    assert.equal(Number(rows[0].amount),15000);
  }
});
test('Photo : aucun enregistrement partiel en cas de prix orphelin ou de total incohérent',()=>{
  assert.throws(()=>receiptRows('Riz 15000\nTotal 20000\nNet à payer 15000'));
  assert.throws(()=>receiptRows('Riz 15000\nHuile\n5000'));
  assert.throws(()=>receiptRows('Riz\nHuile\n15000\n5000\nTotal 25000'));
});
test('Paiement sur photo ou PDF : net unique et conversion manuelle',()=>{
  const text='$ 15.79 paid on December 29, 2026\nDescription\nAbonnement\nAmount paid\n$ 15.79';
  for(const pdf of [false,true]){
    const rows=receiptRows(text,pdf);
    assert.equal(rows.length,1);
    assert.equal(rows[0].receiptPrice,'15,79 $');
    assert.equal(inspect(rows).valid,false);
    assert.throws(()=>receiptRows(text.replace('15.79','18.00'),pdf));
  }
});
