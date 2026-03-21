import { useState, useEffect, useRef, useCallback } from "react";
import { supabase } from "./supabase";

/* ═══════════════════════════════════════════════════════════════
   DesignEditor — Editor visual de arte por portal
   ═══════════════════════════════════════════════════════════════ */

const FONTS = ["Outfit","Inter","Roboto","Montserrat","Playfair Display"];
const CANVAS_SIZES = { feed: [1080,1350], stories: [1080,1920] };
const SCALE = 0.38;

const defaultElements = (w, h) => [
  { id:"overlay",    type:"overlay",   locked:true,  label:"Gradiente",      x:0, y:0, w, h, opacity:0.82, color:"#000000", startY:0.15 },
  { id:"accent",     type:"line",      locked:false, label:"Linha acento",   x:72, y:h-404, len1:50, len2:16, gap:8, thickness:4, color:"__accent__" },
  { id:"category",   type:"badge",     locked:false, label:"Categoria",      x:72, y:50, fontSize:16, fontFamily:"Outfit", fontWeight:"700", color:"__accent__", textColor:"#FFFFFF", radius:7, padX:13, padY:8 },
  { id:"title",      type:"title",     locked:false, label:"Título",         x:72, y:h-388, maxW:w-144, fontSize:48, fontFamily:"Outfit", fontWeight:"800", color:"#FFFFFF", maxLines:4, lineH:58 },
  { id:"excerpt",    type:"excerpt",   locked:false, label:"Excerpt",        x:72, y:h-160, maxW:w-144, fontSize:19, fontFamily:"Outfit", fontWeight:"400", color:"rgba(255,255,255,0.82)", maxLines:3, lineH:27 },
  { id:"cta",        type:"cta",       locked:false, label:"Botão CTA",      x:72, y:h-80,  fontSize:20, fontFamily:"Outfit", fontWeight:"700", color:"__accent__", textColor:"#FFFFFF", radius:24, padX:22, padY:14 },
  { id:"logo",       type:"logo",      locked:false, label:"Logo",           x:w-116, y:46, h:44, src:null },
];

function genId() { return "el_" + Math.random().toString(36).slice(2,9); }

// ── Helpers ───────────────────────────────────────────────────
const Ic = ({children,size=16}) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">{children}</svg>
);
const ico = {
  x:       <Ic><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></Ic>,
  trash:   <Ic><polyline points="3 6 5 6 21 6"/><path d="M19 6v14a2 2 0 01-2 2H7a2 2 0 01-2-2V6m3 0V4a2 2 0 012-2h4a2 2 0 012 2v2"/></Ic>,
  plus:    <Ic><line x1="12" y1="5" x2="12" y2="19"/><line x1="5" y1="12" x2="19" y2="12"/></Ic>,
  save:    <Ic><path d="M19 21H5a2 2 0 01-2-2V5a2 2 0 012-2h11l5 5v11a2 2 0 01-2 2z"/><polyline points="17 21 17 13 7 13 7 21"/><polyline points="7 3 7 8 15 8"/></Ic>,
  eye:     <Ic><path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"/><circle cx="12" cy="12" r="3"/></Ic>,
  upload:  <Ic><path d="M21 15v4a2 2 0 01-2 2H5a2 2 0 01-2-2v-4"/><polyline points="17 8 12 3 7 8"/><line x1="12" y1="3" x2="12" y2="15"/></Ic>,
  lock:    <Ic><rect x="3" y="11" width="18" height="11" rx="2"/><path d="M7 11V7a5 5 0 0110 0v4"/></Ic>,
  layers:  <Ic><polygon points="12 2 2 7 12 12 22 7 12 2"/><polyline points="2 17 12 22 22 17"/><polyline points="2 12 12 17 22 12"/></Ic>,
  text:    <Ic><polyline points="4 7 4 4 20 4 20 7"/><line x1="9" y1="20" x2="15" y2="20"/><line x1="12" y1="4" x2="12" y2="20"/></Ic>,
  rect:    <Ic><rect x="3" y="3" width="18" height="18" rx="2"/></Ic>,
  circle:  <Ic><circle cx="12" cy="12" r="10"/></Ic>,
  minus:   <Ic><line x1="5" y1="12" x2="19" y2="12"/></Ic>,
  img:     <Ic><rect x="3" y="3" width="18" height="18" rx="2"/><circle cx="8.5" cy="8.5" r="1.5"/><path d="M21 15l-5-5L5 21"/></Ic>,
  line:    <Ic><line x1="5" y1="12" x2="19" y2="12"/></Ic>,
  chevD:   <Ic size={12}><polyline points="6 9 12 15 18 9"/></Ic>,
  chevU:   <Ic size={12}><polyline points="18 15 12 9 6 15"/></Ic>,
};

