"use strict";
// Little Throat. Three resonances shape a pulse train into vowels.
// Shared by the practice room and the offline Node command.
const RATE = 24000;
const shapes = {
  ah:[790,1200,2650], eh:[550,1820,2480], ee:[290,2280,3010],
  ih:[410,1990,2600], oh:[510,900,2450], oo:[310,860,2250],
  uh:[630,1240,2500], mm:[260,1100,2100], n:[280,1700,2550],
  l:[365,1090,2670], y:[290,2160,3100], w:[280,720,2240],
  r:[430,1200,1550], h:[540,1620,2500], s:[500,2200,3600]
};
// label, minimum, maximum, step, neutral value
const controls = {
  pitch:["Pitch · Hz",90,330,1,180],
  length:["Mouth length · %",75,130,1,100],
  air:["Air · %",0,35,1,5],
  wobble:["Vibrato depth · cents",0,80,1,0],
  speed:["Vibrato rate · Hz",2,9,0.1,5],
  pace:["Duration · %",60,180,1,100]
};
const neutral = Object.fromEntries(Object.entries(controls).map(([k,c])=>[k,c[4]]));
const examples = {
  speak:"h 85 -2 0.4\neh 105 0 0.8\nl 68 1 0.5\noh 155 4 1\noo 115 7 0.6",
  sing:"h 95 0 0.4\neh 410 0 0.8\nl 90 0 0.5\noh 600 7 1\noh 420 4 0.9\noo 300 4 0.6"
};
function render({voice,score}) {
  for (const [k,[label,lo,hi]] of Object.entries(controls)) {
    if (!Number.isFinite(voice?.[k]) || voice[k]<lo || voice[k]>hi)
      throw Error(label+" must be between "+lo+" and "+hi);
  }
  if (typeof score!=="string" || !score.trim() || score.length>16000)
    throw Error("Enter a short score first.");
  let total=0;
  const rows=score.trim().split(/\n/).map((line,i)=>{
    const fields=line.trim().split(/\s+/);
    const [name]=fields, [ms,note,gain]=fields.slice(1).map(Number);
    if (fields.length!==4 || !Object.hasOwn(shapes,name) ||
        !(ms>=10 && ms<=5000 && note>=-12 && note<=12 && gain>=0 && gain<=1))
      throw Error("Check row "+(i+1)+": sound, milliseconds (10–5000), semitones (−12 to 12), level (0–1).");
    const count=Math.round(RATE*ms*voice.pace/100000);
    total+=count;
    return {name,count,note,gain};
  });
  if(total>30*RATE) throw Error("Keep each take under 30 seconds.");
  const samples=new Float32Array(total);
  const filters=[85,120,180].map(b=>({r:Math.exp(-Math.PI*b/RATE),a:0,b:0}));
  let phase=0, seed=7, last=0, peak=0, pos=0, prev=rows[0];
  for (const row of rows) {
    for(let i=0;i<row.count;i++,pos++) {
      const glide=Math.min(1,i/Math.min(row.count,0.055*RATE));
      const u=(1-Math.cos(Math.PI*glide))/2;
      const blend=(a,b)=>a+(b-a)*u;
      const vibrato=voice.wobble*Math.sin(2*Math.PI*voice.speed*pos/RATE)/100;
      const hz=voice.pitch*2**((blend(prev.note,row.note)+vibrato)/12);
      phase=(phase+hz/RATE)%1;
      seed=(Math.imul(seed,1664525)+1013904223)>>>0;
      const noise=seed/2147483648-1;
      const pulse=phase<0.55 ? Math.sin(2*Math.PI*phase/0.55) : 0;
      const source=name=>name==="h" ? noise : name==="s" ? 0 : pulse+noise*voice.air/100;
      let x=blend(source(prev.name),source(row.name));
      filters.forEach((f,j)=>{
        const hz=blend(shapes[prev.name][j],shapes[row.name][j])*100/voice.length;
        const c=2*f.r*Math.cos(2*Math.PI*hz/RATE);
        x=(1-c+f.r*f.r)*x+c*f.a-f.r*f.r*f.b;
        f.b=f.a; f.a=x;
      });
      const hiss=blend(+(prev.name==="s"),+(row.name==="s"))*(noise-last)*0.45;
      last=noise;
      const fade=Math.min(1,pos/(RATE*.015),(total-pos-1)/(RATE*.055));
      samples[pos]=(Math.tanh(x*0.55)+hiss)*blend(prev.gain,row.gain)*fade;
      peak=Math.max(peak,Math.abs(samples[pos]));
    }
    prev=row;
  }
  if(!peak) throw Error("All silence. Raise at least one level.");
  const data=new Uint8Array(44+2*total), view=new DataView(data.buffer);
  const tag=(i,s)=>[...s].forEach((ch,j)=>data[i+j]=ch.charCodeAt(0));
  const short=(i,x)=>view.setInt16(i,x,true), long=(i,x)=>view.setUint32(i,x,true);
  tag(0,"RIFF"); long(4,data.length-8); tag(8,"WAVEfmt "); long(16,16);
  short(20,1); short(22,1); long(24,RATE); long(28,RATE*2);
  short(32,2); short(34,16); tag(36,"data"); long(40,total*2);
  samples.forEach((v,i)=>short(44+2*i,Math.round(v*24000/peak)));
  return data;
}
if (typeof module!=="undefined") {
  module.exports={render,neutral,examples};
  if(require.main===module) {
    const fs=require("node:fs");
    try {
      const [, ,input,output]=process.argv;
      if(!input || !output) throw Error("Usage: node throat.js take.json new.wav");
      fs.writeFileSync(output,render(JSON.parse(fs.readFileSync(input,"utf8"))),{flag:"wx"});
    } catch(e) { console.error(e.message); process.exitCode=1; }
  }
}
