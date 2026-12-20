import assert from 'node:assert/strict';
import {botShot} from '../web/pool-engine.js';

// All actions pass through distinct browser sessions and the ordinary room API.
export async function fullRounds({api,pages,url}){
  for(const [kind,size,rule] of [
    ['pool',2,'direct'],['pool',2,'indirect'],['pool',2,'7-8'],
    ['carta',2],['carta',3],['carta',4],['ronda',2],['dama',2]
  ]){
    const seats=Array.from({length:size},(_,i)=>i);
    const all=route=>Promise.all(seats.map(i=>api(i,route)));
    const before=await all('home');
    const {id}=await api(0,'rooms',{kind,capacity:size,poolRule:rule,private:true});
    const path='rooms/'+id;
    for(const i of seats.slice(1))await api(i,path+'/join',{});
    let views=await all(path),moves=0;
    while(views[0].status==='playing'&&moves<1500){
      const {version,game}=views[0];
      const turn=game.pool?.turn??game.turn;
      assert.ok(views.every(v=>v.version===version&&v.status==='playing'));
      let action;
      if(kind==='pool'){
        const s=game.pool;
        assert.equal(s.rule,rule);
        assert.deepEqual(views[1].game.pool,s);
        const {angle,power}=moves?botShot(s,'strong'):{angle:.012,power:.78};
        const {x,y}=s.balls[0];
        action={type:'strike',x,y,angle,power,side:0,follow:0};
      }else if(kind==='dama'){
        assert.deepEqual(views[0].game.board,views[1].game.board);
        assert.equal(views[1-turn].game.legalMoves.length,0);
        const legal=views[turn].game.legalMoves;
        assert.ok(legal.length);
        const {from,to}=legal[(moves*7+3)%legal.length];
        action={type:'play',from,to};
      }else{
        const visible=[...game.table,...views.flatMap(v=>v.game.hand)];
        assert.equal(new Set(visible).size,visible.length);
        for(const [i,v] of views.entries()){
          assert.equal(v.game.turn,turn);
          assert.equal(v.game.hand.length,game.counts[i]);
          assert.equal(v.game.hands,undefined);
          assert.equal(v.game.deck,undefined);
          if(i!==turn)assert.equal(v.game.legal.length,0);
        }
        const card=views[turn].game.legal[0];
        action=card?{type:'play',card,suit:'copas'}:{type:'draw'};
      }
      const submit=()=>api(turn,path+'/action',{version,...action});
      await submit();
      if(!moves)await assert.rejects(submit);
      if(++moves===4)await pages[1].goto(url+'/pool-cover.svg?reconnect');
      views=await all(path);
      assert.equal(views[0].version,version+1);
    }
    const final=views[0];
    assert.equal(final.status,'finished');
    const after=await all('home');
    let delta=0;
    for(const i of seats){
      assert.equal(views[i].winner,final.winner);
      assert.equal(views[i].status,'finished');
      const user=after[i].user;
      const entries=user.history.filter(h=>h.room===id);
      const change=user.coins-before[i].user.coins;
      delta+=change;
      assert.equal(entries.length,kind==='pool'?0:1);
      if(kind==='pool'){
        assert.equal(change,0);
        assert.equal(views[i].game.pool.phase,'match-end');
        assert.deepEqual(views[i].game.pool,final.game.pool);
      }else assert.equal(entries[0].coins,change);
    }
    assert.equal(delta,0);
    console.log('PASS',kind,rule||size,moves,'actions',final.game.pool?.notice??final.game.scores);
  }
}
