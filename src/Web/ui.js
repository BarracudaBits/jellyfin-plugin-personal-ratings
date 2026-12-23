import {translate} from './dictionary.js';
import {csv,preview} from './transfer.js';

function el(tag,cls,...children) {
    const node=document.createElement(tag);
    node.className=cls;
    node.append(...children);
    return node;
}
const div=(cls,...children)=>el('div',cls,...children);
const btn=(text,action,cls='')=>{
    const b=el('button',cls,text);
    b.type='button';
    b.onclick=e=>{e.preventDefault();e.stopPropagation();action(b)};
    return b;
};
const input=(type,value='')=>Object.assign(el('input',''),{type,value});
const label=(name,field)=>el('label','',name,field);
const star=p=>{
    const icon=el('span','pr-star','★');
    icon.style.setProperty('--pr-color',p.Color);
    icon.setAttribute('aria-hidden','true');
    return icon;
};
export function mark(p,item,action,cls='') {
    const b=btn('',action,'pr-mark '+cls);
    const detail=b.classList.contains('pr-detail');
    if(detail)b.classList.add('mediaInfoItem');
    if(p.Style!=='number'){
        if(detail){
            const icon=el('span','material-icons starIcon star');
            icon.setAttribute('aria-hidden','true');
            icon.style.setProperty('--pr-color',p.Color);
            b.append(icon);
        }else b.append(star(p));
    }
    b.append(String(item.Score ?? '–')+(p.Style==='pill'?'/10':''));
    b.title=translate(p.Language)('rate')+' · '+item.Title+' · '+(item.Score ?? '–');
    b.setAttribute('aria-label',b.title);
    return b;
}
export function launch(open,reference){
    const ns='http://www.w3.org/2000/svg';
    const icon=document.createElementNS(ns,'svg');
    icon.setAttribute('viewBox','0 0 24 24');
    icon.setAttribute('aria-hidden','true');
    const outline=document.createElementNS(ns,'path');
    outline.setAttribute('d','M12 2.5 15 8.7 22 9.7 17 14.6 18.2 21.5 12 18.2 5.8 21.5 7 14.6 2 9.7 9 8.7Z');
    icon.append(outline);
    const b=btn(icon,open,'pr-launch');
    b.setAttribute('aria-haspopup','dialog');
    b.setAttribute('aria-label','Personal Ratings');
    // Reuse the current toolbar's theme rules without copying its state or events.
    if(reference?.classList.contains('MuiIconButton-root')){
        for(const name of reference.classList){
            if(/^(MuiButtonBase-root|MuiIconButton-.*|css-.*)$/.test(name))b.classList.add(name);
        }
    }
    const tip=el('span','pr-tip','Personal Ratings');
    tip.setAttribute('aria-hidden','true');
    b.append(tip);
    let timer;
    function hide(){
        clearTimeout(timer);
        tip.classList.remove('pr-shown');
    }
    function show(){
        hide();
        timer=setTimeout(()=>{
            if(!b.isConnected || !b.matches(':hover,:focus-visible'))return;
            const r=b.getBoundingClientRect();
            const x=Math.max(6,Math.min(innerWidth-tip.offsetWidth-6,r.left+(r.width-tip.offsetWidth)/2));
            tip.style.left=Math.round(x)+'px';
            tip.style.top=Math.round(r.bottom+14)+'px';
            tip.classList.add('pr-shown');
        },100);
    }
    b.addEventListener('pointerenter',e=>{if(e.pointerType!=='touch')show()});
    b.addEventListener('focus',()=>{if(b.matches(':focus-visible'))show()});
    for(const event of ['pointerleave','pointerdown','blur','click'])b.addEventListener(event,hide);
    b.addEventListener('keydown',e=>{if(e.key==='Escape')hide()});
    return b;
}

