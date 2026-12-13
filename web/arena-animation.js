const smooth=(a,b,x)=>{const t=Math.max(0,Math.min(1,(x-a)/(b-a)));return t*t*(3-2*t);};
// Presentation poses are sampled from the authoritative attack clock, including contact.
export function arenaPose(p,elapsed,weapon){
  const attackAge=elapsed-p.attackAt,attacking=attackAge>=0&&attackAge<weapon.windup+weapon.recovery;
  const anticipation=attacking?1-smooth(0,weapon.windup,attackAge):0;
  const strike=attacking?smooth(weapon.windup*.65,weapon.windup,attackAge)*(1-smooth(weapon.windup,weapon.windup+weapon.recovery,attackAge)):0;
  const movement=Math.min(1,Math.abs(p.vx||0)/3.9),stride=Math.sin(elapsed*.014)*movement;
  const air=Math.min(1,p.y/.25),dodge=p.dodgeUntil>elapsed?1:0,recoil=Math.max(0,Math.min(1,(p.stunUntil-elapsed)/180));
  return {attacking,anticipation,strike,stride,air,dodge,recoil,dead:p.hp<=0,
    shoulder:p.blocking?-1.05:.22+anticipation*.3-strike*1.85,
    elbow:p.blocking?-1.1:-.65-anticipation*.35+strike*.2,
    torso:anticipation*-.16+strike*.24-recoil*.16};
}
