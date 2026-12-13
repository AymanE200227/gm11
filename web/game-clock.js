// Monotonic presentation/prediction clock. Simulation results remain server-owned.
export class GameClock {
  constructor({predictionLimit=1500}={}){this.limit=predictionLimit;this.offset=null;this.receivedAt=0;this.serverAt=0;this.last=-Infinity;}
  sample(serverNow,receivedAt,rtt=0){
    const estimated=serverNow+Math.min(250,Math.max(0,rtt)/2),offset=estimated-receivedAt;
    // Recover loading/background gaps immediately. Slowly smoothing a stale
    // bootstrap sample freezes prediction behind an already advanced snapshot.
    this.offset=this.offset===null||Math.abs(offset-this.offset)>500?offset:this.offset+Math.max(-120,Math.min(120,offset-this.offset))*.25;
    this.receivedAt=receivedAt;this.serverAt=estimated;
  }
  now(localNow){if(this.offset===null)return localNow;const estimate=Math.min(localNow+this.offset,this.serverAt+this.limit);return this.last=Math.max(this.last,estimate);}
  stale(localNow){return this.offset!==null&&localNow-this.receivedAt>this.limit;}
}
