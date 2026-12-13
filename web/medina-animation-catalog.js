export const medinaImportedClips=Object.freeze({
  '35284a18-a658-4157-9d54-8e8686ab1bbd':'MedinaWalk',
  '5300e8db-c67a-42f6-ae72-8aed6b441d5f':'MedinaWalkAlt',
  '5b584f3d-a293-4c71-b686-64f504747fa3':'MedinaSprint',
  '5cd7a641-e020-4be3-939f-f19e095b8007':'MedinaIdle',
  HumanSpZombieStumbling:'HumanSpZombieStumbling',
});

export const medinaRunnerClips=[
  ['MedinaSprint','السبرينت'],
  ['MedinaIdle','وقفة جديدة'],
  ['MedinaWalk','المشية'],
  ['MedinaWalkAlt','مشية ثانية'],
  ['HumanSpZombieStumbling','التعثر'],
  ['HumanSpIdle4','الوقفة'],
  ['HumanSpRunning','الجري'],
  ['HumanSpGoofyRunning','جري مرح'],
  ['HumanSpRunningJump','قفزة فالجري'],
  ['HumanSpBigJump','القفزة العالية'],
  ['HumanSpRunningSlide','الانزلاق'],
  ['HumanSpDying','السقوط'],
  ['HumanSpEntry','الدخول'],
  ['HumanSpCrawlBackwards','الزحف للور'],
  ['HumanSpDancingTwerk','الرقصة'],
];

export const medinaAnimationSlots=[
  ['gait','الجري فالجولة',['MedinaSprint','HumanSpRunning','HumanSpGoofyRunning']],
  ['idle','الوقفة',['MedinaIdle','HumanSpIdle4']],
  ['jump','القفز',['HumanSpRunningJump','HumanSpBigJump']],
  ['stumble','التعثر',['HumanSpZombieStumbling','procedural']],
];

export function medinaAnimations(value){
  return Object.fromEntries(medinaAnimationSlots.map(([key,,options])=>[
    key,options.includes(value?.[key])?value[key]:options[0],
  ]));
}
