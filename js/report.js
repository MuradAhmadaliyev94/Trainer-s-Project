// Super Admin: totals across all trainers and the downloadable Excel (.xlsx) report.
// Reads only the existing cabinet data (trainers/{id}.data); nothing is written to the database.
// Training sections counted: Offline, Online, Vendor, Promouter.
const RPT_SECS=["offline","online","vendor","promo"];
const rNum=v=>{const n=typeof v==="number"?v:parseFloat(String(v==null?"":v).replace(",","."));return isFinite(n)&&n>0?n:0;};
const rIso=s=>/^\d{4}-\d{2}-\d{2}$/.test(s||"");
// Calendar days of one entry: start date, through the end date when there is one (capped at a year against bad data).
function rDays(e){if(!rIso(e.d1))return [];const out=[e.d1];if(!rIso(e.d2)||e.d2<=e.d1)return out;
  let t=Date.parse(e.d1+"T00:00:00Z");const end=Date.parse(e.d2+"T00:00:00Z");
  for(let i=0;i<366;i++){t+=864e5;if(t>end)break;out.push(new Date(t).toISOString().slice(0,10));}return out;}
// Participants: Offline/Online = saved participant list, Vendor = entered count, Promouter has no participant field.
const rPeople=(s,e)=>s==="vendor"?Math.round(rNum(e.say)):(s==="offline"||s==="online")?(Array.isArray(e.ist)?e.ist.length:0):0;
// One trainer: trainings, hours, training days (a date counts once even with several trainings that day), participants.
function rStats(id){const days=new Set(),by={},rows=[];let n=0,h=0,p=0;
  RPT_SECS.forEach(s=>{by[s]=0;list(id,s).forEach(e=>{if(!e||typeof e!=="object")return;const ds=rDays(e),hh=rNum(e.saat),pp=rPeople(s,e);
    ds.forEach(d=>days.add(d));n++;by[s]++;h+=hh;p+=pp;rows.push({s,e,days:ds.length,h:hh,p:pp});});});
  return {n,by,h:Math.round(h*100)/100,d:days.size,p,rows};}
function rAll(){const per=T.map(t=>({id:t[0],name:t[1],...rStats(t[0])})),tot={n:0,h:0,d:0,p:0,by:{}};
  RPT_SECS.forEach(s=>tot.by[s]=0);
  per.forEach(r=>{tot.n+=r.n;tot.h+=r.h;tot.d+=r.d;tot.p+=r.p;RPT_SECS.forEach(s=>tot.by[s]+=r.by[s]);});
  tot.h=Math.round(tot.h*100)/100;return {per,tot};}
const rFmtH=h=>{const [i,f]=String(Math.round(h*10)/10).split(".");return i.replace(/\B(?=(\d{3})+(?!\d))/g," ")+(f?","+f:"");};

// ---- minimal .xlsx writer (stored zip, inline strings, styled cells) ----
const rCrcT=(()=>{const t=new Uint32Array(256);for(let n=0;n<256;n++){let c=n;for(let k=0;k<8;k++)c=c&1?0xEDB88320^(c>>>1):c>>>1;t[n]=c>>>0;}return t;})();
const rCrc=u=>{let c=0xFFFFFFFF;for(let i=0;i<u.length;i++)c=rCrcT[(c^u[i])&255]^(c>>>8);return (c^0xFFFFFFFF)>>>0;};
function rZip(files){const enc=new TextEncoder(),parts=[],cen=[];let off=0;
  files.forEach(f=>{const nm=enc.encode(f.name),d=enc.encode(f.text),c=rCrc(d);
    const h=new DataView(new ArrayBuffer(30));h.setUint32(0,0x04034b50,true);h.setUint16(4,20,true);h.setUint16(6,0x0800,true);h.setUint16(12,0x21,true);
    h.setUint32(14,c,true);h.setUint32(18,d.length,true);h.setUint32(22,d.length,true);h.setUint16(26,nm.length,true);parts.push(new Uint8Array(h.buffer),nm,d);
    const ce=new DataView(new ArrayBuffer(46));ce.setUint32(0,0x02014b50,true);ce.setUint16(4,20,true);ce.setUint16(6,20,true);ce.setUint16(8,0x0800,true);ce.setUint16(14,0x21,true);
    ce.setUint32(16,c,true);ce.setUint32(20,d.length,true);ce.setUint32(24,d.length,true);ce.setUint16(28,nm.length,true);ce.setUint32(42,off,true);cen.push(new Uint8Array(ce.buffer),nm);
    off+=30+nm.length+d.length;});
  const cs=cen.reduce((n,a)=>n+a.length,0),e=new DataView(new ArrayBuffer(22));e.setUint32(0,0x06054b50,true);e.setUint16(8,files.length,true);e.setUint16(10,files.length,true);e.setUint32(12,cs,true);e.setUint32(16,off,true);
  const all=[...parts,...cen,new Uint8Array(e.buffer)],out=new Uint8Array(all.reduce((n,a)=>n+a.length,0));let p=0;all.forEach(a=>{out.set(a,p);p+=a.length;});return out;}
