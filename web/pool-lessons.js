import {createPool,POCKETS,TABLE} from './pool-engine.js';

// Local scenarios only. The highlighted pocket is an extra practice objective.
export const drills=[
  {title:'الضربة المستقيمة',hint:'دخل الحمرا فالجيب الفوقاني فالوسط. ضرب البيضا من الوسط.',cue:[500,400],target:[500,150],color:'red',pocket:1,angle:-90},
  {title:'الضربة بالميل',hint:'ضرب الصفرا من الجنب باش تمشي للركن اللي فوق على اليمين.',cue:[375,270],target:[750,110],color:'yellow',pocket:2,angle:-23},
  {title:'الكحلة أندريكت',hint:'خلي الكحلة تضرب الباندة الفوقانية وتمشي للركن اللي تحت على اليمين.',cue:[260,380],target:[460,180],color:'black',pocket:5,angle:-44.25}
];
export function drillTable({cue,target,color}){
  const pool=createPool({rule:color==='black'?'indirect':'direct'});
  pool.ballInHand=pool.breakShot=false;
  pool.groups=color==='yellow'?['yellow','red']:['red','yellow'];
  pool.balls=[pool.balls[0],pool.balls.find(b=>b.color===color)];
  [pool.balls[0].x,pool.balls[0].y]=cue;
  [pool.balls[1].x,pool.balls[1].y]=target;
  return pool;
}
export function passedDrill(pool,drill){
  if(pool.phase==='rolling'||pool.balls[1].active)return false;
  if(drill.color!=='black')return pool.notice==='pot'&&pool.lastPocket[0]===drill.pocket;
  const {x,y}=pool.balls[1];
  const pocket=POCKETS[drill.pocket];
  return pool.matchWinner===0&&Math.hypot(x-pocket.x,y-pocket.y)<TABLE.pocket;
}
