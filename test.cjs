const assert = require("node:assert/strict");
const { render, neutral, examples } = require("./docs/throat.js");
for (const [name,score] of Object.entries(examples)) {
  const take = require("./"+name+".json");
  assert.deepEqual(take,{voice:neutral,score});
  const wav = Buffer.from(render(take));
  assert.equal(wav.toString("ascii",0,4),"RIFF");
  assert.equal(wav.readUInt32LE(24),24000);
  assert.equal(wav.readUInt32LE(40),wav.length-44);
  assert(wav.subarray(44).some(Boolean));
  assert.deepEqual(render(take),render(take));
  assert.notDeepEqual(render(take),render({voice:{...neutral,length:115},score}));
}
for (const score of ["","bad 100 0 1","mm -1 0 1","ee 10 13 1","ah 20 0 0","ah 5000 0 1\n".repeat(7)])
  assert.throws(()=>render({voice:neutral,score}));
assert.throws(()=>render({voice:{...neutral,pitch:0},score:examples.speak}));
console.log("Passed: starters, WAV format, repeatability, voice changes and limits.");