function light(p){
    if(p.Theme!=='auto') return p.Theme==='light';
    for(const n of [document.querySelector('.backgroundContainer'),document.body,document.documentElement]){
        if(!n)continue;
        const rgb=getComputedStyle(n).backgroundColor.match(/[\d.]+/g)?.map(Number);
        if(rgb && (rgb[3]??1)>.55)return rgb[0]*.3+rgb[1]*.6+rgb[2]*.1>150;
    }
    return false;
}

export function interfaceFor(profile,request,update,refresh,details){
    const p=profile.Preferences,t=translate(p.Language);
    function windowFor(title,small=false){
        const d=el('dialog','pr-window pr-panel'+(light(p)?' pr-light':'')+(small?' pr-picker':''));
        const close=btn('×',()=>d.close());
        close.setAttribute('aria-label',t('close'));
        d.setAttribute('aria-label',title);
        d.append(div('head',el('h2','',title),close));
        d.onclose=()=>d.remove();
        document.body.append(d);
        d.showModal();
        return d;
    }
    function select(key,options,current){
        const s=el('select','');
        for(const v of options) s.add(new Option(t(v),v));
        s.value=current;
        return label(t(key),s);
    }
    function picker(item,anchor,after){
        const d=windowFor(t('rate')+' · '+item.Title,true);
        const field=input('text',item.Score ?? '');
        field.inputMode='decimal';
        field.setAttribute('aria-label',t('rate'));
        const message=div('');
        message.setAttribute('role','status');
        let busy=false;
        async function save(value){
            if(busy)return;
            if(value!==null && (!/^\d{1,2}([.,]\d)?$/.test(value) || +value<1 || +value>10 ||
                Math.round(value*10)%Math.round(p.Step*10))) {
                message.textContent=t('bad');field.focus();return;
            }
            busy=true;
            try{
                const score=value===null?null:Number(value);
                await request('score','PUT',{id:item.Id,expected:item.Score??null,score});
                item.Score=score;
                d.close();refresh();after?.();
            }catch(e){message.textContent=t(e.message==='409'?'conflict':'error');refresh()}
            finally{busy=false}
        }
        const apply=()=>save(field.value.trim().replace(',','.'));
        const move=inc=>{
            const n=Number(field.value.replace(',','.')) || 0;
            const next=(inc>0?Math.floor(n/p.Step+1e-6)+1:Math.ceil(n/p.Step-1e-6)-1)*p.Step;
            field.value=String(Math.max(1,Math.min(10,+next.toFixed(1))));
        };
        field.onkeydown=e=>{
            if(e.key==='Enter')apply();
            if(['ArrowUp','ArrowDown'].includes(e.key)){e.preventDefault();move(e.key==='ArrowUp'?1:-1)}
        };
        const grid=div('scale');
        for(let i=10;i>=1;i--) grid.append(btn(i,()=>save(String(i)),item.Score===i?'active':''));
        const content=div('pr-scroll',grid,div('adjust',btn('−',()=>move(-1)),field,btn('+',()=>move(1)),btn(t('save'),apply,'active')),
            el('small','',t('Step')+' '+p.Step+' · 1–10'),message);
        if(item.Score!=null)content.append(btn(t('clear'),()=>save(null),'clear'));
        d.append(content);
        if(anchor && innerWidth>550 && innerHeight>d.offsetHeight+80){
            const r=anchor.getBoundingClientRect();
            const top=r.bottom+d.offsetHeight+12<innerHeight?r.bottom+6:r.top-d.offsetHeight-6;
            if(top>6)Object.assign(d.style,{margin:'0',left:Math.max(8,Math.min(innerWidth-d.offsetWidth-8,r.left))+'px',top:top+'px'});
        }
    }

    function open(tab='library'){
        const d=windowFor('Personal Ratings'),tabs=div('tabs'),panel=div('pr-scroll');
        d.append(tabs,panel);
        function switchTab(name){
            panel.replaceChildren();
            panel.scrollTop=0;
            [...tabs.children].forEach(b=>b.classList.toggle('active',b.textContent===t(name)));
            if(name==='library') library(panel,d);
            if(name==='settings') settings(panel,d);
            if(name==='data') transfer(panel);
        }
        for(const name of ['library','settings','data']){
            if(name==='data'&&!profile.AllowImport&&!profile.AllowExport)continue;
            tabs.append(btn(t(name),()=>switchTab(name)));
        }
        switchTab(tab);
    }
    function settings(panel,d){
        const fields=div('fields'),msg=div('');
        const options={Step:[0.1,0.5,1],Color:null,Badges:['always','hover','off'],Corner:['top-left','top-right','bottom-left','bottom-right'],
            Style:['star','number','pill'],Order:['high','low','title'],Theme:['auto','dark','light'],Language:['auto','de','en']};
        const draft={...p},sample=div('summary');
        const draw=()=>sample.replaceChildren(mark(draft,{Title:'Personal Ratings',Score:8.5},()=>{}));
        for(const [key,values] of Object.entries(options)){
            const group=values?select(key,values,p[key]):label(t(key),input('color',p.Color));
            group.lastChild.oninput=e=>{draft[key]=key==='Step'?Number(e.target.value):e.target.value;draw()};
            fields.append(group);
        }
        draw();
        panel.append(fields,sample,btn(t('save'),async b=>{
            b.disabled=true;
            try{const saved=await request('profile','PUT',draft);d.close();update(saved)}
            catch{msg.textContent=t('error');b.disabled=false}
        },'active'),msg);
    }
    function library(panel,d){
        const form=el('form','filters'),result=div(''),fields={};
        const params=new URLSearchParams(location.hash.split('?')[1]);
        const parent=params.get('parentId') || params.get('topParentId');
        const scope=input('checkbox');
        for(const [key,values,initial] of [['kind',['Movie','Series','Episode','all'],/tvshows/i.test(location.hash)?'Series':'Movie'],['status',['all','rated','unrated'],'all'],
            ['Order',['high','low','title'],p.Order],['min'],['max'],['search']]){
            const group=values?select(key,values,initial):label(t(key),input(key==='search'?'search':'number'));
            const f=fields[key.toLowerCase()]=group.lastChild;
            if(f.type==='number')Object.assign(f,{min:0,max:10,step:.1});
            form.append(group);
        }
        form.append(Object.assign(el('button','active',t('show')),{type:'submit'}),btn('Top 10',()=>{
            fields.status.value='rated';fields.order.value='high';load(0,10);
        }));
        if(parent)form.append(el('label','row',scope,t('scope')));
        form.onsubmit=e=>{e.preventDefault();load()};
        panel.append(form,result);
        let seq=0;
        async function load(offset=0,limit=40){
            const ticket=++seq;
            if(+fields.min.value>+fields.max.value && fields.max.value){result.textContent=t('range');return}
            const q=new URLSearchParams({offset,limit});
            for(const [key,f] of Object.entries(fields))if(f.value && f.value!=='all')q.set(key,f.value);
            if(scope.checked)q.set('parent',parent);
            result.textContent=t('loading');
            try{
                const data=await request('ranking?'+q);
                if(ticket!==seq||!result.isConnected)return;
                const {Total,Rated,Average,Histogram,Rows}=data;
                const stats=div('summary',t('total')+' '+Total+'   ·   '+t('rated')+' '+Rated+'   ·   '+t('avg')+' '+(Average??'–'));
                if(Rated){
                    const chart=div('chart');
                    for(const [i,n] of Histogram.entries()){
                        const bar=el('i','');bar.style.height=n?Math.max(2,38*n/Math.max(...Histogram))+'px':'0';
                        chart.append(div('',n||'',bar,i));
                    }
                    stats.append(el('details','',el('summary','',t('distribution')),chart));
                }
                result.replaceChildren(stats);
                if(!Total)result.append(t('empty'));
                if(offset>0&&!Rows.length){load(0,limit);return}
                const nav=div('row');
                if(offset)nav.append(btn(t('prev'),()=>load(offset-limit,limit)));
                if(Total>limit && limit!==10)nav.append((offset+1)+'–'+(offset+Rows.length)+' / '+Total);
                if(offset+Rows.length<Total&&limit!==10)nav.append(btn(t('next'),()=>load(offset+limit,limit)));
                result.append(nav);
                for(const [i,item] of Rows.entries()){
                    const a=el('a','',item.Title,item.Year?' ('+item.Year+')':'');
                    a.href=details(item.Id);a.onclick=()=>d.close();
                    const edit=btn(star(p),b=>picker(item,b,()=>load(offset,limit)));
                    edit.append(' '+(item.Score??'–'));
                    result.append(div('entry',el('small','',offset+i+1),a,edit));
                }
            }catch{if(ticket===seq)result.textContent=t('error')}
        }
        load();
    }
    function transfer(panel){
        const message=div(''),area=div('');
        message.setAttribute('role','status');
        if(profile.AllowExport) panel.append(btn(t('download'),async b=>{
            b.disabled=true;
            try{
                const url=URL.createObjectURL(new Blob([csv(await request('transfer?importing=false'))],{type:'text/csv;charset=utf-8'}));
                const a=el('a','');a.href=url;a.download='personal-ratings.csv';a.click();setTimeout(()=>URL.revokeObjectURL(url),5000);
            }catch{message.textContent=t('error')}finally{b.disabled=false}
        }));
        const file=input('file');file.accept='.csv,text/csv';
        if(profile.AllowImport) panel.append(el('p','',t('info')),label(t('upload'),file));
        panel.append(message,area);
        file.onchange=async()=>{
            const f=file.files[0];if(!f)return;
            file.disabled=true;area.replaceChildren();message.textContent=t('loading');
            try{
                if(f.size>20_000_000)throw Error('csv');
                const rows=preview(await f.text(),await request('transfer?importing=true'));
                const overwrite=input('checkbox'),list=div('preview');
                const changes=()=>rows.filter(r=>r.state==='new'||(overwrite.checked&&r.state==='replace'));
                let shown=0;
                const more=btn(t('next'),render);
                function render(){
                    for(const r of rows.slice(shown,shown+100)) list.append(div('entry',r.title,el('small','',t(r.state)+(r.id?' · '+(r.expected??'–')+' → '+r.score:''))));
                    shown+=100;more.hidden=shown>=rows.length;
                }
                render();
                const commit=btn(t('import'),async b=>{
                    const todo=changes();let saved=0;
                    file.disabled=overwrite.disabled=b.disabled=true;
                    const dialog=area.closest('dialog');
                    const lock=e=>e.preventDefault();
                    dialog.addEventListener('cancel',lock);
                    dialog.querySelectorAll('.head button,.tabs button').forEach(node=>node.disabled=true);
                    try{
                        for(let i=0;i<todo.length;i+=100){
                            const batch=todo.slice(i,i+100).map(({id,expected,score})=>({id,expected,score}));
                            const states=await request('import','POST',{changes:batch});
                            saved+=states.filter(s=>s.State==='saved').length;
                            message.textContent=t('saved')+' '+saved+' / '+todo.length;
                        }
                        message.textContent=t('saved')+' '+saved+' · '+t('skipped')+' '+(rows.length-saved);
                    }catch{message.textContent=t('error')+' · '+t('saved')+' '+saved}
                    finally{
                        dialog.removeEventListener('cancel',lock);
                        dialog.querySelectorAll('.head button,.tabs button').forEach(node=>node.disabled=false);
                        area.replaceChildren();file.value='';file.disabled=false;refresh();
                    }
                },'active');
                overwrite.onchange=()=>{
                    const n=changes().length;
                    commit.disabled=!n;
                    message.textContent=t('import')+' '+n+' / '+rows.length;
                };
                overwrite.onchange();
                area.append(el('label','row',overwrite,t('overwrite')),list,more,commit);
            }catch(e){message.textContent=t(e.message==='csv'?'csv':'error')}
            finally{file.disabled=false}
        };
    }
    return {picker,open};
}
