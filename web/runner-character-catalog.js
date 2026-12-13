export const runnerCharacters=Object.freeze([
  {id:'medina-sprinter',name:'عدّاءة المدينة · السبرينت',practiceOnly:true},
  {id:'rigged-pete',name:'الزومبي المعرج',file:'player-rigged.glb'},
  {id:'moroccan-teal',name:'ولد المدينة',file:'moroccan-boy-teal.glb'},
  {id:'moroccan-red',name:'ولد الحومة',file:'moroccan-boy-red.glb'},
  {id:'classic',name:'فارس الليل',file:'classic-runner.glb'},
  {id:'atlas-knight',name:'فارس الأطلس',file:'classic-runner.glb'},
]);
export const validRunnerCharacter=id=>runnerCharacters.some(c=>c.id===id);
export const DEFAULT_RUNNER='rigged-pete';
export const selectableRunnerCharacters=Object.freeze(runnerCharacters.filter(c=>['rigged-pete','moroccan-red'].includes(c.id)));
// Free play may use the catcher; competitive chase keeps its role-specific cast.
export const practiceRunnerCharacters=Object.freeze(runnerCharacters.filter(c=>c.id!=='moroccan-teal'));
export const runnerSkin=id=>selectableRunnerCharacters.some(c=>c.id===id)?id:DEFAULT_RUNNER;