// ── Canvas Renderer ───────────────────────────────────────────
function renderCanvas(cv, elements, accentColor, fmt, selectedId, bgImg) {
  const [cw, ch] = CANVAS_SIZES[fmt];
  const scale = cv.width / cw;
  const ctx = cv.getContext("2d");
  ctx.clearRect(0,0,cv.width,cv.height);

  // Background
  if (bgImg) {
    const ir = bgImg.width/bgImg.height, cr = cw/ch;
    let sw,sh,sx,sy;
    if (ir>cr) { sh=bgImg.height; sw=sh*cr; sx=(bgImg.width-sw)/2; sy=0; }
    else { sw=bgImg.width; sh=sw/cr; sx=0; sy=(bgImg.height-sh)/2; }
    ctx.save(); ctx.scale(scale,scale);
    ctx.drawImage(bgImg,sx,sy,sw,sh,0,0,cw,ch);
    ctx.restore();
  } else {
    const g = ctx.createLinearGradient(0,0,0,cv.height);
    g.addColorStop(0,"#2a3a5c"); g.addColorStop(1,"#111");
    ctx.fillStyle=g; ctx.fillRect(0,0,cv.width,cv.height);
  }

  elements.forEach(el => {
    const s = scale;
    ctx.save();
    const resolveColor = c => c === "__accent__" ? accentColor : c;

    switch(el.type) {
      case "overlay": {
        const ov = ctx.createLinearGradient(0, el.startY * ch * s, 0, ch * s);
        ov.addColorStop(0,"rgba(0,0,0,0)");
        ov.addColorStop(0.4,`rgba(0,0,0,${el.opacity*0.43})`);
        ov.addColorStop(1,`rgba(0,0,0,${el.opacity})`);
        ctx.fillStyle=ov; ctx.fillRect(0,0,cv.width,cv.height);
        const tg = ctx.createLinearGradient(0,0,0,ch*s*0.18);
        tg.addColorStop(0,`rgba(0,0,0,${el.opacity*0.6})`);
        tg.addColorStop(1,"rgba(0,0,0,0)");
        ctx.fillStyle=tg; ctx.fillRect(0,0,cv.width,ch*s*0.18);
        break;
      }
      case "line": {
        ctx.fillStyle = resolveColor(el.color);
        ctx.fillRect(el.x*s, el.y*s, el.len1*s, el.thickness*s);
        ctx.fillRect((el.x + el.len1 + el.gap)*s, el.y*s, el.len2*s, el.thickness*s);
        break;
      }
      case "badge": {
        ctx.font = `${el.fontWeight} ${el.fontSize*s}px '${el.fontFamily}', sans-serif`;
        const text = "[CATEGORIA]";
        const tw = ctx.measureText(text).width;
        const bw = tw + el.padX*2*s, bh = (el.fontSize + el.padY*2)*s;
        ctx.fillStyle = resolveColor(el.color);
        roundRect(ctx, el.x*s, el.y*s, bw, bh, el.radius*s);
        ctx.fill();
        ctx.fillStyle = el.textColor;
        ctx.textBaseline = "middle";
        ctx.fillText(text, (el.x + el.padX)*s, (el.y*s) + bh/2);
        break;
      }
      case "title": {
        ctx.font = `${el.fontWeight} ${el.fontSize*s}px '${el.fontFamily}', sans-serif`;
        ctx.fillStyle = el.color;
        ctx.textBaseline = "top";
        const sample = "Título do artigo com texto de exemplo bem longo";
        const lines = wrapText(ctx, sample, el.maxW*s, el.maxLines);
        lines.forEach((l,i) => ctx.fillText(l, el.x*s, el.y*s + i*el.lineH*s));
        break;
      }
      case "excerpt": {
        ctx.font = `${el.fontWeight} ${el.fontSize*s}px '${el.fontFamily}', sans-serif`;
        ctx.fillStyle = el.color;
        ctx.textBaseline = "top";
        const sample = "Resumo do artigo com mais detalhes sobre o conteúdo publicado no portal.";
        const lines = wrapText(ctx, sample, el.maxW*s, el.maxLines);
        lines.forEach((l,i) => ctx.fillText(l, el.x*s, el.y*s + i*el.lineH*s));
        break;
      }
      case "cta": {
        ctx.font = `${el.fontWeight} ${el.fontSize*s}px '${el.fontFamily}', sans-serif`;
        const text = "Leia a matéria completa →";
        const tw = ctx.measureText(text).width;
        const bw = tw + el.padX*2*s, bh = (el.fontSize + el.padY*2)*s;
        ctx.fillStyle = resolveColor(el.color);
        roundRect(ctx, el.x*s, el.y*s, bw, bh, el.radius*s);
        ctx.fill();
        ctx.fillStyle = el.textColor;
        ctx.textBaseline = "middle";
        ctx.fillText(text, (el.x + el.padX)*s, el.y*s + bh/2);
        break;
      }
      case "logo": {
        if (el.src) {
          try {
            const img = new Image(); img.src = el.src;
            const lh = el.h*s, lw = (img.width/img.height)*lh || lh;
            ctx.drawImage(img, el.x*s, el.y*s, lw, lh);
          } catch {}
        } else {
          ctx.fillStyle = "rgba(255,255,255,0.3)";
          ctx.fillRect(el.x*s, el.y*s, 80*s, el.h*s);
          ctx.fillStyle = "rgba(255,255,255,0.6)";
          ctx.font = `400 ${10*s}px sans-serif`;
          ctx.textBaseline = "middle";
          ctx.fillText("LOGO", el.x*s + 8*s, (el.y + el.h/2)*s);
        }
        break;
      }
      case "freetext": {
        ctx.font = `${el.fontWeight||"400"} ${el.fontSize*s}px '${el.fontFamily||"Outfit"}', sans-serif`;
        ctx.fillStyle = el.color || "#FFFFFF";
        ctx.textBaseline = "top";
        ctx.fillText(el.text || "Texto livre", el.x*s, el.y*s);
        break;
      }
      case "shape": {
        ctx.globalAlpha = el.opacity || 1;
        ctx.fillStyle = resolveColor(el.color);
        if (el.shape === "circle") {
          ctx.beginPath();
          ctx.arc((el.x + el.w/2)*s, (el.y + el.h/2)*s, (Math.min(el.w,el.h)/2)*s, 0, Math.PI*2);
          ctx.fill();
        } else {
          roundRect(ctx, el.x*s, el.y*s, el.w*s, el.h*s, (el.radius||0)*s);
          ctx.fill();
        }
        ctx.globalAlpha = 1;
        break;
      }
      case "decoLine": {
        ctx.strokeStyle = resolveColor(el.color);
        ctx.lineWidth = el.thickness*s;
        ctx.lineCap = "round";
        ctx.beginPath();
        if (el.dir === "vertical") {
          ctx.moveTo(el.x*s, el.y*s);
          ctx.lineTo(el.x*s, (el.y+el.len)*s);
        } else if (el.dir === "diagonal") {
          ctx.moveTo(el.x*s, el.y*s);
          ctx.lineTo((el.x+el.len)*s, (el.y+el.len)*s);
        } else {
          ctx.moveTo(el.x*s, el.y*s);
          ctx.lineTo((el.x+el.len)*s, el.y*s);
        }
        ctx.stroke();
        break;
      }
      case "extraLogo": {
        if (el.src) {
          const img = new Image(); img.src = el.src;
          const lh = (el.h||60)*s, lw = (el.w||60)*s;
          ctx.drawImage(img, el.x*s, el.y*s, lw, lh);
        }
        break;
      }
    }
    ctx.restore();

    // Selection handle
    if (el.id === selectedId && !el.locked) {
      const bbox = getElBBox(el, accentColor, CANVAS_SIZES[fmt]);
      if (bbox) {
        ctx.save();
        ctx.strokeStyle = "#4361EE";
        ctx.lineWidth = 2;
        ctx.setLineDash([6,3]);
        ctx.strokeRect(bbox.x*s-4, bbox.y*s-4, bbox.w*s+8, bbox.h*s+8);
        ctx.fillStyle = "#4361EE";
        [[0,0],[1,0],[0,1],[1,1]].forEach(([hx,hy]) => {
          ctx.beginPath();
          ctx.arc((bbox.x + hx*bbox.w)*s, (bbox.y + hy*bbox.h)*s, 5, 0, Math.PI*2);
          ctx.fill();
        });
        ctx.restore();
      }
    }
  });
}