const rX=s=>String(s).replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g,"").replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;").replace(/"/g,"&quot;");
const rCol=i=>{let s="";i++;while(i>0){const m=(i-1)%26;s=String.fromCharCode(65+m)+s;i=Math.floor((i-1)/26);}return s;};
const XHEAD='<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n';
// Styles: 1 title, 2 subtitle, 3 header, 4 text, 5 integer, 6 hours, 7-9 total row (label/integer/hours), 10 centred text, 11 wrapped text.
const RSTYLES=XHEAD+`<styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><numFmts count="1"><numFmt numFmtId="164" formatCode="#,##0.0"/></numFmts>
<fonts count="5"><font><sz val="11"/><name val="Calibri"/></font><font><b/><sz val="11"/><name val="Calibri"/></font><font><b/><sz val="11"/><color rgb="FFFFFFFF"/><name val="Calibri"/></font><font><b/><sz val="16"/><color rgb="FF1F3864"/><name val="Calibri"/></font><font><i/><sz val="10"/><color rgb="FF595959"/><name val="Calibri"/></font></fonts>
<fills count="4"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill><fill><patternFill patternType="solid"><fgColor rgb="FF1F4E79"/><bgColor indexed="64"/></patternFill></fill><fill><patternFill patternType="solid"><fgColor rgb="FFDDEBF7"/><bgColor indexed="64"/></patternFill></fill></fills>
<borders count="2"><border><left/><right/><top/><bottom/><diagonal/></border><border><left style="thin"><color rgb="FFBFBFBF"/></left><right style="thin"><color rgb="FFBFBFBF"/></right><top style="thin"><color rgb="FFBFBFBF"/></top><bottom style="thin"><color rgb="FFBFBFBF"/></bottom><diagonal/></border></borders>
<cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs>
<cellXfs count="12"><xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/>
<xf numFmtId="0" fontId="3" fillId="0" borderId="0" xfId="0" applyFont="1"/>
<xf numFmtId="0" fontId="4" fillId="0" borderId="0" xfId="0" applyFont="1"/>
<xf numFmtId="0" fontId="2" fillId="2" borderId="1" xfId="0" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment horizontal="center" vertical="center" wrapText="1"/></xf>
<xf numFmtId="0" fontId="0" fillId="0" borderId="1" xfId="0" applyBorder="1" applyAlignment="1"><alignment vertical="center"/></xf>
<xf numFmtId="3" fontId="0" fillId="0" borderId="1" xfId="0" applyNumberFormat="1" applyBorder="1" applyAlignment="1"><alignment vertical="center"/></xf>
<xf numFmtId="164" fontId="0" fillId="0" borderId="1" xfId="0" applyNumberFormat="1" applyBorder="1" applyAlignment="1"><alignment vertical="center"/></xf>
<xf numFmtId="0" fontId="1" fillId="3" borderId="1" xfId="0" applyFont="1" applyFill="1" applyBorder="1"/>
<xf numFmtId="3" fontId="1" fillId="3" borderId="1" xfId="0" applyNumberFormat="1" applyFont="1" applyFill="1" applyBorder="1"/>
<xf numFmtId="164" fontId="1" fillId="3" borderId="1" xfId="0" applyNumberFormat="1" applyFont="1" applyFill="1" applyBorder="1"/>
<xf numFmtId="0" fontId="0" fillId="0" borderId="1" xfId="0" applyBorder="1" applyAlignment="1"><alignment horizontal="center" vertical="center"/></xf>
<xf numFmtId="0" fontId="0" fillId="0" borderId="1" xfId="0" applyBorder="1" applyAlignment="1"><alignment vertical="center" wrapText="1"/></xf></cellXfs>
<cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles></styleSheet>`;
// rows: arrays of {v,s}; widths derived from content (title rows excluded), capped for long notes.
function rSheet(rows,o){const w=[];rows.forEach((r,ri)=>{if(ri<(o.skipW||0))return;(r||[]).forEach((c,ci)=>{if(!c)return;const v=typeof c.v==="number"?c.v.toLocaleString("en-US",{maximumFractionDigits:1}):String(c.v==null?"":c.v);
    const L=Math.max(...v.split("\n").map(x=>x.length));w[ci]=Math.max(w[ci]||0,L);});});
  const cols=w.map((n,i)=>`<col min="${i+1}" max="${i+1}" width="${Math.min(o.max||48,Math.max(6,Math.ceil(n*1.15)+3))}" customWidth="1"/>`).join("");
  const body=rows.map((r,ri)=>`<row r="${ri+1}"${o.ht&&o.ht[ri]?` ht="${o.ht[ri]}" customHeight="1"`:""}>${(r||[]).map((c,ci)=>{if(!c)return"";const ref=rCol(ci)+(ri+1),s=c.s||0;
    if(typeof c.v==="number")return `<c r="${ref}" s="${s}"><v>${c.v}</v></c>`;if(c.v==null||c.v==="")return `<c r="${ref}" s="${s}"/>`;
    return `<c r="${ref}" s="${s}" t="inlineStr"><is><t xml:space="preserve">${rX(c.v)}</t></is></c>`;}).join("")}</row>`).join("");
  return XHEAD+`<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><sheetViews><sheetView workbookViewId="0" showGridLines="0"><pane ySplit="${o.freeze}" topLeftCell="A${o.freeze+1}" activePane="bottomLeft" state="frozen"/></sheetView></sheetViews><sheetFormatPr defaultRowHeight="15"/><cols>${cols}</cols><sheetData>${body}</sheetData>${o.merge&&o.merge.length?`<mergeCells count="${o.merge.length}">${o.merge.map(m=>`<mergeCell ref="${m}"/>`).join("")}</mergeCells>`:""}<pageMargins left="0.5" right="0.5" top="0.6" bottom="0.6" header="0.3" footer="0.3"/><pageSetup orientation="landscape"/></worksheet>`;}
