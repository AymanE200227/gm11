// Coordinates measured in the immutable 941 × 1672 supplied originals.
// UI layers use the image's own box, never the viewport or an assumed square.
export const IMAGE = {width:941,height:1672};
const lerp=(a,b,t)=>a+(b-a)*t;
export function containRect(width,height,iw=IMAGE.width,ih=IMAGE.height){
  const scale=Math.min(width/iw,height/ih);
  return {x:(width-iw*scale)/2,y:(height-ih*scale)/2,width:iw*scale,height:ih*scale,scale};
}
export function imagePoint(point,rect){return {x:(point.x-rect.left)*IMAGE.width/rect.width,y:(point.y-rect.top)*IMAGE.height/rect.height};}
export function inside(point,poly){
  let result=false;
  for(let i=0,j=poly.length-1;i<poly.length;j=i++){
    const [x,y]=poly[i],[px,py]=poly[j];
    if((y>point.y)!==(py>point.y)&&point.x<(px-x)*(point.y-y)/(py-y)+x)result=!result;
  }
  return result;
}
export function cellAt(point,cells){return cells.findIndex(poly=>inside(point,poly));}
export function center(poly){return poly.reduce((p,[x,y])=>({x:p.x+x/poly.length,y:p.y+y/poly.length}),{x:0,y:0});}
export function polygonStyle(poly){
  const xs=poly.map(p=>p[0]),ys=poly.map(p=>p[1]),x=Math.min(...xs),y=Math.min(...ys),w=Math.max(...xs)-x,h=Math.max(...ys)-y;
  return `left:${x/IMAGE.width*100}%;top:${y/IMAGE.height*100}%;width:${w/IMAGE.width*100}%;height:${h/IMAGE.height*100}%;clip-path:polygon(${poly.map(([px,py])=>`${(px-x)/w*100}% ${(py-y)/h*100}%`).join(',')})`;
}
export const pointStyle=({x,y},width=58,height=58)=>`left:${x/IMAGE.width*100}%;top:${y/IMAGE.height*100}%;width:${width/IMAGE.width*100}%;height:${height/IMAGE.height*100}%`;
function grid(rows,columns){
  return rows.slice(0,-1).flatMap((y,r)=>columns[r].slice(0,-1).map((x,c)=>[[x,y],[columns[r][c+1],y],[columns[r+1][c+1],rows[r+1]],[columns[r+1][c],rows[r+1]]]));
}
const boardRows=[688,758,831,905,979,1053,1127,1202,1278];
export const board8=grid(boardRows,boardRows.map((y,r)=>Array.from({length:9},(_,c)=>lerp(lerp(113,105,r/8),lerp(826,835,r/8),c/8))));
const chessRows=[742,799,861,928,996,1069,1146,1221,1285];
// Interior line positions measured at y770 and y1254 in corrected v2.
const chessTop=[139,223,306,388,471,552,636,720,805];
const chessBottom=[38,147,257,365,472,580,690,798,906];
export const chess8=grid(chessRows,chessRows.map(y=>chessTop.map((x,c)=>lerp(x,chessBottom[c],(y-742)/543))));
export const xo4=grid([602,739,883,1036,1203],[
  [125,300,470,643,813],[117,296,470,647,823],[108,290,470,653,834],[98,284,471,658,844],[87,279,471,665,857]
]);
// Parcheesi artwork is not a regular screen grid. Each photographed division
// is recorded separately; the star caps are ornaments, not extra playable rows.
const px=[74,133,187,236,282,326,368,432,511,579,625,672,719,766,814,865];
const py=[650,675,700,725,750,775,800,845,909,970,1005,1045,1085,1125,1170,1222];
export const parcheesiCell=([r,c])=>({x:(px[c]+px[c+1])/2,y:(py[r]+py[r+1])/2});
export const parcheesiBases=[[[180,678],[272,678],[173,738],[270,738]],[[674,680],[763,680],[680,738],[768,738]],[[704,1046],[819,1048],[710,1132],[824,1133]],[[134,1046],[242,1044],[121,1132],[239,1131]]].map(base=>base.map(([x,y])=>({x,y})));
export function palaceStage(image,content,extra=''){
  return `<palace-board class="palace-stage ${extra}" dir="ltr"><img class="palace-background" src="/images/palace/${image}" width="941" height="1672" alt="" draggable="false"><div class="palace-overlay">${content}</div></palace-board>`;
}
// Apply measured CSS through property setters, compatible with style-src 'self'.
// Inline style attributes in generated HTML are intentionally not used.
if(typeof customElements!=='undefined'&&!customElements.get('palace-board'))customElements.define('palace-board',class extends HTMLElement{
 connectedCallback(){queueMicrotask(()=>this.querySelectorAll('[data-position]').forEach(el=>{
  for(const declaration of el.dataset.position.split(';')){
   const at=declaration.indexOf(':');if(at>0)el.style.setProperty(declaration.slice(0,at),declaration.slice(at+1));
  }
 }));}
});
