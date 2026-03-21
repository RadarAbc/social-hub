import { useState, useEffect, useRef, useCallback } from "react";
 
/* ═══════════════════════════════════════════════════════════════
   SocialHub v3 — WordPress + Vídeos → Redes Sociais
   Ultra-clean · Editorial · Mobile-first · Multi-portal
   ═══════════════════════════════════════════════════════════════ */
 
const FORMATS = {
  feed:    { w: 1080, h: 1350, label: "Feed",    tag: "1080×1350" },
  stories: { w: 1080, h: 1920, label: "Stories", tag: "1080×1920" },
};
 
const COLORS = ["#FF6B35","#2EC4B6","#5B5EA6","#E84855","#3185FC","#43AA8B","#F72585","#4361EE"];
 
const newPortal = (i) => ({
  id: Date.now() + "_" + i,
  name: `Portal ${i + 1}`,
  url: "",
  color: COLORS[i % COLORS.length],
  logo: null,
  cta: "Leia a matéria completa →",
  instagram: "",
  facebook: "",
  tiktok: "",
  webhookPublish: "",
  webhookN8n: "",
  sheetsId: "",
});
 
const d = (h) => { const t = document.createElement("textarea"); t.innerHTML = h; return t.value; };
const st = (h) => h.replace(/<[^>]*>/g, "");
 
async function wpFetch(url, n = 12) {
  const base = url.replace(/\/+$/, "");
  const r = await fetch(`${base}/wp-json/wp/v2/posts?per_page=${n}&_embed&orderby=date&order=desc`);
  if (!r.ok) throw new Error(`Erro ${r.status} — verifique a URL`);
  return (await r.json()).map(p => ({
    id: p.id,
    title: d(p.title?.rendered || ""),
    excerpt: d(st(p.excerpt?.rendered || "")).slice(0, 200),
    date: p.date,
    link: p.link,
    img: p._embedded?.["wp:featuredmedia"]?.[0]?.source_url || null,
    cats: (p._embedded?.["wp:term"]?.[0] || []).map(c => c.name),
  }));
}
 
// Converte URL para base64 via proxy local do Vite
async function urlToBase64(url) {
  try {
    const r = await fetch(`/api/img-proxy?url=${encodeURIComponent(url)}`);
    if (!r.ok) throw new Error("proxy failed");
    const blob = await r.blob();
    return await new Promise((res, rej) => {
      const reader = new FileReader();
      reader.onload = () => res(reader.result);
      reader.onerror = rej;
      reader.readAsDataURL(blob);
    });
  } catch { return null; }
}
 
function loadImg(s) {
  return new Promise((res, rej) => {
    const i = new Image();
    i.onload = () => res(i);
    i.onerror = rej;
    i.src = s;
  });
}
 
function wrapLines(ctx, txt, mw, ml) {
  const words = txt.split(" "), lines = []; let cur = "";
  for (const w of words) {
    const t = cur ? `${cur} ${w}` : w;
    if (ctx.measureText(t).width > mw) { if (cur) lines.push(cur); cur = w; } else cur = t;
    if (lines.length >= ml) break;
  }
  if (cur && lines.length < ml) lines.push(cur);
  if (lines.length === ml && lines[ml-1]?.length > 3) lines[ml-1] = lines[ml-1].slice(0,-3) + "…";
  return lines;
}
 
function rrect(ctx, x, y, w, h, r) {
  ctx.beginPath(); ctx.moveTo(x+r,y); ctx.lineTo(x+w-r,y); ctx.quadraticCurveTo(x+w,y,x+w,y+r);
  ctx.lineTo(x+w,y+h-r); ctx.quadraticCurveTo(x+w,y+h,x+w-r,y+h); ctx.lineTo(x+r,y+h);
  ctx.quadraticCurveTo(x,y+h,x,y+h-r); ctx.lineTo(x,y+r); ctx.quadraticCurveTo(x,y,x+r,y); ctx.closePath();
}
 
async function makeArt(post, portal, fmt, mask) {
  const { w, h } = FORMATS[fmt];
  const cv = document.createElement("canvas"); cv.width = w; cv.height = h;
  const ctx = cv.getContext("2d");
 
  if (post.img) {
    try {
      const b64 = await urlToBase64(post.img);
      const imgSrc = b64 || post.img;
      const img = await loadImg(imgSrc);
      const ir = img.width/img.height, cr = w/h;
      let sw,sh,sx,sy;
      if (ir>cr) { sh=img.height; sw=sh*cr; sx=(img.width-sw)/2; sy=0; }
      else { sw=img.width; sh=sw/cr; sx=0; sy=(img.height-sh)/2; }
      ctx.drawImage(img,sx,sy,sw,sh,0,0,w,h);
    } catch { ctx.fillStyle="#eee"; ctx.fillRect(0,0,w,h); }
  } else {
    const g = ctx.createLinearGradient(0,0,w,h);
    g.addColorStop(0, portal.color); g.addColorStop(1,"#111");
    ctx.fillStyle = g; ctx.fillRect(0,0,w,h);
  }
 
  const ov = ctx.createLinearGradient(0,h*0.15,0,h);
  ov.addColorStop(0,"rgba(0,0,0,0)"); ov.addColorStop(0.4,"rgba(0,0,0,0.35)"); ov.addColorStop(1,"rgba(0,0,0,0.82)");
  ctx.fillStyle=ov; ctx.fillRect(0,0,w,h);
  const tg = ctx.createLinearGradient(0,0,0,h*0.18);
  tg.addColorStop(0,"rgba(0,0,0,0.5)"); tg.addColorStop(1,"rgba(0,0,0,0)");
  ctx.fillStyle=tg; ctx.fillRect(0,0,w,h*0.18);
 
  if (mask) { try { const m = await loadImg(mask); ctx.drawImage(m,0,0,w,h); } catch {} }
 
  const pad = 72; let yy = h - 390;
 
  ctx.fillStyle = portal.color; ctx.fillRect(pad, yy-14, 50, 4); ctx.fillRect(pad+58, yy-14, 16, 4);
 
  if (post.cats?.length) {
    const cat = post.cats[0].toUpperCase();
    ctx.font = "700 16px 'Outfit', sans-serif";
    const cw = ctx.measureText(cat).width;
    ctx.fillStyle = portal.color; rrect(ctx, pad, 50, cw+26, 32, 7); ctx.fill();
    ctx.fillStyle = "#FFF"; ctx.textBaseline = "middle"; ctx.fillText(cat, pad+13, 66);
  }
 
  ctx.fillStyle = "#FFF"; ctx.font = "800 48px 'Outfit', sans-serif"; ctx.textBaseline = "top";
  wrapLines(ctx, post.title, w-pad*2, 4).forEach((l,i) => ctx.fillText(l, pad, yy + i*58));
  yy += wrapLines(ctx, post.title, w-pad*2, 4).length * 58 + 16;
 
  if (post.excerpt) {
    ctx.fillStyle = "rgba(255,255,255,0.82)"; ctx.font = "400 19px 'Outfit', sans-serif";
    wrapLines(ctx, post.excerpt, w-pad*2, 3).forEach((l,i) => ctx.fillText(l, pad, yy + i*27));
    yy += wrapLines(ctx, post.excerpt, w-pad*2, 3).length * 27 + 22;
  }
 
  const cta = portal.cta || "Leia mais →";
  ctx.font = "700 20px 'Outfit', sans-serif";
  const ctw = ctx.measureText(cta).width+44;
  ctx.fillStyle = portal.color; rrect(ctx, pad, yy, ctw, 48, 24); ctx.fill();
  ctx.fillStyle = "#FFF"; ctx.textBaseline = "middle"; ctx.fillText(cta, pad+22, yy+24);
 
  if (portal.logo) { try { const lg = await loadImg(portal.logo); const lh=44,lw=(lg.width/lg.height)*lh; ctx.drawImage(lg,w-pad-lw,46,lw,lh); } catch {} }
 
  return cv.toDataURL("image/png");
}
 
