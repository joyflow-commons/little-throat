"use strict";
const el=id=>document.getElementById(id);
const statusText=text=>el("status").textContent=text;
for (const [k,[label,min,max,step]] of Object.entries(controls)) {
  const box=document.createElement("div");
  box.innerHTML='<label for="'+k+'">'+label+'</label><output id="'+k+'Value" for="'+k+'"></output><input type="range" id="'+k+'">';
  el("knobs").append(box);
  Object.assign(el(k),{min,max,step,oninput:()=>{el(k+"Value").value=el(k).value;}});
}
function setVoice(voice) {
  for (const k of Object.keys(controls)) {
    el(k).value=voice[k];
    el(k).oninput();
  }
}
function settings() {
  const voice=Object.fromEntries(Object.keys(controls).map(k=>[k,Number(el(k).value)]));
  return {voice,score:el("score").value};
}
setVoice(neutral);
el("score").value=examples.speak;
el("reset").onclick=()=>{setVoice(neutral);statusText("Neutral voice restored. Play to hear it.");};
function play(label) {
  try {
    const data=render(settings());
    const player=el("take");
    if(player.src) URL.revokeObjectURL(player.src);
    player.src=URL.createObjectURL(new Blob([data],{type:"audio/wav"}));
    el("wav").href=player.src;
    el("wav").hidden=false;
    statusText(label+" · "+((data.length-44)/48000).toFixed(2)+" seconds");
    player.play().catch(e=>{if(e.name!=="AbortError")statusText("Ready. Press play on the audio bar.");});
  } catch(e) { statusText(e.message); }
}
el("speech").onclick=()=>{el("score").value=examples.speak;play("Hello?");};
el("song").onclick=()=>{el("score").value=examples.sing;play("Hello (sung)");};
el("play").onclick=()=>play("Your score");
el("save").onclick=()=>{
  const link=document.createElement("a");
  link.href=URL.createObjectURL(new Blob([JSON.stringify(settings(),null,2)],{type:"application/json"}));
  link.download="my-voice.json";
  link.click();
  setTimeout(()=>URL.revokeObjectURL(link.href),30000);
};
el("load").onchange=async e=>{
  const file=e.target.files[0];
  if(!file) return;
  try {
    if(file.size>100000) throw Error("Choose a small Little Throat JSON file.");
    const take=JSON.parse(await file.text());
    render(take);
    setVoice(take.voice);
    el("score").value=take.score;
    statusText("Loaded. Press Play my score to listen.");
  } catch(err) {statusText("Could not load take. "+err.message);}
  e.target.value="";
};
