import {interfaceFor,launch,mark} from './ui.js';
import {installMovieSort} from './movie-sort.js';
import {translate} from './dictionary.js';

const css=document.createElement('link');
css.rel='stylesheet';
css.href=new URL('./styles.css',import.meta.url);
document.head.append(css);

const guid=id=>id.replace(/^(\w{8})(\w{4})(\w{4})(\w{4})(\w{12})$/,'$1-$2-$3-$4-$5');
const compact=id=>id?.replaceAll('-','').toLowerCase();
let session, timer;
function schedule(){
    if(!timer)timer=setTimeout(()=>{timer=0;sync()},100);
}
function remove(){
    document.querySelectorAll('.pr-mark[data-pr],.pr-launch').forEach(n=>n.remove());
}
function reset(){
    session?.sort?.dispose();
    session?.abort.abort();
    session=null;remove();
    document.querySelectorAll('dialog.pr-window').forEach(d=>d.close());
}
function account(){
    const api=window.ApiClient;
    if(!api?.getCurrentUserId?.() || !api.accessToken?.() || !api.getUrl)return;
    const url=new URL(api.getUrl('PersonalRatings/'),location.href);
    if(url.origin!==location.origin)return;
    return {api,url,key:url.href+api.getCurrentUserId()};
}
function start({url,key,api}){
    const s=session={key,abort:new AbortController(),cache:new Map(),pending:new Set(),generation:0};
    s.sort=installMovieSort(api,()=>translate(s.profile?.Preferences.Language || 'auto')('personalOrder'));
    async function request(path,method='GET',body){
        if(s!==session || account()?.key!==key)throw Error('session');
        const headers={Authorization:'MediaBrowser Token="'+api.accessToken()+'"'};
        if(body)headers['Content-Type']='application/json';
        const response=await fetch(new URL(path,url),{method,headers,cache:'no-store',signal:s.abort.signal,
            body:body?JSON.stringify(body,(k,v)=>k==='id'?guid(v):v):undefined});
        if(!response.ok)throw Error(String(response.status));
        const data=await response.json();
        if(s!==session || account()?.key!==key)throw Error('session');
        return data;
    }
    function refresh(){
        if(session!==s)return;
        s.generation++;s.cache.clear();s.pending.clear();remove();schedule();
    }
    function update(p){
        s.profile.Preferences=p;
        s.ui=interfaceFor(s.profile,request,update,refresh,id=>'#/details?id='+id+'&serverId='+api.serverId());
        refresh();
    }
    s.fetch=async ids=>{
        const generation=s.generation;
        ids.forEach(id=>s.pending.add(id));
        try{
            const entries=await request('visible','POST',ids.map(guid));
            if(generation!==s.generation)return;
            ids.forEach(id=>{s.cache.set(id,null);s.pending.delete(id)});
            entries.forEach(r=>s.cache.set(compact(r.Id),r));
            if(s.cache.size>3000)for(const id of [...s.cache.keys()].slice(0,1000))s.cache.delete(id);
            schedule();
        }catch{
            setTimeout(()=>{ids.forEach(id=>s.pending.delete(id));schedule()},5000);
        }
    };
    request('profile').then(profile=>{s.profile=profile;update(profile.Preferences)})
        .catch(()=>setTimeout(()=>{if(session===s){reset();schedule()}},5000));
}
function sync(){
    const info=account();
    if(session?.key!==info?.key)reset();
    if(!info||/dashboard|configurationpage|login|wizard|selectserver|videoosd/i.test(location.hash)){if(session)reset();return}
    if(!session){start(info);return}
    const s=session;
    s.sort.sync();
    if(!s.ui)return;
    const p=s.profile.Preferences;
    const header=document.querySelector('header a[href*="#/search"]')?.parentElement || document.querySelector('.headerRight');
    if(header&&!header.querySelector('.pr-launch'))header.prepend(launch(()=>s.ui.open(),header.querySelector('a.MuiIconButton-root[href*="#/search"]')));
    const missing=new Set();
    function attach(host,id,poster){
        if(!host||!/^[a-f0-9]{32}$/.test(id))return;
        const old=host.querySelector(':scope > [data-pr]');
        if(old?.dataset.pr===id){
            if(!poster){
                const community=host.querySelector(':scope > .starRatingContainer, :scope > .communityRating');
                if(community && community.nextElementSibling!==old)community.after(old);
            }
            return;
        }
        old?.remove();
        if(!s.cache.has(id)){
            if(!s.pending.has(id)&&missing.size<120)missing.add(id);
            return;
        }
        const item=s.cache.get(id);
        if(!item||poster&&item.Score==null)return;
        const b=mark(p,item,node=>s.ui.picker(item,node),poster?'pr-poster pr-'+p.Corner+' pr-'+p.Badges:'pr-detail');
        b.dataset.pr=id;
        if(poster)host.append(b);
        else{
            const community=host.querySelector('.starRatingContainer,.communityRating');
            if(community)community.after(b);else host.append(b);
        }
    }
    if(/\/details\?/i.test(location.hash)){
        const id=compact(new URLSearchParams(location.hash.split('?')[1]).get('id'));
        for(const h of document.querySelectorAll('.itemDetailPage:not(.hide) .itemMiscInfo-primary')){
            if(h.getClientRects().length)attach(h,id,false);
        }
    }
    if(p.Badges!=='off'){
        for(const card of document.querySelectorAll('.card[data-id]:is([data-type="Movie"],[data-type="Series"],[data-type="Episode"])')){
            const r=card.getBoundingClientRect();
            if(!r.width||r.bottom< -200||r.top>innerHeight+200||r.left>innerWidth+200||r.right< -200)continue;
            attach(card.querySelector('.cardScalable')||card.querySelector('.cardBox'),compact(card.dataset.id),true);
        }
    }
    if(missing.size)s.fetch([...missing]);
}
new MutationObserver(records=>{
    if(records.some(r=>!r.target.closest?.('dialog.pr-window')))schedule();
}).observe(document.body,{subtree:true,childList:true,attributes:true,attributeFilter:['data-id','hidden']});
for(const event of ['scroll','resize','pageshow','viewshow','focus'])window.addEventListener(event,schedule,true);
window.addEventListener('hashchange',()=>{
    document.querySelectorAll('dialog.pr-window').forEach(d=>d.close());
    document.querySelectorAll('.pr-detail').forEach(n=>n.remove());
    schedule();
});
schedule();
