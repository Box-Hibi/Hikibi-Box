import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createNoticeStore} from '../src/Modules/UI/globalNoticeStore.ts';
test('progress replaces same operation; concurrent events are independent',()=>{
 const store=createNoticeStore();let changes=0;const stop=store.subscribe(()=>changes++);
 store.show({id:'import',kind:'playlist',title:'Importando',duration:null,progress:{value:0,total:3,label:'Procesadas'}});
 store.show({id:'song',kind:'music',title:'Canción'});
 store.show({id:'import',kind:'playlist',title:'Importando',duration:null,progress:{value:2,total:3,label:'Procesadas'}});
 assert.equal(store.getSnapshot().length,2);assert.equal(store.getSnapshot()[0].progress?.value,2);
 store.remove('import');assert.equal(store.getSnapshot()[0].id,'song');assert.equal(changes,4);
 stop();store.remove('song');assert.equal(changes,4);
});
test('bounded notification backlog and independent action callbacks',()=>{
 const store=createNoticeStore();let clicked=false;
 for(let i=0;i<30;i++)store.show({id:String(i),kind:'notice',title:String(i)});
 assert.equal(store.getSnapshot().length,20);
 store.show({id:'29',kind:'notice',title:'Action',actions:[{label:'Detalles',run:()=>{clicked=true;}}]});
 store.getSnapshot().at(-1)?.actions?.[0].run();assert.equal(clicked,true);
 assert.equal(store.getSnapshot().length,20);
});
