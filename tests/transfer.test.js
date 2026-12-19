import test from 'node:test';
import assert from 'node:assert/strict';
import {csv,preview} from '../src/Web/transfer.js';
const movie={Id:'a',Title:'Moon, "Sea"',Kind:'Movie',Year:2020,Imdb:'tt1',Tmdb:'42',Score:7.5};
const check=(text,rows=[movie])=>preview(text,rows)[0];
test('native round trip and formula escaping',()=>{
    assert.equal(check(csv([movie])).state,'same');
    assert.ok(csv([{Title:'=1+1'}]).includes("'=1+1"));
});
test('IMDb and flat Trakt identifiers',()=>{
    assert.equal(check('Const,Your Rating\ntt1,5').state,'replace');
    assert.equal(check('tmdb_id;rating;type\n42;7,2;movie').score,7.2);
});
test('Letterboxd exact title/year and five-star scale',()=>{
    assert.equal(check('Name,Year,Letterboxd URI,Rating\n"Moon, ""Sea""",2020,uri,4.5').score,9);
});
test('reject ambiguous, repeated, inconsistent and malformed records',()=>{
    assert.equal(check('imdb,rating\ntt1,5',[movie,movie,{...movie,Id:'b'}]).state,'ambiguous');
    assert.equal(check('imdb,rating\ntt1,5\ntt1,9').state,'duplicate');
    assert.equal(check('imdb,tmdb,rating\ntt1,55,9').state,'missing');
    for(const n of ['-2','11','7.51',''])assert.equal(check('imdb,rating\ntt1,'+n).state,'invalid');
    assert.throws(()=>check('Title,Rating\n"oops,8'));
});