const Ic = ({children, size=18}) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">{children}</svg>
);
 
const ico = {
  news:     <Ic><circle cx="12" cy="12" r="10"/><path d="M2 12h20M12 2a15.3 15.3 0 014 10 15.3 15.3 0 01-4 10 15.3 15.3 0 01-4-10A15.3 15.3 0 0112 2z"/></Ic>,
  video:    <Ic><polygon points="23 7 16 12 23 17 23 7"/><rect x="1" y="5" width="15" height="14" rx="2"/></Ic>,
  art:      <Ic><rect x="3" y="3" width="18" height="18" rx="2"/><circle cx="8.5" cy="8.5" r="1.5"/><path d="M21 15l-5-5L5 21"/></Ic>,
  send:     <Ic><path d="M22 2L11 13M22 2l-7 20-4-9-9-4z"/></Ic>,
  gear:     <Ic><circle cx="12" cy="12" r="3"/><path d="M12 1v2m0 18v2M4.22 4.22l1.42 1.42m12.72 12.72l1.42 1.42M1 12h2m18 0h2M4.22 19.78l1.42-1.42M18.36 5.64l1.42-1.42"/></Ic>,
  dl:       <Ic><path d="M21 15v4a2 2 0 01-2 2H5a2 2 0 01-2-2v-4"/><polyline points="7 10 12 15 17 10"/><line x1="12" y1="15" x2="12" y2="3"/></Ic>,
  plus:     <Ic><line x1="12" y1="5" x2="12" y2="19"/><line x1="5" y1="12" x2="19" y2="12"/></Ic>,
  trash:    <Ic><polyline points="3 6 5 6 21 6"/><path d="M19 6v14a2 2 0 01-2 2H7a2 2 0 01-2-2V6m3 0V4a2 2 0 012-2h4a2 2 0 012 2v2"/></Ic>,
  copy:     <Ic><rect x="9" y="9" width="13" height="13" rx="2"/><path d="M5 15H4a2 2 0 01-2-2V4a2 2 0 012-2h9a2 2 0 012 2v1"/></Ic>,
  check:    <Ic><polyline points="20 6 9 17 4 12"/></Ic>,
  bolt:     <Ic><polygon points="13 2 3 14 12 14 11 22 21 10 12 10 13 2"/></Ic>,
  refresh:  <Ic><polyline points="23 4 23 10 17 10"/><polyline points="1 20 1 14 7 14"/><path d="M3.51 9a9 9 0 0114.85-3.36L23 10M1 14l4.64 4.36A9 9 0 0020.49 15"/></Ic>,
  link:     <Ic><path d="M10 13a5 5 0 007.54.54l3-3a5 5 0 00-7.07-7.07l-1.72 1.71"/><path d="M14 11a5 5 0 00-7.54-.54l-3 3a5 5 0 007.07 7.07l1.71-1.71"/></Ic>,
  upload:   <Ic><path d="M21 15v4a2 2 0 01-2 2H5a2 2 0 01-2-2v-4"/><polyline points="17 8 12 3 7 8"/><line x1="12" y1="3" x2="12" y2="15"/></Ic>,
  x:        <Ic><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></Ic>,
  chev:     <Ic size={14}><polyline points="6 9 12 15 18 9"/></Ic>,
  layout:   <Ic><rect x="3" y="3" width="18" height="18" rx="2"/><line x1="3" y1="9" x2="21" y2="9"/><line x1="9" y1="21" x2="9" y2="9"/></Ic>,
  play:     <Ic><circle cx="12" cy="12" r="10"/><polygon points="10 8 16 12 10 16 10 8"/></Ic>,
  star:     <Ic><polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2"/></Ic>,
};
 