function getElBBox(el, accent, [cw,ch]) {
  switch(el.type) {
    case "line": return { x: el.x, y: el.y - 4, w: el.len1 + el.gap + el.len2, h: el.thickness + 8 };
    case "badge": return { x: el.x, y: el.y, w: 160, h: el.fontSize + el.padY*2 };
    case "title": return { x: el.x, y: el.y, w: el.maxW, h: el.maxLines * el.lineH };
    case "excerpt": return { x: el.x, y: el.y, w: el.maxW, h: el.maxLines * el.lineH };
    case "cta": return { x: el.x, y: el.y, w: 280, h: el.fontSize + el.padY*2 };
    case "logo": return { x: el.x, y: el.y, w: 100, h: el.h };
    case "freetext": return { x: el.x, y: el.y, w: 200, h: el.fontSize + 8 };
    case "shape": return { x: el.x, y: el.y, w: el.w, h: el.h };
    case "decoLine": return el.dir === "vertical" ? { x: el.x-4, y: el.y, w: 8, h: el.len } : { x: el.x, y: el.y-4, w: el.len, h: 8 };
    case "extraLogo": return { x: el.x, y: el.y, w: el.w||60, h: el.h||60 };
    default: return null;
  }
}

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x+r,y); ctx.lineTo(x+w-r,y);
  ctx.quadraticCurveTo(x+w,y,x+w,y+r);
  ctx.lineTo(x+w,y+h-r); ctx.quadraticCurveTo(x+w,y+h,x+w-r,y+h);
  ctx.lineTo(x+r,y+h); ctx.quadraticCurveTo(x,y+h,x,y+h-r);
  ctx.lineTo(x,y+r); ctx.quadraticCurveTo(x,y,x+r,y);
  ctx.closePath();
}

function wrapText(ctx, txt, maxW, maxL) {
  const words = txt.split(" "); const lines = []; let cur = "";
  for (const w of words) {
    const t = cur ? `${cur} ${w}` : w;
    if (ctx.measureText(t).width > maxW) { if(cur) lines.push(cur); cur=w; } else cur=t;
    if (lines.length >= maxL) break;
  }
  if (cur && lines.length < maxL) lines.push(cur);
  if (lines.length === maxL && lines[maxL-1]?.length > 3) lines[maxL-1] = lines[maxL-1].slice(0,-3)+"…";
  return lines;
}

// ── Property Panel ────────────────────────────────────────────
function PropRow({ label, children }) {
  return (
    <div style={{display:"flex",alignItems:"center",gap:8,marginBottom:8}}>
      <span style={{fontSize:11,fontWeight:700,color:"#98A2B3",textTransform:"uppercase",letterSpacing:"0.4px",width:80,flexShrink:0}}>{label}</span>
      <div style={{flex:1}}>{children}</div>
    </div>
  );
}

