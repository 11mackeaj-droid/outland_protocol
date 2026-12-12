export type Contact={id:number;x:number;y:number};
export function stickVector(origin:Contact,contact:Contact) {
  if(origin.id!==contact.id) return null;
  const dx=contact.x-origin.x,dy=contact.y-origin.y;
  const d=Math.hypot(dx,dy);
  const scale=d<4?0:Math.min(1,(d-4)/30)/d;
  return {x:dx*scale,y:dy*scale};
}
