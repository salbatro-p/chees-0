import {test} from 'node:test';
import assert from 'node:assert/strict';
import {DEFAULT,normalizeAppearance,THEMES} from '../src/appearance-model.ts';
test('appearance settings normalize corrupted and old values safely',()=>{
 assert.deepEqual(normalizeAppearance(null),DEFAULT);assert.deepEqual(normalizeAppearance({theme:'unknown',motion:'yes',sound:1,volume:Infinity}),DEFAULT);
 assert.deepEqual(normalizeAppearance({theme:'contrast',motion:'off',sound:true,volume:120}),{theme:'contrast',board:'2d',motion:'off',sound:true,volume:100});
 assert.equal(normalizeAppearance({volume:-10}).volume,0);assert.equal(normalizeAppearance({volume:52.4}).volume,52);
 assert.equal(normalizeAppearance({board:'3d'}).board,'3d');assert.equal(normalizeAppearance({board:'bad'}).board,'2d');
 for(const theme of THEMES)assert.equal(normalizeAppearance({theme}).theme,theme);
});