function Slider({ value, min, max, step=1, onChange }) {
  return (
    <input type="range" min={min} max={max} step={step} value={value} onChange={e=>onChange(Number(e.target.value))}
      style={{width:"100%",accentColor:"var(--accent,#FF6B35)"}} />
  );
}

function NumInput({ value, onChange, min, max, step=1 }) {
  return (
    <input type="number" value={value} min={min} max={max} step={step} onChange={e=>onChange(Number(e.target.value))}
      style={{width:"100%",padding:"5px 8px",border:"1px solid #EAECF0",borderRadius:7,font:"400 13px 'Outfit',sans-serif",outline:"none"}} />
  );
}

function ColorInput({ value, onChange }) {
  const isAccent = value === "__accent__";
  return (
    <div style={{display:"flex",gap:6,alignItems:"center"}}>
      {!isAccent && <input type="color" value={value||"#FFFFFF"} onChange={e=>onChange(e.target.value)}
        style={{width:32,height:32,padding:0,border:"1px solid #EAECF0",borderRadius:7,cursor:"pointer"}} />}
      <button onClick={()=>onChange(isAccent?"#FFFFFF":"__accent__")}
        style={{fontSize:11,padding:"4px 8px",borderRadius:6,border:"1px solid #EAECF0",background:isAccent?"#FF6B35":"transparent",color:isAccent?"#fff":"#475467",cursor:"pointer",fontWeight:600}}>
        {isAccent?"✓ Cor do portal":"Usar cor portal"}
      </button>
    </div>
  );
}

function FontSelect({ value, onChange }) {
  const [custom, setCustom] = useState(!FONTS.includes(value));
  return (
    <div style={{display:"flex",flexDirection:"column",gap:4}}>
      <select value={custom?"__custom__":value} onChange={e=>{if(e.target.value==="__custom__"){setCustom(true);}else{setCustom(false);onChange(e.target.value);}}}
        style={{padding:"5px 8px",border:"1px solid #EAECF0",borderRadius:7,font:"400 13px 'Outfit',sans-serif",outline:"none"}}>
        {FONTS.map(f=><option key={f} value={f}>{f}</option>)}
        <option value="__custom__">Outra fonte…</option>
      </select>
      {custom && <input placeholder="Ex: Bebas Neue" value={FONTS.includes(value)?"":value} onChange={e=>onChange(e.target.value)}
        style={{padding:"5px 8px",border:"1px solid #EAECF0",borderRadius:7,font:"400 13px 'Outfit',sans-serif",outline:"none"}} />}
    </div>
  );
}

