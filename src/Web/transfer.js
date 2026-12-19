// Field names used by Jellyfin, IMDb, Letterboxd and flat Trakt CSV exports.
export function csv(rows) {
    const quote = x => '"' + String(x ?? '').replace(/^[\s]*[=@+\-]/, s => "'" + s).replaceAll('"','""') + '"';
    return '\ufeffId,Title,Year,Kind,Score,Imdb,Tmdb,Tvdb\r\n' +
        rows.map(r => [r.Id,r.Title,r.Year,r.Kind,r.Score,r.Imdb,r.Tmdb,r.Tvdb].map(quote).join(',')).join('\r\n');
}

function parse(text) {
    text = text.replace(/^\ufeff/,'').replace(/\r\n?/g,'\n');
    const separator = text.split('\n',1)[0].includes(';') ? ';' : ',';
    const rows = [];
    let field = '', row = [], quoted = false;
    for (let i=0; i<=text.length; i++) {
        const c = text[i] ?? '\n';
        if (c === '"') {
            if (quoted && text[i+1] === '"') { field += '"'; i++; }
            else quoted = !quoted;
        } else if (!quoted && (c === separator || c === '\n')) {
            row.push(field.trim());
            field = '';
            if (c === '\n') {
                if (row.some(Boolean)) rows.push(row);
                row = [];
            }
        } else field += c;
    }
    if (quoted || rows.length < 2) throw Error('csv');
    const headers = rows.shift().map(x=>x.toLowerCase().replace(/[\s_.-]/g,''));
    return rows.map(fields => Object.fromEntries(headers.map((h,i)=>[h,fields[i] || ''])));
}

export function preview(text, library) {
    const index = new Map(), seen = new Map();
    const key = (name,year) => 'y:'+name.trim().toLowerCase()+'|'+year;
    const compact = id => id.replaceAll('-','').toLowerCase();
    for (const r of library) {
        const add = k => {
            if (!index.has(k)) index.set(k,[]);
            index.get(k).push(r);
        };
        add('id:'+compact(r.Id));
        for (const p of ['Imdb','Tmdb','Tvdb']) if (r[p]) add(p+':'+r[p]);
        if (r.Year) add(key(r.Title,r.Year));
    }
    return parse(text).map(row=>{
        const title = row.title || row.name || row.const || row.id || '?';
        const raw = row.score || row.yourrating || row.rating;
        const letter = 'letterboxduri' in row;
        const score = Number(raw?.replace(',','.')) * (letter ? 2 : 1);
        const skip = state => ({title,state});
        if (!/^\d{1,2}([.,]\d+)?$/.test(raw) || score>10 || (letter && score<1) || !Number.isInteger(score*10)) return skip('invalid');
        const kind = row.kind || row.type || row.titletype || (letter ? 'movie' : '');
        const type = ({movie:'Movie',film:'Movie',series:'Series',show:'Series',tvseries:'Series',episode:'Episode',tvepisode:'Episode',tvminiseries:'Series',tvmovie:'Movie',short:'Movie'})[kind.toLowerCase().replaceAll(' ','')];
        if (kind && !type) return skip('missing');
        const ids = [['Imdb',row.imdb || row.const || row.imdbid || row.idsimdb],
                     ['Tmdb',row.tmdb || row.tmdbid || row.idstmdb],
                     ['Tvdb',row.tvdb || row.tvdbid || row.idstvdb]].filter(([,id])=>id);
        let matches = row.id && index.get('id:'+compact(row.id));
        if (!matches) matches = ids.length ? [...new Set(ids.flatMap(([p,id])=>index.get(p+':'+id)||[]))]
            : row.year && !row.id ? index.get(key(title,row.year)) : [];
        matches = (matches || []).filter(r=>(!type || type===r.Kind) && ids.every(([p,id])=>!r[p] || r[p]===id));
        if (matches.length!==1) return skip(matches.length ? 'ambiguous':'missing');
        const item = matches[0];
        const result = {title:item.Title, id:item.Id, expected:item.Score ?? null, score,
            state:item.Score===score ? 'same' : item.Score==null ? 'new' : 'replace'};
        if (seen.has(item.Id)) seen.get(item.Id).state = result.state = 'duplicate';
        seen.set(item.Id,result);
        return result;
    });
}