const rDate=iso=>rIso(iso)?iso.split("-").reverse().join("."):"";
function rWorkbook(){const {per,tot}=rAll(),secName=s=>(S.find(x=>x[0]===s)||[,s])[1],now=new Date(),p2=n=>String(n).padStart(2,"0");
  const stamp=p2(now.getDate())+"."+p2(now.getMonth()+1)+"."+now.getFullYear()+" "+p2(now.getHours())+":"+p2(now.getMinutes());
  const H=t=>({v:t,s:3}),tx=v=>({v,s:4}),ct=v=>({v,s:10}),it=v=>({v,s:5}),hr=v=>({v,s:6});
  // Sheet 1: one row per trainer + overall totals
  const h1=["№","Təlimçi",...RPT_SECS.map(secName),"Təlim sayı","Təlim saatı","Təlim günləri","İştirakçılar"],last1=rCol(h1.length-1);
  const r1=[[{v:"Bütün təlimçilər üzrə hesabat",s:1}],[{v:"Hazırlanma tarixi: "+stamp+" · Bölmələr: "+RPT_SECS.map(secName).join(", "),s:2}],
    [{v:"Təlim günləri: eyni tarixdə bir neçə təlim keçirilibsə, həmin gün bir dəfə sayılır. Təlim saatı təlimçilərin daxil etdiyi saatların cəmidir.",s:2}],[],h1.map(H),
    ...per.map((r,i)=>[ct(i+1),tx(r.name),...RPT_SECS.map(s=>it(r.by[s])),it(r.n),hr(r.h),it(r.d),it(r.p)]),
    [{v:"Yekun",s:7},{v:"",s:7},...RPT_SECS.map(s=>({v:tot.by[s],s:8})),{v:tot.n,s:8},{v:tot.h,s:9},{v:tot.d,s:8},{v:tot.p,s:8}]];
  const ht1=[];ht1[0]=26;ht1[4]=30;
  // Sheet 2: every training entry
  const h2=["№","Təlimçi","Bölmə","Təlimin adı / brend","Başlama tarixi","Bitmə tarixi","Gün sayı","Təlim saatı","İştirakçılar","Qeyd"],last2=rCol(h2.length-1);
  const det=[];per.forEach(r=>r.rows.slice().sort((a,b)=>String(a.e.d1||"").localeCompare(String(b.e.d1||""))).forEach(x=>det.push({name:r.name,...x})));
  const vname=e=>{const d=(typeof VD!=="undefined"&&VD.find(x=>x[0]===e.dept))||[];return (e.brand||"")+(d[1]?" ("+d[1]+")":"");};
  const r2=[[{v:"Təlimlər üzrə ətraflı siyahı",s:1}],[{v:"Hazırlanma tarixi: "+stamp,s:2}],[],h2.map(H),
    ...det.map((x,i)=>[ct(i+1),tx(x.name),tx(secName(x.s)),tx(x.s==="vendor"?vname(x.e):String(x.e.ad||"")),ct(rDate(x.e.d1)),ct(x.s==="vendor"?"":rDate(x.e.d2)),it(x.days),hr(x.h),it(x.p),{v:String(x.e.q||""),s:11}]),
    [{v:"Yekun",s:7},{v:det.length+" təlim",s:7},{v:"",s:7},{v:"",s:7},{v:"",s:7},{v:"",s:7},{v:"",s:7},{v:tot.h,s:9},{v:tot.p,s:8},{v:"",s:7}]];
  const ht2=[];ht2[0]=26;ht2[3]=30;
  const sheets=[["İcmal",rSheet(r1,{freeze:5,skipW:4,merge:["A1:"+last1+"1","A2:"+last1+"2","A3:"+last1+"3"],ht:ht1})],["Təlimlər",rSheet(r2,{freeze:4,skipW:3,merge:["A1:"+last2+"1","A2:"+last2+"2"],ht:ht2,max:50})]];
  const NS='xmlns="http://schemas.openxmlformats.org/package/2006/relationships"';
  return rZip([
    {name:"[Content_Types].xml",text:XHEAD+`<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/>${sheets.map((_,i)=>`<Override PartName="/xl/worksheets/sheet${i+1}.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>`).join("")}<Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/></Types>`},
    {name:"_rels/.rels",text:XHEAD+`<Relationships ${NS}><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/></Relationships>`},
    {name:"xl/workbook.xml",text:XHEAD+`<workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><sheets>${sheets.map((s,i)=>`<sheet name="${rX(s[0])}" sheetId="${i+1}" r:id="rId${i+1}"/>`).join("")}</sheets></workbook>`},
    {name:"xl/_rels/workbook.xml.rels",text:XHEAD+`<Relationships ${NS}>${sheets.map((_,i)=>`<Relationship Id="rId${i+1}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet${i+1}.xml"/>`).join("")}<Relationship Id="rId${sheets.length+1}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/></Relationships>`},
    {name:"xl/styles.xml",text:RSTYLES},
    ...sheets.map((s,i)=>({name:"xl/worksheets/sheet"+(i+1)+".xml",text:s[1]}))]);}
function dlReport(){try{saveFile("Butun_Telimciler_Uzre_Hesabat.xlsx",rWorkbook());}catch(e){if(!e||e.code!=="declined")toast("Hesabat hazırlanmadı: "+((e&&e.message)||e));}}
