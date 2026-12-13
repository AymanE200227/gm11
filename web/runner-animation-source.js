export function inPlaceClip(clip,bind) {
  const result=clip.clone();
  for(const track of result.tracks) {
    track.name=track.name.replace(/^mixamorig/,'');
    if(track.name!=='Hips.position')continue;
    const baseline=track.values[1];
    for(let i=0;i<track.values.length;i+=3) {
      track.values[i]=bind.x;
      track.values[i+1]=bind.y+track.values[i+1]-baseline;
      track.values[i+2]=bind.z;
    }
  }
  return result;
}
