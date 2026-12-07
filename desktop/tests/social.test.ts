import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createUnavailableSocialService} from '../src/Modules/UI/socialService.ts';
import {createDemoSocialService} from './socialDemo.ts';
import {discordUrl,validUsername,visibleMusic} from '../src/Modules/UI/socialModel.ts';
test('unconfigured service never pretends authentication or a successful mutation',async()=>{
 const s=createUnavailableSocialService();assert.equal(s.mode,'unconfigured');assert.equal(s.snapshot().profiles.length,0);
 await assert.rejects(s.signInGoogle());await assert.rejects(s.send('any','hello'));await assert.rejects(s.friendship('any','accept'));await assert.rejects(s.findExact('someone'));
});
test('demo requires exact search, mutual friendship, and rejects blocked sends',async()=>{
 const s=createDemoSocialService();assert.equal(await s.findExact('sol'),null);const sol=await s.findExact('sol_demo');assert.ok(sol);
 await assert.rejects(s.send(sol.id,'not friends'));await s.friendship(sol.id,'accept');await s.send(sol.id,'message');assert.equal(s.snapshot().messages.at(-1)?.body,'message');
 await s.friendship(sol.id,'block');await assert.rejects(s.send(sol.id,'blocked'));await assert.rejects(s.read(sol.id));assert.equal(s.snapshot().messages.filter(m=>m.to===sol.id).length,0);
 await s.friendship(sol.id,'unblock');await assert.rejects(s.send(sol.id,'not friends anymore'));
});
test('demo instances and returned snapshots are isolated',async()=>{
 const a=createDemoSocialService(),b=createDemoSocialService();const copy=a.snapshot();copy.relationships['demo-sol']='friends';await assert.rejects(a.send('demo-sol','must fail'));
 await a.friendship('demo-sol','accept');assert.equal(b.snapshot().relationships['demo-sol'],'incoming');await assert.rejects(a.send('demo-luna','x'.repeat(2001)));
});
test('private presence and Discord links fail closed',()=>{
 for(const status of ['idle','dnd','offline'] as const)assert.equal(visibleMusic(status,true,true),false);
 assert.equal(visibleMusic('online',false,true),false);assert.equal(visibleMusic('online',true,false),false);assert.equal(visibleMusic('online',true,true),true);
 assert.equal(discordUrl('https://discord.gg.evil.test/invite'),null);assert.equal(discordUrl('https://user@discord.com/users/1'),null);assert.equal(discordUrl('javascript:alert(1)'),null);assert.equal(discordUrl('https://discord.gg/example'),'https://discord.gg/example');assert.ok(validUsername('luna_demo'));assert.equal(validUsername('a b'),false);
});
