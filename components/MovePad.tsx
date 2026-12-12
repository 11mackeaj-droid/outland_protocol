import { stickVector, type Contact } from "../lib/movePad";
import { useEffect, useRef, type PointerEvent } from "react";
import type { Point } from "../lib/field";

export default function MovePad({move}:{move:(value:Point)=>void}) {
  const touch=useRef<Contact|null>(null);
  const ring=useRef<HTMLDivElement>(null);
  useEffect(()=>{
    function stop(){
      touch.current=null;
      move({x:0,y:0});
      ring.current?.removeAttribute("style");
    }
    window.addEventListener("blur",stop);
    return ()=>{stop();window.removeEventListener("blur",stop);};
  },[move]);
  function start(e:PointerEvent<HTMLDivElement>){
    if(touch.current || e.button!==0) return;
    const el=e.currentTarget, rect=el.getBoundingClientRect();
    el.setPointerCapture(e.pointerId);
    touch.current={id:e.pointerId,x:e.clientX,y:e.clientY};
    const style=ring.current!.style;
    style.left=e.clientX-rect.left+"px";
    style.top=e.clientY-rect.top+"px";
    style.opacity="1";
  }
  function drag(e:PointerEvent<HTMLDivElement>){
    const start=touch.current;
    if(!start) return;
    const v=stickVector(start,{id:e.pointerId,x:e.clientX,y:e.clientY});
    if(!v) return;
    move(v);
    ring.current!.style.setProperty("--dx",v.x*31+"px");
    ring.current!.style.setProperty("--dy",v.y*31+"px");
  }
  function end(e:PointerEvent<HTMLDivElement>){
    if(touch.current?.id!==e.pointerId) return;
    touch.current=null;
    move({x:0,y:0});
    ring.current?.removeAttribute("style");
  }
  return <div className="move-pad" aria-hidden="true" onPointerDown={start} onPointerMove={drag}
    onPointerUp={end} onPointerCancel={end} onLostPointerCapture={end}>
    <div ref={ring} className="stick"><i/></div>
  </div>;
}
