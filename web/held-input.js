// Owners are physical inputs (pointer IDs / keyboard codes), not just commands.
// Releasing one owner must never release another finger or key still held.
export class HeldInput {
  constructor(){this.owners=new Map();}
  press(owner,command){this.owners.delete(owner);this.owners.set(owner,command);}
  release(owner){return this.owners.delete(owner);}
  clear(){this.owners.clear();}
  active(){const values=[...this.owners.values()];return {move:values.filter(c=>c==='left'||c==='right').at(-1)||'move-stop',block:values.includes('block')?'block':'block-off'};}
}