function ElementProps({ el, onChange, accentColor, onDelete, onImgUpload }) {
  if (!el) return <div style={{padding:20,color:"#98A2B3",fontSize:13,textAlign:"center"}}>Clique em um elemento para editar</div>;

  const up = (k,v) => onChange({...el,[k]:v});

  return (
    <div style={{padding:"12px 16px"}}>
      <div style={{display:"flex",justifyContent:"space-between",alignItems:"center",marginBottom:12}}>
        <span style={{fontWeight:800,fontSize:14}}>{el.label}</span>
        {!el.locked && <button onClick={onDelete} style={{background:"#FEF3F2",color:"#D92D20",border:"1px solid #FECDCA",borderRadius:7,padding:"4px 8px",cursor:"pointer",display:"flex",alignItems:"center",gap:4,fontSize:12,fontWeight:600}}>{ico.trash} Remover</button>}
      </div>

      {/* Position */}
      {!el.locked && (
        <>
          <PropRow label="X">
            <div style={{display:"flex",gap:6}}>
              <NumInput value={el.x} onChange={v=>up("x",v)} min={-200} max={1200} />
            </div>
          </PropRow>
          <PropRow label="Y">
            <NumInput value={el.y} onChange={v=>up("y",v)} min={-200} max={2000} />
          </PropRow>
        </>
      )}

      {/* Overlay */}
      {el.type==="overlay" && <>
        <PropRow label="Opacidade"><Slider value={el.opacity} min={0} max={1} step={0.01} onChange={v=>up("opacity",v)} /></PropRow>
        <PropRow label="Início Y"><Slider value={el.startY} min={0} max={1} step={0.01} onChange={v=>up("startY",v)} /></PropRow>
        <PropRow label="Cor"><input type="color" value={el.color} onChange={e=>up("color",e.target.value)} style={{width:32,height:32,padding:0,border:"1px solid #EAECF0",borderRadius:7,cursor:"pointer"}} /></PropRow>
      </>}

      {/* Line accent */}
      {el.type==="line" && <>
        <PropRow label="Comprimento 1"><NumInput value={el.len1} onChange={v=>up("len1",v)} min={4} max={400} /></PropRow>
        <PropRow label="Comprimento 2"><NumInput value={el.len2} onChange={v=>up("len2",v)} min={4} max={200} /></PropRow>
        <PropRow label="Espaço"><NumInput value={el.gap} onChange={v=>up("gap",v)} min={0} max={40} /></PropRow>
        <PropRow label="Espessura"><NumInput value={el.thickness} onChange={v=>up("thickness",v)} min={1} max={20} /></PropRow>
        <PropRow label="Cor"><ColorInput value={el.color} onChange={v=>up("color",v)} /></PropRow>
      </>}

      {/* Badge / CTA */}
      {(el.type==="badge"||el.type==="cta") && <>
        <PropRow label="Fonte"><FontSelect value={el.fontFamily} onChange={v=>up("fontFamily",v)} /></PropRow>
        <PropRow label="Tamanho"><NumInput value={el.fontSize} onChange={v=>up("fontSize",v)} min={8} max={72} /></PropRow>
        <PropRow label="Peso">
          <select value={el.fontWeight} onChange={e=>up("fontWeight",e.target.value)}
            style={{padding:"5px 8px",border:"1px solid #EAECF0",borderRadius:7,font:"400 13px 'Outfit',sans-serif",outline:"none",width:"100%"}}>
            {["400","500","600","700","800","900"].map(w=><option key={w} value={w}>{w}</option>)}
          </select>
        </PropRow>
        <PropRow label="Cor fundo"><ColorInput value={el.color} onChange={v=>up("color",v)} /></PropRow>
        <PropRow label="Cor texto"><input type="color" value={el.textColor} onChange={e=>up("textColor",e.target.value)} style={{width:32,height:32,padding:0,border:"1px solid #EAECF0",borderRadius:7,cursor:"pointer"}} /></PropRow>
        <PropRow label="Raio"><NumInput value={el.radius} onChange={v=>up("radius",v)} min={0} max={50} /></PropRow>
        <PropRow label="Pad X"><NumInput value={el.padX} onChange={v=>up("padX",v)} min={0} max={60} /></PropRow>
        <PropRow label="Pad Y"><NumInput value={el.padY} onChange={v=>up("padY",v)} min={0} max={40} /></PropRow>
      </>}

      {/* Title / Excerpt */}
      {(el.type==="title"||el.type==="excerpt") && <>
        <PropRow label="Fonte"><FontSelect value={el.fontFamily} onChange={v=>up("fontFamily",v)} /></PropRow>
        <PropRow label="Tamanho"><NumInput value={el.fontSize} onChange={v=>up("fontSize",v)} min={8} max={120} /></PropRow>
        <PropRow label="Peso">
          <select value={el.fontWeight} onChange={e=>up("fontWeight",e.target.value)}
            style={{padding:"5px 8px",border:"1px solid #EAECF0",borderRadius:7,font:"400 13px 'Outfit',sans-serif",outline:"none",width:"100%"}}>
            {["400","500","600","700","800","900"].map(w=><option key={w} value={w}>{w}</option>)}
          </select>
        </PropRow>
        <PropRow label="Cor"><input type="color" value={el.color?.startsWith("rgba")?`#ffffff`:el.color} onChange={e=>up("color",e.target.value)} style={{width:32,height:32,padding:0,border:"1px solid #EAECF0",borderRadius:7,cursor:"pointer"}} /></PropRow>
        <PropRow label="Max linhas"><NumInput value={el.maxLines} onChange={v=>up("maxLines",v)} min={1} max={10} /></PropRow>
        <PropRow label="Entrelinha"><NumInput value={el.lineH} onChange={v=>up("lineH",v)} min={10} max={120} /></PropRow>
        <PropRow label="Largura max"><NumInput value={el.maxW} onChange={v=>up("maxW",v)} min={100} max={1080} /></PropRow>
      </>}

      {/* Logo */}
      {el.type==="logo" && <>
        <PropRow label="Altura"><NumInput value={el.h} onChange={v=>up("h",v)} min={20} max={200} /></PropRow>
        <PropRow label="Imagem">
          <button onClick={onImgUpload} style={{display:"flex",alignItems:"center",gap:6,padding:"6px 12px",border:"1px solid #EAECF0",borderRadius:8,background:"transparent",cursor:"pointer",fontSize:12,fontWeight:600,color:"#475467"}}>
            {ico.upload} {el.src?"Trocar":"Upload"}
          </button>
        </PropRow>
      </>}

      {/* Free text */}
      {el.type==="freetext" && <>
        <PropRow label="Texto">
          <input value={el.text||""} onChange={e=>up("text",e.target.value)}
            style={{width:"100%",padding:"5px 8px",border:"1px solid #EAECF0",borderRadius:7,font:"400 13px 'Outfit',sans-serif",outline:"none",boxSizing:"border-box"}} />
        </PropRow>
        <PropRow label="Fonte"><FontSelect value={el.fontFamily||"Outfit"} onChange={v=>up("fontFamily",v)} /></PropRow>
        <PropRow label="Tamanho"><NumInput value={el.fontSize||24} onChange={v=>up("fontSize",v)} min={8} max={120} /></PropRow>
        <PropRow label="Peso">
          <select value={el.fontWeight||"400"} onChange={e=>up("fontWeight",e.target.value)}
            style={{padding:"5px 8px",border:"1px solid #EAECF0",borderRadius:7,font:"400 13px 'Outfit',sans-serif",outline:"none",width:"100%"}}>
            {["400","500","600","700","800","900"].map(w=><option key={w} value={w}>{w}</option>)}
          </select>
        </PropRow>
        <PropRow label="Cor"><input type="color" value={el.color||"#FFFFFF"} onChange={e=>up("color",e.target.value)} style={{width:32,height:32,padding:0,border:"1px solid #EAECF0",borderRadius:7,cursor:"pointer"}} /></PropRow>
      </>}

      {/* Shape */}
      {el.type==="shape" && <>
        <PropRow label="Tipo">
          <select value={el.shape||"rect"} onChange={e=>up("shape",e.target.value)}
            style={{padding:"5px 8px",border:"1px solid #EAECF0",borderRadius:7,font:"400 13px 'Outfit',sans-serif",outline:"none",width:"100%"}}>
            <option value="rect">Retângulo</option>
            <option value="circle">Círculo</option>
          </select>
        </PropRow>
        <PropRow label="Largura"><NumInput value={el.w||100} onChange={v=>up("w",v)} min={10} max={1080} /></PropRow>
        <PropRow label="Altura"><NumInput value={el.h||100} onChange={v=>up("h",v)} min={10} max={1920} /></PropRow>
        <PropRow label="Cor"><ColorInput value={el.color||"#FFFFFF"} onChange={v=>up("color",v)} /></PropRow>
        <PropRow label="Opacidade"><Slider value={el.opacity||1} min={0} max={1} step={0.01} onChange={v=>up("opacity",v)} /></PropRow>
        {el.shape!=="circle" && <PropRow label="Raio"><NumInput value={el.radius||0} onChange={v=>up("radius",v)} min={0} max={100} /></PropRow>}
      </>}

      {/* Deco Line */}
      {el.type==="decoLine" && <>
        <PropRow label="Direção">
          <select value={el.dir||"horizontal"} onChange={e=>up("dir",e.target.value)}
            style={{padding:"5px 8px",border:"1px solid #EAECF0",borderRadius:7,font:"400 13px 'Outfit',sans-serif",outline:"none",width:"100%"}}>
            <option value="horizontal">Horizontal</option>
            <option value="vertical">Vertical</option>
            <option value="diagonal">Diagonal</option>
          </select>
        </PropRow>
        <PropRow label="Comprimento"><NumInput value={el.len||100} onChange={v=>up("len",v)} min={10} max={1080} /></PropRow>
        <PropRow label="Espessura"><NumInput value={el.thickness||2} onChange={v=>up("thickness",v)} min={1} max={20} /></PropRow>
        <PropRow label="Cor"><ColorInput value={el.color||"#FFFFFF"} onChange={v=>up("color",v)} /></PropRow>
      </>}

      {/* Extra logo */}
      {el.type==="extraLogo" && <>
        <PropRow label="Largura"><NumInput value={el.w||60} onChange={v=>up("w",v)} min={10} max={500} /></PropRow>
        <PropRow label="Altura"><NumInput value={el.h||60} onChange={v=>up("h",v)} min={10} max={500} /></PropRow>
        <PropRow label="Imagem">
          <button onClick={onImgUpload} style={{display:"flex",alignItems:"center",gap:6,padding:"6px 12px",border:"1px solid #EAECF0",borderRadius:8,background:"transparent",cursor:"pointer",fontSize:12,fontWeight:600,color:"#475467"}}>
            {ico.upload} {el.src?"Trocar":"Upload"}
          </button>
        </PropRow>
      </>}
    </div>
  );
}

