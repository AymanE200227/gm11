// Apply only to the isolated, unmodified source snapshot. No in-place upgrade.
import {readFileSync,writeFileSync,copyFileSync,constants} from 'node:fs';
import {resolve,relative} from 'node:path';
import {createHash} from 'node:crypto';
import assert from 'node:assert/strict';
import {fileURLToPath} from 'node:url';
import {mkdirSync,realpathSync} from 'node:fs';
const project=realpathSync(process.argv[2]);
assert.match(relative(realpathSync('output/playwright'),project),/^lama-dawn-\d+[\\/]UnityReview$/);
const root=realpathSync(resolve(project,'Assets/RabatRunner'));
assert.equal(relative(project,root).replaceAll('\\','/'),'Assets/RabatRunner');
const edits=[];
for(const [name,sha] of [['RabatRun','13A1146291967B0E8F35654E6B3C01026C20080AC200D0C0B02F927701C664FE'],
  ['StreetCourse','321AB1F470499317998EF23088D1C1FB828DE8736E302CCF29E2DDE0FDDE5B5E']]){
  const file=resolve(root,'Gameplay',name+'.cs'),source=readFileSync(file,'utf8');
  assert.equal(createHash('sha256').update(source).digest('hex').toUpperCase(),sha);
  let text=source.replace('sealed class '+name,'sealed partial class '+name);
  if(name==='RabatRun'){
    for(const [anchor,addition] of [
      ['Player = new CourierMotion', 'PreparePartner();'],
      ['Present(RunState.Ready);','AddTrainingControls();'],
      ['Player.Reset(); course.Reset();','ResetTraining();'],
      ['RefreshHud();\n        }\n        void Pause()', 'ShowTraining(state);'],
      ['spin=Mathf.Repeat','if (StepTraining(dt,speed)) return;'],
      ['if(Score>record)', 'if (DrillCollision()) return;'],
      ['if(primary!=null)', 'ReleaseTraining();']
    ]){
      const key=anchor.replaceAll('\n',source.includes('\r\n')?'\r\n':'\n');
      assert.equal(text.split(key).length,2,key);
      text=text.replace(key,addition+'\n            '+key);
    }
  }
  edits.push([file,text]);
}
mkdirSync(resolve(root,'Resources'),{recursive:true});
copyFileSync('web/games/subway-runner/assets/kasbah.glb',resolve(root,'Resources/Kasbah.glb'),constants.COPYFILE_EXCL);
for(const path of ['Gameplay/KasbahPlayer.cs','Gameplay/RabatTraining.cs','Editor/LamaTrainingCheck.cs']){
  copyFileSync(fileURLToPath(new URL(path.split('/')[1],import.meta.url)),resolve(root,path),constants.COPYFILE_EXCL);
}
for(const [file,text] of edits)writeFileSync(file,text);
