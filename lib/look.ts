import type {Survivor} from "./types";
export function look(p:Survivor){
  const key=p.ancestry?.[0]??p.id;
  const seed=[...key].reduce((a,c)=>(a*31+c.charCodeAt(0))>>>0,0);
  const i=({mason:0,elena:1,carter:2,ivy:3} as Record<string,number>)[key]??seed%4;
  const coat={Scavenger:"#5296dc",Medic:"#f3ede2",Guard:"#b95842",Farmer:"#7cba59"}[p.specialty];
  return {coat,skin:["#e7a36f","#be744d","#955237","#ffcc98"][i],hair:["#653f32","#38263d","#383336","#a94022"][i],style:i};
}