// ── Main Editor ───────────────────────────────────────────────
export default function DesignEditor({ portal, onClose }) {
  const [fmt, setFmt] = useState("feed");
  const [elements, setElements] = useState({ feed: null, stories: null });
  const [selectedId, setSelectedId] = useState(null);
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const [loading, setLoading] = useState(true);
  const cvRef = useRef(null);
  const logoInputRef = useRef(null);
  const imgInputRef = useRef(null);
  const dragging = useRef(null);
  const [cw, ch] = CANVAS_SIZES[fmt];

  const accentColor = portal?.color || "#FF6B35";
  const els = elements[fmt] || [];
  const selectedEl = els.find(e => e.id === selectedId) || null;

  // Load fonts
  useEffect(() => {
    const toLoad = [...FONTS, "Outfit"].filter(Boolean);
    const link = document.createElement("link");
    link.href = `https://fonts.googleapis.com/css2?${toLoad.map(f=>`family=${f.replace(/ /g,"+")}:wght@400;500;600;700;800;900`).join("&")}&display=swap`;
    link.rel = "stylesheet";
    document.head.appendChild(link);
  }, []);

  // Load from Supabase
  useEffect(() => {
    if (!portal?.id) return;
    loadDesigns();
  }, [portal?.id]);

  const loadDesigns = async () => {
    setLoading(true);
    const { data } = await supabase.from("portal_designs").select("*").eq("portal_id", portal.id);
    const designs = { feed: null, stories: null };
    if (data) {
      data.forEach(d => { designs[d.format] = d.elements; });
    }
    setElements({
      feed: designs.feed || defaultElements(...CANVAS_SIZES.feed),
      stories: designs.stories || defaultElements(...CANVAS_SIZES.stories),
    });
    setLoading(false);
  };

  // Render canvas
  useEffect(() => {
    if (!cvRef.current || !els.length) return;
    const cv = cvRef.current;
    cv.width = Math.round(cw * SCALE);
    cv.height = Math.round(ch * SCALE);
    renderCanvas(cv, els, accentColor, fmt, selectedId, null);
  }, [els, selectedId, fmt, accentColor]);

  const updateEl = (updated) => {
    setElements(prev => ({
      ...prev,
      [fmt]: prev[fmt].map(e => e.id === updated.id ? updated : e)
    }));
  };

  const deleteEl = (id) => {
    setElements(prev => ({ ...prev, [fmt]: prev[fmt].filter(e => e.id !== id) }));
    setSelectedId(null);
  };

  const addElement = (type) => {
    const [cw, ch] = CANVAS_SIZES[fmt];
    const base = { id: genId(), locked: false };
    let el;
    switch(type) {
      case "freetext": el = { ...base, type:"freetext", label:"Texto livre", x:80, y:ch/2, text:"Seu texto aqui", fontSize:32, fontFamily:"Outfit", fontWeight:"700", color:"#FFFFFF" }; break;
      case "shape": el = { ...base, type:"shape", label:"Forma", x:100, y:ch/2, w:200, h:80, shape:"rect", color:"__accent__", opacity:0.8, radius:8 }; break;
      case "decoLine": el = { ...base, type:"decoLine", label:"Linha decorativa", x:80, y:ch/2, len:200, thickness:3, color:"#FFFFFF", dir:"horizontal" }; break;
      case "extraLogo": el = { ...base, type:"extraLogo", label:"Imagem extra", x:200, y:80, w:80, h:80, src:null }; break;
      default: return;
    }
    setElements(prev => ({ ...prev, [fmt]: [...prev[fmt], el] }));
    setSelectedId(el.id);
  };

  // Drag handlers
  const onMouseDown = useCallback((e) => {
    const cv = cvRef.current;
    if (!cv) return;
    const rect = cv.getBoundingClientRect();
    const mx = (e.clientX - rect.left) / SCALE;
    const my = (e.clientY - rect.top) / SCALE;

    // Find clicked element (reverse order — top layer first)
    const clicked = [...els].reverse().find(el => {
      if (el.locked) return false;
      const bbox = getElBBox(el, accentColor, CANVAS_SIZES[fmt]);
      if (!bbox) return false;
      return mx >= bbox.x-8 && mx <= bbox.x+bbox.w+8 && my >= bbox.y-8 && my <= bbox.y+bbox.h+8;
    });

    if (clicked) {
      setSelectedId(clicked.id);
      dragging.current = { id: clicked.id, startX: mx, startY: my, origX: clicked.x, origY: clicked.y };
    } else {
      setSelectedId(null);
    }
  }, [els, accentColor, fmt]);

  const onMouseMove = useCallback((e) => {
    if (!dragging.current) return;
    const cv = cvRef.current;
    const rect = cv.getBoundingClientRect();
    const mx = (e.clientX - rect.left) / SCALE;
    const my = (e.clientY - rect.top) / SCALE;
    const dx = mx - dragging.current.startX;
    const dy = my - dragging.current.startY;
    const el = els.find(e => e.id === dragging.current.id);
    if (el) updateEl({ ...el, x: Math.round(dragging.current.origX + dx), y: Math.round(dragging.current.origY + dy) });
  }, [els]);

  const onMouseUp = () => { dragging.current = null; };

  const save = async () => {
    setSaving(true);
    for (const f of ["feed","stories"]) {
      const fmtEls = elements[f];
      if (!fmtEls) continue;
      const [cw,ch] = CANVAS_SIZES[f];
      await supabase.from("portal_designs").upsert({
        portal_id: portal.id,
        format: f,
        elements: fmtEls,
        canvas_w: cw,
        canvas_h: ch,
      }, { onConflict: "portal_id,format" });
    }
    setSaving(false); setSaved(true);
    setTimeout(() => setSaved(false), 2500);
  };

  const handleLogoUpload = (e) => {
    const file = e.target.files?.[0]; if (!file) return;
    const reader = new FileReader();
    reader.onload = ev => {
      const el = els.find(e => e.id === selectedId);
      if (el) updateEl({ ...el, src: ev.target.result });
    };
    reader.readAsDataURL(file);
  };

  if (loading) return (
    <div style={{position:"fixed",inset:0,background:"rgba(0,0,0,0.5)",zIndex:200,display:"flex",alignItems:"center",justifyContent:"center"}}>
      <div style={{background:"#fff",borderRadius:16,padding:32,textAlign:"center",fontFamily:"'Outfit',sans-serif"}}>
        <div style={{fontSize:32,marginBottom:8}}>🎨</div>
        <div style={{color:"#475467"}}>Carregando editor…</div>
      </div>
    </div>
  );

  const addBtns = [
    { type:"freetext", icon:ico.text, label:"Texto" },
    { type:"shape",    icon:ico.rect, label:"Forma" },
    { type:"decoLine", icon:ico.line, label:"Linha" },
    { type:"extraLogo",icon:ico.img,  label:"Imagem" },
  ];

  return (
    <div style={{position:"fixed",inset:0,background:"#0F172A",zIndex:200,display:"flex",flexDirection:"column",fontFamily:"'Outfit',-apple-system,sans-serif"}}>
      {/* Header */}
      <div style={{background:"#1E293B",borderBottom:"1px solid #334155",padding:"12px 20px",display:"flex",alignItems:"center",justifyContent:"space-between",flexShrink:0}}>
        <div style={{display:"flex",alignItems:"center",gap:12}}>
          <span style={{color:"#fff",fontWeight:800,fontSize:16}}>🎨 Editor de Arte — {portal?.name}</span>
          <div style={{display:"flex",gap:4,background:"#0F172A",borderRadius:8,padding:3}}>
            {["feed","stories"].map(f => (
              <button key={f} onClick={()=>setFmt(f)}
                style={{padding:"5px 14px",borderRadius:6,border:"none",cursor:"pointer",font:"700 12px 'Outfit',sans-serif",
                  background:fmt===f?accentColor:"transparent",color:fmt===f?"#fff":"#94A3B8"}}>
                {f === "feed" ? "Feed" : "Stories"}
              </button>
            ))}
          </div>
        </div>
        <div style={{display:"flex",gap:8}}>
          <button onClick={save} disabled={saving}
            style={{display:"flex",alignItems:"center",gap:6,padding:"8px 18px",borderRadius:9,border:"none",
              background:saved?"#059669":accentColor,color:"#fff",font:"700 13px 'Outfit',sans-serif",cursor:"pointer"}}>
            {ico.save} {saving?"Salvando…":saved?"Salvo ✓":"Salvar"}
          </button>
          <button onClick={onClose}
            style={{display:"flex",alignItems:"center",gap:6,padding:"8px 14px",borderRadius:9,border:"1px solid #334155",
              background:"transparent",color:"#94A3B8",font:"700 13px 'Outfit',sans-serif",cursor:"pointer"}}>
            {ico.x} Fechar
          </button>
        </div>
      </div>

      {/* Body */}
      <div style={{flex:1,display:"flex",overflow:"hidden"}}>

        {/* Left — Layers */}
        <div style={{width:200,background:"#1E293B",borderRight:"1px solid #334155",display:"flex",flexDirection:"column",overflow:"hidden"}}>
          <div style={{padding:"10px 12px",borderBottom:"1px solid #334155",display:"flex",alignItems:"center",gap:6,color:"#94A3B8",fontSize:12,fontWeight:700}}>
            {ico.layers} CAMADAS
          </div>
          <div style={{flex:1,overflowY:"auto"}}>
            {[...els].reverse().map((el,i) => (
              <div key={el.id} onClick={()=>setSelectedId(el.id)}
                style={{display:"flex",alignItems:"center",gap:8,padding:"8px 12px",cursor:"pointer",
                  background:el.id===selectedId?"rgba(255,255,255,0.06)":"transparent",
                  borderLeft:`3px solid ${el.id===selectedId?accentColor:"transparent"}`}}>
                <span style={{color:"#64748B",fontSize:12}}>{el.locked?ico.lock:ico.eye}</span>
                <span style={{color:el.id===selectedId?"#fff":"#94A3B8",fontSize:12,fontWeight:el.id===selectedId?700:400,overflow:"hidden",textOverflow:"ellipsis",whiteSpace:"nowrap"}}>{el.label}</span>
              </div>
            ))}
          </div>
          {/* Add elements */}
          <div style={{borderTop:"1px solid #334155",padding:10}}>
            <div style={{fontSize:10,fontWeight:700,color:"#64748B",marginBottom:8,letterSpacing:"0.5px"}}>ADICIONAR</div>
            <div style={{display:"grid",gridTemplateColumns:"1fr 1fr",gap:6}}>
              {addBtns.map(b => (
                <button key={b.type} onClick={()=>addElement(b.type)}
                  style={{display:"flex",flexDirection:"column",alignItems:"center",gap:3,padding:"8px 4px",borderRadius:8,border:"1px solid #334155",background:"transparent",cursor:"pointer",color:"#94A3B8"}}>
                  <span style={{color:accentColor}}>{b.icon}</span>
                  <span style={{fontSize:10,fontWeight:600}}>{b.label}</span>
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Center — Canvas */}
        <div style={{flex:1,display:"flex",alignItems:"center",justifyContent:"center",overflow:"auto",padding:20,background:"#0F172A"}}>
          <div style={{position:"relative"}}>
            <canvas ref={cvRef}
              style={{display:"block",cursor:"grab",borderRadius:8,boxShadow:"0 8px 40px rgba(0,0,0,0.6)"}}
              onMouseDown={onMouseDown} onMouseMove={onMouseMove} onMouseUp={onMouseUp} onMouseLeave={onMouseUp}
            />
            <div style={{position:"absolute",bottom:-28,left:0,right:0,textAlign:"center",color:"#475467",fontSize:11}}>
              {cw}×{ch}px · Escala {Math.round(SCALE*100)}%
            </div>
          </div>
        </div>

        {/* Right — Properties */}
        <div style={{width:260,background:"#1E293B",borderLeft:"1px solid #334155",display:"flex",flexDirection:"column",overflow:"hidden"}}>
          <div style={{padding:"10px 12px",borderBottom:"1px solid #334155",color:"#94A3B8",fontSize:12,fontWeight:700}}>PROPRIEDADES</div>
          <div style={{flex:1,overflowY:"auto"}}>
            <ElementProps
              el={selectedEl}
              onChange={updateEl}
              accentColor={accentColor}
              onDelete={() => selectedEl && deleteEl(selectedEl.id)}
              onImgUpload={() => {
                if (selectedEl?.type === "logo" || selectedEl?.type === "extraLogo") logoInputRef.current?.click();
              }}
            />
          </div>
        </div>
      </div>

      {/* Hidden file inputs */}
      <input ref={logoInputRef} type="file" accept="image/*" hidden onChange={handleLogoUpload} />
      <input ref={imgInputRef} type="file" accept="image/*" hidden onChange={handleLogoUpload} />
    </div>
  );
}
