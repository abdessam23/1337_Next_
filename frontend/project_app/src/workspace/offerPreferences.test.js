import test from 'node:test';
import assert from 'node:assert/strict';
import {readOfferPreferences, toggleOfferPreference, filterOpportunities} from './offerPreferences.js';
test('offer preferences tolerate unavailable and corrupt browser storage and reject malformed IDs', () => {
  assert.deepEqual(readOfferPreferences({getItem(){throw Error('blocked')}},'student-1'), {saved:[],hidden:[]});
  assert.deepEqual(readOfferPreferences({getItem:()=>'{broken'},'student-1'), {saved:[],hidden:[]});
  assert.deepEqual(readOfferPreferences({getItem:()=>JSON.stringify({saved:[1,1,'2',-1,null],hidden:[3]})},'student-1'), {saved:[1],hidden:[3]});
});
test('saving and hiding remain independent and preferences use the selected account key', () => {
  const storage={getItem:key=>key==='student-1'?' {"saved":[1],"hidden":[]}':null};
  let prefs=readOfferPreferences(storage,'student-1');
  prefs=toggleOfferPreference(prefs,'hidden',1);
  assert.deepEqual(prefs,{saved:[1],hidden:[1]});
  assert.deepEqual(readOfferPreferences(storage,'student-2'),{saved:[],hidden:[]});
  assert.deepEqual(toggleOfferPreference(prefs,'saved',1),{saved:[],hidden:[1]});
  assert.equal(toggleOfferPreference(prefs,'unknown',1),prefs);
});
test('saved view can recover a hidden job and search matches real offer fields', () => {
  const offers=[{id:1,title:'Backend',company:'Atlas',description:'Python',location:'Rabat'},{id:2,title:'Frontend',company:'Other',description:'React',location:'Remote'}];
  const prefs={saved:[1],hidden:[1]};
  assert.deepEqual(filterOpportunities(offers,'',prefs,false).map(o=>o.id),[2]);
  assert.deepEqual(filterOpportunities(offers,' PYTHON ',prefs,true).map(o=>o.id),[1]);
  assert.deepEqual(filterOpportunities(offers,'remote',prefs,true),[]);
});
