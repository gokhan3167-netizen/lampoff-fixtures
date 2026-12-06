// GDTF → LampOff mod/Ch kaydı (sunucu eşitleyicisi için). Bu dosyadaki işlevler lampoff_android/scripts/gdtf.mjs'teki
// gdtfAttrToken / guessType / parseGDTF ile AYNI tutulmalı (uygulama gömülü kütüphaneyle aynı biçimi bekler).
// Çıktı: { b, m, t, modes:[[ad, ch sayısı, "D,P,T,…", {cw,gb,st}?]], pr?, tr?, ba?, sz? }
'use strict';
const zlib = require('zlib');
function gdtfAttrToken(a){ a=String(a||'');
  if(/^Dimmer$/i.test(a)) return 'D'; if(/^Pan$/i.test(a)) return 'P'; if(/^Tilt$/i.test(a)) return 'T';
  let m=a.match(/^ColorAdd_(\w+)/); if(m) return ({R:'R',G:'G',B:'B',W:'W',WW:'W',CW:'W',RY:'A',GY:'L',UV:'UV',C:'C',M:'M',Y:'Y'})[m[1]]||'x';
  m=a.match(/^ColorSub_(\w)/); if(m) return ({C:'C',M:'M',Y:'Y'})[m[1]]||'x';
  if(/^CT[OCB]/i.test(a)) return 'CTO'; if(/^Color\d/.test(a)) return 'CW'; if(/^Zoom/.test(a)) return 'Z'; if(/^Focus/.test(a)) return 'F'; if(/^(Shutter|Strobe)/.test(a)) return 'S';
  if(/^Frost/.test(a)) return 'FR'; if(/^Gobo\d+(Pos)?(Rotate|WheelSpin|WheelAudio)|^Gobo\d+PosRotate/.test(a)) return 'GR'; if(/^Gobo/.test(a)) return 'GB'; if(/^Iris/.test(a)) return 'I'; if(/^Prism/.test(a)) return 'PR';
  if(/^Effects/.test(a)) return 'FX'; if(/^(Haze|Fog)/.test(a)) return 'H'; if(/^Fan/.test(a)) return 'FN'; if(/Speed|Time/.test(a)) return 'SP'; if(/^(Control|Reset|Lamp|Function|Fixture)/.test(a)) return 'CT';
  return 'x'; }
function guessType(s){ s=s.toLowerCase();
  if(/strobe|atomic|jdc/.test(s)) return 'strobe'; if(/haz|fog|smoke/.test(s)) return 'hazer'; if(/blinder|molefay/.test(s)) return 'blinder'; if(/\bbar\b|batten|strip/.test(s)) return 'bar';
  if(/beam|sharpy/.test(s)) return 'beam'; if(/wash|aura|spiider/.test(s)) return 'wash'; if(/fresnel/.test(s)) return 'fresnel'; if(/\bpc\b/.test(s)) return 'pc';
  if(/profile|ellipsoidal|source four|leko/.test(s)) return 'profile'; if(/\bpar\b/.test(s)) return 'par'; if(/spot|moving|head/.test(s)) return 'spot'; return 'par'; }
// ---- küçük ZIP ve XML okuyucular ----
function readZip(buf){ let e=buf.length-22; while(e>=0&&buf.readUInt32LE(e)!==0x06054b50) e--; if(e<0) throw new Error('zip');
  const count=buf.readUInt16LE(e+10); let p=buf.readUInt32LE(e+16); const files=new Map();
  for(let i=0;i<count;i++){ if(buf.readUInt32LE(p)!==0x02014b50) break; const method=buf.readUInt16LE(p+10), csize=buf.readUInt32LE(p+20), nlen=buf.readUInt16LE(p+28), xlen=buf.readUInt16LE(p+30), clen=buf.readUInt16LE(p+32), off=buf.readUInt32LE(p+42);
    files.set(buf.toString('utf8',p+46,p+46+nlen),{method,csize,off}); p+=46+nlen+xlen+clen; }
  const read=n=>{ const f=files.get(n); if(!f) return null; const ln=buf.readUInt16LE(f.off+26), lx=buf.readUInt16LE(f.off+28), d=buf.subarray(f.off+30+ln+lx,f.off+30+ln+lx+f.csize); return f.method===8?zlib.inflateRawSync(d):Buffer.from(d); };
  return {files,read}; }
