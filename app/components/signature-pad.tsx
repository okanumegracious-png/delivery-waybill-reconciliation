"use client";
import { useEffect,useRef } from "react";
export default function SignaturePad({label,value,onChange}:{label:string;value:string;onChange:(value:string)=>void}){
 const canvas=useRef<HTMLCanvasElement>(null),drawing=useRef(false);
 useEffect(()=>{const c=canvas.current;if(!c)return;const ctx=c.getContext("2d");if(!ctx)return;ctx.lineWidth=2.2;ctx.lineCap="round";ctx.strokeStyle="#17211d";if(value){const img=new Image();img.onload=()=>ctx.drawImage(img,0,0,c.width,c.height);img.src=value;}},[]);
 function point(e:React.PointerEvent<HTMLCanvasElement>){const c=canvas.current!;const r=c.getBoundingClientRect();return {x:(e.clientX-r.left)*c.width/r.width,y:(e.clientY-r.top)*c.height/r.height};}
 function start(e:React.PointerEvent<HTMLCanvasElement>){const c=canvas.current!;c.setPointerCapture(e.pointerId);const p=point(e);const ctx=c.getContext("2d")!;ctx.beginPath();ctx.moveTo(p.x,p.y);drawing.current=true;}
 function move(e:React.PointerEvent<HTMLCanvasElement>){if(!drawing.current)return;const p=point(e);const ctx=canvas.current!.getContext("2d")!;ctx.lineTo(p.x,p.y);ctx.stroke();}
 function end(){if(!drawing.current)return;drawing.current=false;onChange(canvas.current!.toDataURL("image/png"));}
 function clear(){const c=canvas.current!;c.getContext("2d")!.clearRect(0,0,c.width,c.height);onChange("");}
 return <div className="field"><label>{label}</label><canvas ref={canvas} width={600} height={150} onPointerDown={start} onPointerMove={move} onPointerUp={end} onPointerCancel={end} onPointerLeave={end} style={{width:"100%",height:92,border:"1px solid #dce3dd",borderRadius:5,touchAction:"none",background:"#fff"}}/><button type="button" className="btn ghost" style={{alignSelf:"flex-start"}} onClick={clear}>Clear signature</button></div>;
}