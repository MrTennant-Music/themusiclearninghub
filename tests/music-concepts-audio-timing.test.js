const test=require('node:test'),assert=require('node:assert/strict');
const T=require('../music-dictionary/music-concepts-audio-timing.js');
test('Section times accept seconds, minutes and hours, with an optional end',()=>{
 for(const [input,expected] of [['45',45],['0:45',45],['1:02.125',62.125],['1:02:03',3723],['',0]])assert.equal(T.parse(input),expected);
 assert.equal(T.parse('',true),null);
 assert.deepEqual(T.normalize(45,57),{startSeconds:45,endSeconds:57});
 for(const value of ['-1','0:60','1:99:00','abc','Infinity'])assert.throws(()=>T.parse(value));
 for(const [start,end] of [[-1,null],[45,45],[45,40],[Infinity,null],[0,NaN],['45',57]])assert.throws(()=>T.normalize(start,end));
});
test('an edited section must fit within the loaded track, including when End is blank',()=>{
 assert.deepEqual(T.normalize(0,3,3),{startSeconds:0,endSeconds:3});
 assert.deepEqual(T.normalize(2.125,null,3),{startSeconds:2.125,endSeconds:null});
 for(const [start,end] of [[3,null],[3.2,null],[0,20],[2.75,3.01]]){
  assert.throws(()=>T.normalize(start,end,3),/beyond the end/);
 }
 assert.throws(()=>T.normalize(0,1,NaN),/Wait for the recording/);
});
test('Formatted times round-trip without losing fractional seconds',()=>{
 for(const seconds of [0,45,57,62.125,3723,45.123,1.999])assert.equal(T.parse(T.format(seconds)),seconds);
});