export default function SocialHub() {
  const [portals, setPortals] = useState(() => {
    try { const v = localStorage.getItem("sh3"); return v ? JSON.parse(v) : [newPortal(0)]; } catch { return [newPortal(0)]; }
  });
  const [pi, setPi] = useState(0);
  const [tab, setTab] = useState("news");
  const [posts, setPosts] = useState([]);
  const [loading, setLoading] = useState(false);
  const [err, setErr] = useState(null);
  const [sel, setSel] = useState(null);
  const [img, setImg] = useState(null);
  const [genning, setGenning] = useState(false);
  const [fmt, setFmt] = useState("feed");
  const [mask, setMask] = useState(null);
  const [caption, setCaption] = useState("");
  const [pubSt, setPubSt] = useState(null);
  const [vidUrl, setVidUrl] = useState("");
  const [vidHist, setVidHist] = useState([]);
  const [vidLoad, setVidLoad] = useState(false);
  const [batch, setBatch] = useState(false);
  const [bSel, setBSel] = useState(new Set());
  const [bRes, setBRes] = useState([]);
  const [bLoad, setBLoad] = useState(false);
  const [drop, setDrop] = useState(false);
  const [copied, setCopied] = useState(false);
  const maskR = useRef(null), logoR = useRef(null);
 
  const portal = portals[pi] || portals[0];
  const accent = portal.color;
 
  useEffect(() => { try { localStorage.setItem("sh3", JSON.stringify(portals)); } catch {} }, [portals]);
  useEffect(() => {
    if (!document.getElementById("sh3-fonts")) {
      const l = document.createElement("link"); l.id = "sh3-fonts";
      l.href = "https://fonts.googleapis.com/css2?family=Outfit:wght@300;400;500;600;700;800;900&display=swap";
      l.rel = "stylesheet"; document.head.appendChild(l);
    }
  }, []);
 
  const up = (k,v) => setPortals(p => p.map((x,i) => i===pi ? {...x,[k]:v} : x));
 
  const fetchPosts = useCallback(async () => {
    if (!portal.url) { setErr("Adicione a URL do WordPress nas Configurações"); return; }
    setLoading(true); setErr(null);
    try { setPosts(await wpFetch(portal.url)); } catch(e) { setErr(e.message); }
    setLoading(false);
  }, [portal.url]);
 
  const generate = async (post) => {
    setGenning(true); setSel(post);
    try {
      const i = await makeArt(post, portal, fmt, mask);
      setImg(i);
      setCaption(`📰 ${post.title}\n\n${post.excerpt}\n\n${portal.cta}\n🔗 ${post.link}\n\n${post.cats.map(c=>`#${c.replace(/\s/g,"")}`).join(" ")}`);
      setTab("art");
    } catch(e) { setErr(e.message); }
    setGenning(false);
  };
 
  const batchGen = async () => {
    setBLoad(true); const r = [];
    for (const id of bSel) {
      const p = posts.find(x=>x.id===id);
      if (p) try { r.push({post:p, img: await makeArt(p,portal,fmt,mask), ok:true}); } catch { r.push({post:p,img:null,ok:false}); }
    }
    setBRes(r); setBLoad(false);
  };
 
  const dl = (url,name) => { const a=document.createElement("a"); a.href=url; a.download=name||"post.png"; a.click(); };
 
  const publish = async () => {
    if (!portal.webhookPublish) { setErr("Configure o webhook de publicação"); return; }
    setPubSt("sending");
    try {
      const r = await fetch(portal.webhookPublish, { method:"POST", headers:{"Content-Type":"application/json"}, body: JSON.stringify({ portal:portal.name, image:img, caption, format:fmt, post:sel, ts: new Date().toISOString() }) });
      setPubSt(r.ok?"ok":"err");
    } catch { setPubSt("err"); }
    setTimeout(()=>setPubSt(null),3500);
  };
 
  const sendVideo = async () => {
    if (!vidUrl) { setErr("Cole a URL do vídeo"); return; }
    if (!portal.webhookN8n) { setErr("Configure o webhook n8n nas Configurações"); return; }
    setVidLoad(true); setErr(null);
    try {
      const r = await fetch(portal.webhookN8n, { method:"POST", headers:{"Content-Type":"application/json"},
        body: JSON.stringify({ body:{ payload:{ _data:{ to:"trigger", body: vidUrl }, from:"dashboard" } } }) });
      if (!r.ok) throw new Error("Erro no envio");
      setVidHist(p => [{ url:vidUrl, ts:new Date().toLocaleString("pt-BR"), type: vidUrl.includes("tiktok")?"TikTok":"Instagram" }, ...p]);
      setVidUrl("");
    } catch(e) { setErr(e.message); }
    setVidLoad(false);
  };
 
  const copyCaption = () => { navigator.clipboard?.writeText(caption); setCopied(true); setTimeout(()=>setCopied(false),2000); };
 
  const tabs = [
    { id:"news",  icon:ico.news,  label:"Notícias" },
    { id:"video", icon:ico.video, label:"Vídeos" },
    { id:"art",   icon:ico.art,   label:"Arte" },
    { id:"pub",   icon:ico.send,  label:"Publicar" },
    { id:"cfg",   icon:ico.gear,  label:"Config" },
  ];
 
  return (
    <div className="sh-app">
      <style>{`
        :root {
          --accent: ${accent};
          --bg: #FAFBFC;
          --card: #FFFFFF;
          --border: #EAECF0;
          --border2: #D0D5DD;
          --t1: #101828;
          --t2: #475467;
          --t3: #98A2B3;
          --r: 14px;
          --shadow: 0 1px 2px rgba(16,24,40,0.05);
          --shadow2: 0 4px 16px rgba(16,24,40,0.08);
          --shadow3: 0 12px 40px rgba(16,24,40,0.12);
        }
        * { box-sizing: border-box; margin: 0; }
        .sh-app {
          font-family: 'Outfit', -apple-system, sans-serif;
          background: var(--bg);
          color: var(--t1);
          min-height: 100vh;
          padding-bottom: 90px;
        }
        .sh-hdr {
          background: var(--card);
          border-bottom: 1px solid var(--border);
          padding: 14px 20px;
          position: sticky; top: 0; z-index: 50;
        }
        .sh-hdr-in {
          max-width: 1120px; margin: 0 auto;
          display: flex; align-items: center; justify-content: space-between; gap: 12px;
        }
        .sh-logo {
          font-size: 20px; font-weight: 900; letter-spacing: -0.6px;
          display: flex; align-items: center; gap: 8px;
        }
        .sh-logo em { font-style: normal; color: var(--accent); }
        .sh-pdrop { position: relative; }
        .sh-pdrop-btn {
          display: flex; align-items: center; gap: 8px;
          padding: 8px 14px; border-radius: 10px;
          border: 1px solid var(--border); background: var(--card);
          font: 600 14px 'Outfit', sans-serif; color: var(--t1);
          cursor: pointer; transition: all .15s;
        }
        .sh-pdrop-btn:hover { border-color: var(--border2); box-shadow: var(--shadow); }
        .sh-pdrop-list {
          position: absolute; top: calc(100% + 6px); right: 0;
          background: var(--card); border: 1px solid var(--border);
          border-radius: 14px; padding: 6px; min-width: 240px;
          box-shadow: var(--shadow3); z-index: 60;
          animation: fadeIn .15s ease;
        }
        .sh-pdrop-item {
          display: flex; align-items: center; gap: 10px; width: 100%;
          padding: 10px 14px; border: none; background: transparent;
          border-radius: 8px; cursor: pointer; font: 500 14px 'Outfit', sans-serif;
          color: var(--t1); transition: background .1s;
        }
        .sh-pdrop-item:hover { background: var(--bg); }
        .sh-pdrop-item.active { background: color-mix(in srgb, var(--accent) 8%, white); font-weight: 700; }
        .sh-body { max-width: 1120px; margin: 0 auto; padding: 20px 16px; }
        .sh-nav {
          display: flex; gap: 4px;
          background: var(--card); border-radius: 14px; padding: 4px;
          border: 1px solid var(--border); margin-bottom: 24px;
          overflow-x: auto; box-shadow: var(--shadow);
        }
        .sh-nav button {
          flex: 1 0 0; min-width: 0;
          padding: 10px 8px; border-radius: 10px;
          border: none; cursor: pointer;
          font: 600 13px 'Outfit', sans-serif;
          display: flex; align-items: center; justify-content: center; gap: 6px;
          transition: all .15s; white-space: nowrap; color: var(--t3);
          background: transparent;
        }
        .sh-nav button.on {
          background: var(--accent); color: #fff;
          box-shadow: 0 2px 8px color-mix(in srgb, var(--accent) 30%, transparent);
        }
        .card {
          background: var(--card); border: 1px solid var(--border);
          border-radius: var(--r); padding: 20px;
          box-shadow: var(--shadow); transition: box-shadow .15s;
        }
        .card-sm { padding: 16px; border-radius: 12px; }
        .card:hover { box-shadow: var(--shadow2); }
        .inp {
          width: 100%; padding: 10px 14px;
          border: 1px solid var(--border); border-radius: 10px;
          font: 400 14px 'Outfit', sans-serif; color: var(--t1);
          background: #fff; outline: none; transition: all .15s;
        }
        .inp:focus { border-color: var(--accent); box-shadow: 0 0 0 3px color-mix(in srgb, var(--accent) 12%, transparent); }
        .ta { resize: vertical; min-height: 100px; }
        .lbl {
          display: block; font-size: 11px; font-weight: 700;
          color: var(--t3); text-transform: uppercase;
          letter-spacing: 0.5px; margin-bottom: 6px;
        }
        .btn {
          display: inline-flex; align-items: center; gap: 7px;
          padding: 9px 18px; border-radius: 10px; border: none;
          font: 700 13px 'Outfit', sans-serif; cursor: pointer;
          transition: all .15s; white-space: nowrap;
        }
        .btn:hover { transform: translateY(-1px); opacity: 0.92; }
        .btn:active { transform: translateY(0); }
        .btn-primary { background: var(--accent); color: #fff; }
        .btn-ghost { background: transparent; border: 1.5px solid var(--border); color: var(--t2); }
        .btn-ghost:hover { border-color: var(--border2); background: var(--bg); }
        .btn-danger { background: #FEF3F2; color: #D92D20; border: 1px solid #FECDCA; }
        .btn-success { background: #ECFDF3; color: #039855; border: 1px solid #ABEFC6; }
        .badge {
          display: inline-flex; padding: 3px 10px; border-radius: 6px;
          font-size: 11px; font-weight: 700; letter-spacing: 0.2px;
          background: color-mix(in srgb, var(--accent) 10%, white);
          color: var(--accent);
        }
        .g2 { display: grid; grid-template-columns: 1fr 1fr; gap: 14px; }
        .g3 { display: grid; grid-template-columns: 1fr 1fr 1fr; gap: 14px; }
        .g-art { display: grid; grid-template-columns: 1fr 1fr; gap: 24px; }
        .g-pub { display: grid; grid-template-columns: 300px 1fr; gap: 24px; }
        .flex { display: flex; align-items: center; gap: 10px; flex-wrap: wrap; }
        .sec { margin-bottom: 24px; }
        .sec-t { font-size: 17px; font-weight: 800; display: flex; align-items: center; gap: 8px; margin-bottom: 14px; }
        .dot { width: 8px; height: 8px; border-radius: 50%; flex-shrink: 0; }
        .post-card {
          background: var(--card); border: 1.5px solid var(--border);
          border-radius: var(--r); padding: 14px;
          display: flex; gap: 14px; cursor: pointer;
          transition: all .15s; box-shadow: var(--shadow);
        }
        .post-card:hover { box-shadow: var(--shadow2); border-color: var(--border2); }
        .post-card.on { border-color: var(--accent); box-shadow: 0 0 0 3px color-mix(in srgb, var(--accent) 10%, transparent); }
        .post-img {
          width: 76px; height: 76px; border-radius: 10px;
          object-fit: cover; flex-shrink: 0; background: var(--bg);
        }
        .post-placeholder {
          width: 76px; height: 76px; border-radius: 10px;
          background: var(--bg); display: flex; align-items: center;
          justify-content: center; color: var(--t3); flex-shrink: 0;
        }
        .wf-steps { display: flex; gap: 6px; overflow-x: auto; padding: 4px 0; }
        .wf-step {
          flex: 0 0 auto; text-align: center; padding: 14px 16px;
          background: var(--bg); border-radius: 12px; min-width: 88px;
        }
        .wf-step-icon { font-size: 22px; margin-bottom: 4px; }
        .wf-step-name { font-size: 12px; font-weight: 700; color: var(--t1); }
        .wf-step-sub { font-size: 11px; color: var(--t3); }
        .wf-arrow { display: flex; align-items: center; color: var(--t3); font-size: 14px; }
        .vid-item {
          display: flex; align-items: center; gap: 12px;
          padding: 14px 16px; background: var(--card);
          border: 1px solid var(--border); border-radius: 12px;
          box-shadow: var(--shadow);
        }
        .vid-dot {
          width: 38px; height: 38px; border-radius: 10px;
          display: flex; align-items: center; justify-content: center;
          flex-shrink: 0;
        }
        .preview-wrap {
          border-radius: 16px; overflow: hidden;
          border: 1px solid var(--border); box-shadow: var(--shadow2);
          background: var(--card);
        }
        .preview-wrap img { width: 100%; display: block; }
        .toast {
          margin-top: 10px; padding: 10px 16px; border-radius: 10px;
          font-size: 13px; font-weight: 600; display: flex;
          align-items: center; gap: 8px;
        }
        .toast-ok { background: #ECFDF3; color: #039855; }
        .toast-err { background: #FEF3F2; color: #D92D20; }
        .empty { text-align: center; padding: 52px 20px; color: var(--t3); }
        .empty-icon { font-size: 40px; margin-bottom: 10px; opacity: 0.35; display: flex; justify-content: center; }
        .empty-title { font-size: 15px; font-weight: 600; color: var(--t2); }
        .empty-sub { font-size: 13px; margin-top: 6px; }
        .color-pick {
          width: 28px; height: 28px; border-radius: 8px;
          cursor: pointer; border: 2.5px solid transparent;
          transition: all .1s;
        }
        .color-pick.on { border-color: var(--t1); }
        .tip {
          background: color-mix(in srgb, var(--accent) 4%, white);
          border: 1px solid color-mix(in srgb, var(--accent) 15%, white);
        }
        @keyframes fadeIn { from { opacity: 0; transform: translateY(-6px); } to { opacity: 1; transform: translateY(0); } }
        @keyframes spin { to { transform: rotate(360deg); } }
        .fade-in { animation: fadeIn .2s ease; }
        .backdrop { position: fixed; inset: 0; z-index: 49; }
        .err-bar {
          background: #FEF3F2; border: 1px solid #FECDCA;
          border-radius: 12px; padding: 12px 16px; margin-bottom: 16px;
          display: flex; align-items: center; gap: 10px;
          color: #D92D20; font-size: 14px; font-weight: 500;
          animation: fadeIn .2s ease;
        }
        @media (max-width: 768px) {
          .g2, .g3, .g-art, .g-pub { grid-template-columns: 1fr !important; }
          .sh-nav button span { display: none; }
          .sh-nav button { padding: 10px 14px; }
          .sh-logo span:not(em) { display: none; }
          .post-card .btn { padding: 8px 12px; font-size: 12px; }
          .sh-body { padding: 16px 12px; }
        }
        @media (max-width: 480px) {
          .sh-hdr { padding: 12px 14px; }
          .card { padding: 16px; }
          .post-img, .post-placeholder { width: 60px; height: 60px; }
        }
      `}</style>
 
      <header className="sh-hdr">
        <div className="sh-hdr-in">
          <div className="sh-logo">
            <span style={{fontSize:24}}>⚡</span>
            <span>Social</span><em>Hub</em>
          </div>
          <div className="sh-pdrop">
            <button className="sh-pdrop-btn" onClick={() => setDrop(!drop)}>
              <span className="dot" style={{background:accent}} />
              {portal.name}
              {ico.chev}
            </button>
            {drop && <>
              <div className="backdrop" onClick={() => setDrop(false)} />
              <div className="sh-pdrop-list fade-in">
                {portals.map((p,i) => (
                  <button key={p.id} className={`sh-pdrop-item ${i===pi?"active":""}`}
                    onClick={() => { setPi(i); setDrop(false); setPosts([]); setSel(null); setImg(null); }}>
                    <span className="dot" style={{background:p.color}} /> {p.name}
                  </button>
                ))}
                <hr style={{border:"none",borderTop:"1px solid var(--border)",margin:"4px 0"}} />
                <button className="sh-pdrop-item" style={{color:accent, fontWeight:700}}
                  onClick={() => { setPortals(p=>[...p, newPortal(p.length)]); setPi(portals.length); setDrop(false); setTab("cfg"); }}>
                  {ico.plus} Adicionar portal
                </button>
              </div>
            </>}
          </div>
        </div>
      </header>
 
      <div className="sh-body">
        <nav className="sh-nav">
          {tabs.map(t => (
            <button key={t.id} className={tab===t.id?"on":""} onClick={() => setTab(t.id)}>
              {t.icon} <span>{t.label}</span>
            </button>
          ))}
        </nav>
 
        {err && (
          <div className="err-bar">
            <span style={{flex:1}}>{err}</span>
            <button className="btn btn-ghost" style={{padding:"4px 8px"}} onClick={() => setErr(null)}>{ico.x}</button>
          </div>
        )}
 
        {/* TAB: NOTÍCIAS */}
        {tab === "news" && (
          <div className="fade-in">
            <div className="flex" style={{justifyContent:"space-between",marginBottom:16}}>
              <h2 className="sec-t" style={{margin:0}}>{ico.news} {portal.name}</h2>
              <div className="flex" style={{gap:8}}>
                {posts.length > 0 && (
                  <button className={`btn ${batch?"btn-primary":"btn-ghost"}`} onClick={() => { setBatch(!batch); setBSel(new Set()); }}>
                    {ico.bolt} {batch?"Sair":"Batch"}
                  </button>
                )}
                <button className="btn btn-primary" onClick={fetchPosts} disabled={loading}>
                  {ico.refresh} {loading?"Buscando…":"Buscar"}
                </button>
              </div>
            </div>
 
            <div className="flex" style={{gap:6,marginBottom:16}}>
              <span style={{fontSize:11,fontWeight:700,color:"var(--t3)"}}>FORMATO</span>
              {Object.entries(FORMATS).map(([k,v]) => (
                <button key={k} className={`btn ${fmt===k?"btn-primary":"btn-ghost"}`}
                  style={{padding:"6px 14px",fontSize:12}} onClick={() => setFmt(k)}>
                  {v.label} <span style={{opacity:0.65,fontSize:11}}>{v.tag}</span>
                </button>
              ))}
            </div>
 
            {!loading && posts.length === 0 && (
              <div className="card empty">
                <div className="empty-icon">{ico.news}</div>
                <div className="empty-title">Nenhum post carregado</div>
                <div className="empty-sub">Configure a URL em Config e clique em Buscar</div>
              </div>
            )}
 
            <div style={{display:"flex",flexDirection:"column",gap:10}}>
              {posts.map(post => (
                <div key={post.id} className={`post-card ${(sel?.id===post.id||bSel.has(post.id))?"on":""}`}
                  onClick={() => batch ? setBSel(p=>{const n=new Set(p); n.has(post.id)?n.delete(post.id):n.add(post.id); return n;}) : setSel(post)}>
                  {post.img ? <img src={post.img} className="post-img" alt="" /> : <div className="post-placeholder">{ico.art}</div>}
                  <div style={{flex:1,minWidth:0}}>
                    <div style={{display:"flex",gap:6,flexWrap:"wrap",alignItems:"center",marginBottom:5}}>
                      {post.cats.map(c => <span key={c} className="badge">{c}</span>)}
                      <span style={{fontSize:11,color:"var(--t3)",marginLeft:"auto"}}>{new Date(post.date).toLocaleDateString("pt-BR")}</span>
                    </div>
                    <div style={{fontWeight:700,fontSize:14,lineHeight:1.4,marginBottom:3}}>{post.title}</div>
                    <div style={{color:"var(--t2)",fontSize:13,lineHeight:1.5}}>{post.excerpt.slice(0,110)}…</div>
                  </div>
                  {!batch && (
                    <button className="btn btn-primary" style={{alignSelf:"center",flexShrink:0}}
                      onClick={e => { e.stopPropagation(); generate(post); }}>
                      {ico.art} Gerar
                    </button>
                  )}
                  {batch && (
                    <div style={{alignSelf:"center",width:22,height:22,borderRadius:6,
                      border:`2px solid ${bSel.has(post.id)?accent:"var(--border)"}`,
                      background:bSel.has(post.id)?accent:"transparent",
                      display:"flex",alignItems:"center",justifyContent:"center",color:"#fff",flexShrink:0}}>
                      {bSel.has(post.id) && ico.check}
                    </div>
                  )}
                </div>
              ))}
            </div>
 
            {batch && bSel.size > 0 && (
              <div className="card" style={{position:"sticky",bottom:12,marginTop:14,display:"flex",alignItems:"center",justifyContent:"space-between",boxShadow:"var(--shadow3)"}}>
                <span style={{fontWeight:700}}>{bSel.size} selecionados</span>
                <button className="btn btn-primary" onClick={batchGen} disabled={bLoad}>
                  {ico.bolt} {bLoad?"Gerando…":"Gerar Todos"}
                </button>
              </div>
            )}
 
            {bRes.length > 0 && (
              <div style={{marginTop:20}}>
                <h3 className="sec-t">{ico.check} Batch</h3>
                <div style={{display:"grid",gridTemplateColumns:"repeat(auto-fill,minmax(180px,1fr))",gap:12}}>
                  {bRes.map((r,i) => (
                    <div key={i} className="card card-sm">
                      {r.img && <img src={r.img} style={{width:"100%",borderRadius:10,marginBottom:8}} alt="" />}
                      <div style={{fontSize:12,fontWeight:600,marginBottom:8}}>{r.post.title.slice(0,45)}…</div>
                      <div className="flex" style={{gap:6}}>
                        <button className="btn btn-success" style={{padding:"6px 10px"}} onClick={()=>dl(r.img,`${r.post.id}.png`)}>{ico.dl}</button>
                        <button className="btn btn-primary" style={{padding:"6px 10px"}} onClick={()=>{setSel(r.post);setImg(r.img);setTab("pub");}}>{ico.send}</button>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}
 
        {/* TAB: VÍDEOS */}
        {tab === "video" && (
          <div className="fade-in">
            <h2 className="sec-t">{ico.video} Vídeos — Repost Automático</h2>
            <p style={{color:"var(--t2)",fontSize:14,marginBottom:20,lineHeight:1.65}}>
              Envie links do TikTok ou Instagram Reels para o workflow n8n. Ele faz scrape, gera legendas otimizadas com Gemini AI e salva no Google Sheets.
            </p>
 
            <div className="card" style={{marginBottom:16}}>
              <label className="lbl">URL do vídeo (TikTok ou Instagram Reels)</label>
              <div style={{display:"flex",gap:10}}>
                <input className="inp" value={vidUrl} onChange={e=>setVidUrl(e.target.value)}
                  placeholder="https://www.tiktok.com/@user/video/... ou https://instagram.com/reel/..."
                  onKeyDown={e=>e.key==="Enter"&&sendVideo()} style={{flex:1}} />
                <button className="btn btn-primary" onClick={sendVideo} disabled={vidLoad} style={{flexShrink:0}}>
                  {vidLoad ? ico.refresh : ico.send} {vidLoad?"Enviando…":"Enviar"}
                </button>
              </div>
            </div>
 
            <div className="card" style={{marginBottom:16}}>
              <h3 className="sec-t" style={{fontSize:14}}>{ico.bolt} Fluxo do Workflow n8n</h3>
              <div className="wf-steps">
                {[
                  {i:"📩",n:"Webhook",s:"Recebe link"},
                  {i:"🔀",n:"Switch",s:"TikTok / Insta"},
                  {i:"🕷️",n:"Apify",s:"Scrape vídeo"},
                  {i:"⬇️",n:"Download",s:"MP4 + base64"},
                  {i:"🤖",n:"Gemini AI",s:"Nova legenda"},
                  {i:"📊",n:"Sheets",s:"Salvar tudo"},
                ].map((step,i,arr) => (
                  <div key={i} style={{display:"flex",alignItems:"center",gap:6}}>
                    <div className="wf-step">
                      <div className="wf-step-icon">{step.i}</div>
                      <div className="wf-step-name">{step.n}</div>
                      <div className="wf-step-sub">{step.s}</div>
                    </div>
                    {i < arr.length-1 && <span className="wf-arrow">→</span>}
                  </div>
                ))}
              </div>
            </div>
 
            {vidHist.length > 0 && (
              <div>
                <h3 className="sec-t" style={{fontSize:14}}>{ico.check} Histórico de envios</h3>
                <div style={{display:"flex",flexDirection:"column",gap:8}}>
                  {vidHist.map((v,i) => (
                    <div key={i} className="vid-item">
                      <div className="vid-dot" style={{background:"#ECFDF3",color:"#039855"}}>{ico.check}</div>
                      <div style={{flex:1,minWidth:0}}>
                        <div style={{fontSize:13,fontWeight:600,overflow:"hidden",textOverflow:"ellipsis",whiteSpace:"nowrap"}}>{v.url}</div>
                        <div style={{fontSize:12,color:"var(--t3)"}}>{v.ts} · {v.type}</div>
                      </div>
                      <span className="badge" style={{background:"#ECFDF3",color:"#039855"}}>Enviado</span>
                    </div>
                  ))}
                </div>
              </div>
            )}
 
            {vidHist.length === 0 && (
              <div className="card tip" style={{marginTop:4}}>
                <h3 className="sec-t" style={{fontSize:14,color:accent}}>{ico.star} Como funciona</h3>
                <div style={{color:"var(--t2)",fontSize:13,lineHeight:1.85}}>
                  O workflow n8n recebe links via webhook (daqui ou do WhatsApp), detecta se é TikTok ou Instagram,
                  usa <strong>Apify</strong> para baixar o vídeo e extrair dados, converte para base64,
                  envia para o <strong>Gemini 2.5 Flash</strong> que analisa o vídeo e cria uma legenda viral
                  com hooks, créditos e hashtags. Tudo é salvo no <strong>Google Sheets</strong> com título, legenda e status.
                </div>
              </div>
            )}
          </div>
        )}
 
        {/* TAB: ARTE */}
        {tab === "art" && (
          <div className="fade-in">
            <h2 className="sec-t">{ico.art} Arte Gerada</h2>
 
            {!img && !genning && (
              <div className="card empty">
                <div className="empty-icon">{ico.art}</div>
                <div className="empty-title">Nenhuma arte gerada ainda</div>
                <div className="empty-sub">Vá em Notícias, selecione um post e clique em Gerar</div>
              </div>
            )}
 
            {genning && (
              <div className="card empty">
                <div style={{fontSize:36,animation:"spin 1s linear infinite",display:"inline-block"}}>🎨</div>
                <div className="empty-title" style={{marginTop:12}}>Gerando arte…</div>
              </div>
            )}
 
            {img && !genning && (
              <div className="g-art">
                <div>
                  <div className="preview-wrap"><img src={img} alt="" /></div>
                  <div className="flex" style={{marginTop:14}}>
                    <button className="btn btn-success" onClick={() => dl(img,`${sel?.id||"p"}-${fmt}.png`)}>{ico.dl} Download</button>
                    <button className="btn btn-primary" onClick={() => setTab("pub")}>{ico.send} Publicar</button>
                    {sel && <button className="btn btn-ghost" onClick={() => generate(sel)}>{ico.refresh} Regerar</button>}
                  </div>
                  <div className="flex" style={{marginTop:10,gap:6}}>
                    {Object.entries(FORMATS).map(([k,v]) => (
                      <button key={k} className={`btn ${fmt===k?"btn-primary":"btn-ghost"}`}
                        style={{padding:"6px 14px",fontSize:12}} onClick={() => { setFmt(k); if(sel) generate(sel); }}>
                        {v.label}
                      </button>
                    ))}
                  </div>
                </div>
                <div>
                  <label className="lbl">Legenda</label>
                  <textarea className="inp ta" style={{minHeight:200}} value={caption} onChange={e=>setCaption(e.target.value)} />
                  <button className={`btn ${copied?"btn-success":"btn-ghost"}`} style={{marginTop:8}} onClick={copyCaption}>
                    {copied ? ico.check : ico.copy} {copied ? "Copiado!" : "Copiar legenda"}
                  </button>
                  {sel && (
                    <div className="card card-sm" style={{marginTop:14}}>
                      <div className="lbl">Dados do post</div>
                      <div style={{fontSize:13,color:"var(--t2)",lineHeight:1.8}}>
                        <strong style={{color:"var(--t1)"}}>Título:</strong> {sel.title}<br/>
                        <strong style={{color:"var(--t1)"}}>Link:</strong> <span style={{color:accent}}>{sel.link}</span><br/>
                        <strong style={{color:"var(--t1)"}}>Categorias:</strong> {sel.cats.join(", ")}
                      </div>
                    </div>
                  )}
                </div>
              </div>
            )}
          </div>
        )}
 
        {/* TAB: PUBLICAR */}
        {tab === "pub" && (
          <div className="fade-in">
            <h2 className="sec-t">{ico.send} Publicar</h2>
            {!img ? (
              <div className="card empty">
                <div className="empty-title">Gere uma arte primeiro</div>
                <div className="empty-sub">Use a aba Notícias → Gerar</div>
              </div>
            ) : (
              <div className="g-pub">
                <div>
                  <div className="preview-wrap"><img src={img} alt="" /></div>
                </div>
                <div style={{display:"flex",flexDirection:"column",gap:14}}>
                  <div className="card">
                    <h3 className="sec-t" style={{fontSize:14,margin:0,marginBottom:12}}>{ico.bolt} Webhook</h3>
                    <div style={{marginBottom:10}}>
                      <label className="lbl">URL (Make / Zapier / n8n)</label>
                      <input className="inp" value={portal.webhookPublish} onChange={e=>up("webhookPublish",e.target.value)} placeholder="https://hook.us1.make.com/..." />
                    </div>
                    <div style={{marginBottom:12}}>
                      <label className="lbl">Legenda</label>
                      <textarea className="inp ta" value={caption} onChange={e=>setCaption(e.target.value)} rows={5} />
                    </div>
                    <div className="flex">
                      <button className="btn btn-primary" onClick={publish} disabled={pubSt==="sending"}>
                        {ico.send} {pubSt==="sending"?"Enviando…":"Enviar"}
                      </button>
                      <button className="btn btn-success" onClick={() => dl(img,`${sel?.id||"p"}-${fmt}.png`)}>{ico.dl} Download</button>
                    </div>
                    {pubSt==="ok" && <div className="toast toast-ok">{ico.check} Enviado com sucesso!</div>}
                    {pubSt==="err" && <div className="toast toast-err">{ico.x} Erro. Verifique o webhook.</div>}
                  </div>
                  <div className="g2">
                    <div className="card card-sm">
                      <h4 style={{fontSize:13,fontWeight:700,marginBottom:6,display:"flex",alignItems:"center",gap:6}}>{ico.dl} Manual</h4>
                      <div style={{fontSize:12,color:"var(--t2)",lineHeight:1.75}}>
                        1. Download a imagem<br/>2. Copie a legenda<br/>3. Poste no app
                      </div>
                    </div>
                    <div className="card card-sm">
                      <h4 style={{fontSize:13,fontWeight:700,marginBottom:6,display:"flex",alignItems:"center",gap:6}}>{ico.link} API Direta</h4>
                      <div style={{fontSize:12,color:"var(--t2)",lineHeight:1.75}}>
                        Instagram Graph API + Facebook Pages API para automação total
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            )}
          </div>
        )}
 
        {/* TAB: CONFIG */}
        {tab === "cfg" && (
          <div className="fade-in">
            <div className="flex" style={{justifyContent:"space-between",marginBottom:16}}>
              <h2 className="sec-t" style={{margin:0}}>{ico.gear} {portal.name}</h2>
              {portals.length > 1 && (
                <button className="btn btn-danger" onClick={() => { if(portals.length<=1) return; setPortals(p=>p.filter((_,j)=>j!==pi)); if(pi>0) setPi(pi-1); }}>
                  {ico.trash} Excluir portal
                </button>
              )}
            </div>
 
            <div className="card sec">
              <h3 className="sec-t" style={{fontSize:14}}>{ico.news} Portal</h3>
              <div className="g2">
                <div><label className="lbl">Nome</label><input className="inp" value={portal.name} onChange={e=>up("name",e.target.value)} /></div>
                <div><label className="lbl">URL WordPress</label><input className="inp" value={portal.url} onChange={e=>up("url",e.target.value)} placeholder="https://meusite.com.br" /></div>
                <div><label className="lbl">CTA da Arte</label><input className="inp" value={portal.cta} onChange={e=>up("cta",e.target.value)} /></div>
                <div>
                  <label className="lbl">Cor</label>
                  <div className="flex" style={{gap:6,marginTop:2}}>
                    {COLORS.map(cl => (
                      <div key={cl} className={`color-pick ${portal.color===cl?"on":""}`}
                        style={{background:cl}} onClick={() => up("color",cl)} />
                    ))}
                    <input type="color" value={portal.color} onChange={e=>up("color",e.target.value)}
                      style={{width:28,height:28,padding:0,border:"none",borderRadius:8,cursor:"pointer"}} />
                  </div>
                </div>
              </div>
            </div>
 
            <div className="card sec">
              <h3 className="sec-t" style={{fontSize:14}}>{ico.link} Redes Sociais</h3>
              <div className="g3">
                <div><label className="lbl">Instagram</label><input className="inp" value={portal.instagram} onChange={e=>up("instagram",e.target.value)} placeholder="@perfil" /></div>
                <div><label className="lbl">Facebook</label><input className="inp" value={portal.facebook} onChange={e=>up("facebook",e.target.value)} placeholder="fb.com/pagina" /></div>
                <div><label className="lbl">TikTok</label><input className="inp" value={portal.tiktok} onChange={e=>up("tiktok",e.target.value)} placeholder="@tiktok" /></div>
              </div>
            </div>
 
            <div className="card sec">
              <h3 className="sec-t" style={{fontSize:14}}>{ico.bolt} Webhooks</h3>
              <div className="g2">
                <div><label className="lbl">Webhook publicação (Make/Zapier)</label><input className="inp" value={portal.webhookPublish} onChange={e=>up("webhookPublish",e.target.value)} placeholder="https://hook.us1.make.com/..." /></div>
                <div><label className="lbl">Webhook n8n (Vídeos)</label><input className="inp" value={portal.webhookN8n} onChange={e=>up("webhookN8n",e.target.value)} placeholder="https://n8n.seusite.com/webhook/video" /></div>
              </div>
              <div style={{marginTop:14}}>
                <label className="lbl">Google Sheets ID (Vídeos)</label>
                <input className="inp" value={portal.sheetsId} onChange={e=>up("sheetsId",e.target.value)} placeholder="1eJOdlq-bs2jsws7V_AKv..." />
              </div>
            </div>
 
            <div className="card sec">
              <h3 className="sec-t" style={{fontSize:14}}>{ico.art} Assets Visuais</h3>
              <div className="flex">
                <button className="btn btn-ghost" onClick={() => logoR.current?.click()}>
                  {ico.upload} {portal.logo ? "Trocar Logo" : "Upload Logo"}
                </button>
                <input ref={logoR} type="file" accept="image/*" hidden onChange={e => {
                  const f = e.target.files?.[0]; if(!f) return;
                  const r = new FileReader(); r.onload = ev => up("logo", ev.target.result); r.readAsDataURL(f);
                }} />
 
                <button className="btn btn-ghost" onClick={() => maskR.current?.click()}>
                  {ico.layout} {mask ? "Trocar Máscara" : "Upload Máscara PNG"}
                </button>
                <input ref={maskR} type="file" accept="image/png" hidden onChange={e => {
                  const f = e.target.files?.[0]; if(!f) return;
                  const r = new FileReader(); r.onload = ev => setMask(ev.target.result); r.readAsDataURL(f);
                }} />
 
                {mask && <button className="btn btn-danger" onClick={() => setMask(null)}>{ico.trash} Remover máscara</button>}
                {portal.logo && <span className="badge" style={{background:"#ECFDF3",color:"#039855"}}>Logo ✓</span>}
                {mask && <span className="badge" style={{background:"#ECFDF3",color:"#039855"}}>Máscara ✓</span>}
              </div>
            </div>
 
            <div className="g2" style={{marginBottom:24}}>
              <div className="card card-sm tip">
                <h4 style={{fontSize:13,fontWeight:700,marginBottom:8,color:accent}}>📰 Notícias → Redes</h4>
                <div style={{fontSize:12,color:"var(--t2)",lineHeight:1.85}}>
                  1. Cenário no <strong>Make.com</strong><br/>
                  2. Trigger: Custom Webhook<br/>
                  3. Facebook Pages → Create Photo<br/>
                  4. Instagram Business → Create Photo<br/>
                  5. Mapeie: image + caption
                </div>
              </div>
              <div className="card card-sm tip">
                <h4 style={{fontSize:13,fontWeight:700,marginBottom:8,color:accent}}>🎬 Vídeos → Repost</h4>
                <div style={{fontSize:12,color:"var(--t2)",lineHeight:1.85}}>
                  1. Workflow <strong>n8n</strong> com Webhook<br/>
                  2. Switch: TikTok ou Instagram<br/>
                  3. Apify scrape → Gemini legenda<br/>
                  4. Salva no Google Sheets<br/>
                  5. Também funciona via WhatsApp
                </div>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}