const dec=s=>s.replace(/&quot;/g,'"').replace(/&apos;/g,"'").replace(/&lt;/g,'<').replace(/&gt;/g,'>').replace(/&amp;/g,'&');
function parseXML(s){ const root={tag:'#',a:{},c:[]}, st=[root], re=/<!--[\s\S]*?-->|<\?[\s\S]*?\?>|<!\[CDATA\[[\s\S]*?\]\]>|<(\/?)([\w:.-]+)((?:\s+[\w:.-]+\s*=\s*(?:"[^"]*"|'[^']*'))*)\s*(\/?)>/g; let m;
  while((m=re.exec(s))){ if(!m[2]) continue; const [,cl,tag,at,self]=m; if(cl){ while(st.length>1&&st.pop().tag!==tag); continue; }
    const a={}; at.replace(/([\w:.-]+)\s*=\s*(?:"([^"]*)"|'([^']*)')/g,(_,k,v1,v2)=>{ a[k]=dec(v1!=null?v1:v2); return ''; });
    const n={tag,a,c:[]}; st[st.length-1].c.push(n); if(!self) st.push(n); }
  return root; }
const all=(n,t,o=[])=>{ for(const c of n.c){ if(c.tag===t) o.push(c); all(c,t,o); } return o; };
// CIE xyY → sRGB hex
function cie(s){ const [x,y,Y]=String(s||'').split(',').map(Number); if(!(y>0)) return null; const X=x*(Y||100)/y, Z=(1-x-y)*(Y||100)/y, YY=Y||100;
  let r=3.2406*X-1.5372*YY-.4986*Z, g=-.9689*X+1.8758*YY+.0415*Z, b=.0557*X-.204*YY+1.057*Z; const mx=Math.max(r,g,b); if(!(mx>0)) return null; [r,g,b]=[r,g,b].map(v=>Math.max(0,v/mx));
  const gm=v=>v<=.0031308?12.92*v:1.055*Math.pow(v,1/2.4)-.055; return [r,g,b].map(v=>Math.round(gm(v)*255).toString(16).padStart(2,'0')).join(''); }
const dmxv=(s,bytes)=>{ const m=String(s||'0/1').match(/^(\d+)(?:\/(\d+))?/); if(!m) return 0; let v=+m[1], b=+(m[2]||1); while(b<bytes){ v*=256; b++; } while(b>bytes){ v=Math.floor(v/256); b--; } return v; };
function parseGDTF(buf){
  const z=readZip(buf), x=z.read('description.xml'); if(!x) return null; const doc=parseXML(x.toString('utf8')), ft=all(doc,'FixtureType')[0]; if(!ft) return null;
  const model=ft.a.LongName||ft.a.Name, brand=ft.a.Manufacturer||''; if(!model) return null;
  const wheels={}, wslots={}; all(ft,'Wheel').forEach(w=>{ const sl=w.c.filter(c=>c.tag==='Slot'); wheels[w.a.Name]=sl.map(s=>s.a.Color?cie(s.a.Color):'ffffff'); wslots[w.a.Name]=sl; });
  let pr=null, tr=null;
  const modes=all(ft,'DMXMode').map(md=>{ let mx=0; const tk={}; let cw=null, gb=null, stb=null;
    for(const ch of all(md,'DMXChannel')){ const off=ch.a.Offset; if(!off||off==='None') continue; const lc=all(ch,'LogicalChannel')[0], at=lc?lc.a.Attribute:'', base=gdtfAttrToken(at), offs=off.split(',').map(Number);
      offs.forEach((n,i)=>{ if(n>0){ if(n>mx) mx=n; tk[n]=i===0?base:(base==='x'?'x':base+(i+1)); } });
      const cf=lc?all(lc,'ChannelFunction'):[];
      if(base==='P'&&pr==null&&cf[0]){ const a=+cf[0].a.PhysicalFrom, b=+cf[0].a.PhysicalTo; if(isFinite(a)&&isFinite(b)&&Math.abs(b-a)>=90) pr=Math.abs(b-a); }
      if(base==='T'&&tr==null&&cf[0]){ const a=+cf[0].a.PhysicalFrom, b=+cf[0].a.PhysicalTo; if(isFinite(a)&&isFinite(b)&&Math.abs(b-a)>=45) tr=Math.abs(b-a); }
      if(base==='CW'&&!cw){ const bytes=offs.filter(n=>n>0).length, tab=[], fns=cf.filter(f=>f.a.Wheel&&wheels[f.a.Wheel]);
        for(const f of fns){ const sl=wheels[f.a.Wheel], sets=f.c.filter(c=>c.tag==='ChannelSet');
          sets.forEach((s,i)=>{ const k=+s.a.WheelSlotIndex; if(!(k>=1)||!sl[k-1]) return; const a=dmxv(s.a.DMXFrom,bytes), nx=sets[i+1]?dmxv(sets[i+1].a.DMXFrom,bytes)-1:a+Math.pow(256,bytes)/64; tab.push([a,Math.max(a,nx),sl[k-1]]); }); if(tab.length) break; }
        if(tab.length) cw=tab; }
      if(base==='GB'&&!gb){ const bytes=offs.filter(n=>n>0).length, tab=[];
        for(const f of cf.filter(f=>f.a.Wheel&&wslots[f.a.Wheel])){ const sl=wslots[f.a.Wheel], sets=f.c.filter(c=>c.tag==='ChannelSet');
          sets.forEach((st,i)=>{ const k=+st.a.WheelSlotIndex; if(!(k>=1)||!sl[k-1]) return; const a=dmxv(st.a.DMXFrom,bytes), nx=sets[i+1]?dmxv(sets[i+1].a.DMXFrom,bytes)-1:a+Math.pow(256,bytes)/64; const open=/open/i.test(sl[k-1].a.Name||'')||!sl[k-1].a.MediaFileName; tab.push([a,Math.max(a,nx),open?0:k]); }); if(tab.length) break; }
        if(tab.length) gb=tab; }
      if(base==='S'&&!stb){ const bytes=offs.filter(n=>n>0).length; cf.forEach((f,i)=>{ if(stb||!/Strobe|Pulse/i.test(f.a.Attribute||f.a.Name||'')) return; const a=dmxv(f.a.DMXFrom,bytes), b=cf[i+1]?dmxv(cf[i+1].a.DMXFrom,bytes)-1:Math.pow(256,bytes)-1; stb=[a,b]; }); } }
    const r=[md.a.Name||'Mod',mx,[...Array(mx)].map((_,i)=>tk[i+1]||'x').join(',')]; const ex={}; if(cw) ex.cw=cw; if(gb) ex.gb=gb; if(stb) ex.st=stb; if(Object.keys(ex).length) r.push(ex); return r; }).filter(m=>m[1]>0);
  if(!modes.length) return null;
  const e={b:brand,m:model,t:guessType(model+' '+(ft.a.Description||'')),modes};
  if(pr) e.pr=pr; if(tr) e.tr=tr;
  const beam=all(ft,'Beam')[0]; if(beam&&+beam.a.BeamAngle>0) e.ba=+beam.a.BeamAngle;
  const models=all(ft,'Model'), g0=all(ft,'Geometries')[0], first=g0&&g0.c.find(c=>c.a.Model), mdl=(first&&models.find(m=>m.a.Name===first.a.Model))||models[0];
  if(mdl&&+mdl.a.Length>.04&&+mdl.a.Width>.04) e.sz=[+mdl.a.Length,+mdl.a.Width,+mdl.a.Height||0];
  return e;
}
module.exports = { parseGDTF, gdtfAttrToken, guessType };
