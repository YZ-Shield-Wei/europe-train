const fs=require('fs'),vm=require('vm'),assert=require('node:assert/strict'),path=require('path');
const root=path.join(__dirname,'..');
function node(extra={}){return Object.assign({handlers:{},hidden:false,attrs:{},dataset:{},addEventListener(n,h){this.handlers[n]=h},setAttribute(k,v){this.attrs[k]=v},removeAttribute(k){delete this.attrs[k]},focus(){this.focused=true},scrollIntoView(){this.scrolled=true}},extra)}
const reverse = {
 'london-paris':'https://www.eurostar.com/uk-en/train/paris-to-london',
 'paris-amsterdam':'https://www.eurostar.com/uk-en/train/amsterdam-to-paris',
 'london-amsterdam':'https://www.eurostar.com/uk-en/train/amsterdam-to-london',
 'rome-florence':'https://www.italotreno.com/en/destinations-timetable/florence-rome-tickets',
 'zurich-milan':'https://www.sbb.ch/en/plan/trip',
 'barcelona-madrid':'https://www.renfe.com/es/en/inspirate/rutas/madrid-barcelona',
 'paris-barcelona':'https://www.sncf-connect.com/en-en/train/route/barcelona/paris',
 'paris-milan':'https://www.sncf-connect.com/en-en/train/route/milan/paris',
 'amsterdam-berlin':'https://www.nsinternational.com/en/train/berlin-amsterdam'
};
for(const page of ['root','en','zh','de','fr','es','it','ja','ko','pt']){
 const lang=page==='root'?'en':page;
 const html=fs.readFileSync(path.join(root,page==='root'?'':lang,'index.html'),'utf8');
 const form=node({dataset:{}}), attrs=html.match(/<form id="route-form"[^>]*>/)[0];
 for(const [_,k,v] of attrs.matchAll(/data-([a-z-]+)="([^"]+)"/g))form.dataset[k.replace(/-([a-z])/g,(_,c)=>c.toUpperCase())]=v;
 const ids={'route-form':form};
 for(const id of ['route-status','route-error','empty-routes','route-filters','reset-routes','empty-reset','swap-route','routes','routes-title'])ids[id]=node();
 for(const id of ['origin','destination']){const opts=Object.fromEntries([...html.match(new RegExp('<select id="'+id+'"[\\s\\S]*?</select>'))[0].matchAll(/<option value="([^"]*)">([^<]+)<\/option>/g)].map(m=>[m[1],m[2]]));ids[id]=node({value:'',get selectedOptions(){return[{textContent:opts[this.value]}]}})}
 const cards=[...html.matchAll(/<article class="route-card"[\s\S]*?<\/article>/g)].map(([markup])=>{
  const ds=Object.fromEntries([...markup.matchAll(/data-(from|to|region)="([^"]+)"/g)].map(x=>[x[1],x[2]]));
  const id=markup.match(/id="route-([^"]+)"/)[1];
  const h=markup.match(/<h3>([^<]+)<span aria-hidden="true">→<\/span>([^<]+)<\/h3>/);
  const heading={firstChild:{nodeValue:h[1]},lastChild:{nodeValue:h[2]}}, d={open:false};
  const offer=markup.includes('class="eurostar-purchase"')?node():null;
  const link=markup.match(/<a href="([^"]+)" data-reverse-href="([^"]+)"(?: data-reverse-label="([^"]+)")?>([^<]+)/);
  const links=link?[node({attrs:{href:link[1]},getAttribute(k){return this.attrs[k]},dataset:{reverseHref:link[2],reverseLabel:link[3]},textContent:link[4]})]:[];
  return node({id,heading,baseHeading:[h[1],h[2]],d,offer,links,originalHref:link?.[1],dataset:ds,
   querySelector:s=>({'h3':heading,'details':d,'.eurostar-purchase':offer}[s]),
   querySelectorAll:s=>s==='[data-reverse-href]'?links:[]});
 });
 const filters=[...html.matchAll(/<button[^>]*data-region-filter="([^"]+)"/g)].map(m=>node({dataset:{regionFilter:m[1]}}));
 const presets=[...html.matchAll(/data-preset="([^"]+)"/g)].map(m=>node({dataset:{preset:m[1]}}));
 const details={open:false}; const document={documentElement:{lang},getElementById:id=>ids[id],querySelectorAll:s=>s=='.route-card'?cards:s=='[data-region-filter]'?filters:s=='[data-preset]'?presets:[],querySelector:s=>details,addEventListener(){}};
 const window={location:{hash:''},addEventListener(){}};
 const script=lang==='en'||lang==='zh'?'home-travel.js':'home-travel-localized.js';vm.runInNewContext(fs.readFileSync(path.join(root,'js',script),'utf8'),{document,window});
 const shown=()=>cards.filter(c=>!c.hidden), submit=()=>form.handlers.submit({preventDefault(){}}),click=id=>ids[id].handlers.click();
 assert.equal(shown().length,12);assert.equal(form.hidden,false);
 for(const c of cards){
  const expected=c.id==='rome-florence'&&lang==='it'?'https://www.italotreno.com/it/destinazioni-orari/treni-firenze-roma':reverse[c.id];
  assert.equal(c.links.length,expected?1:0);
  for(const reversed of [false,true,false]){
   ids.origin.value=reversed?c.dataset.to:c.dataset.from;
   ids.destination.value=reversed?c.dataset.from:c.dataset.to;
   submit();
   assert.equal(shown().length,1);assert.equal(shown()[0],c);assert.equal(c.d.open,true);
   assert.ok(ids['route-status'].textContent.includes('12'));assert.equal(ids['route-status'].hidden,false);
   assert.deepEqual([c.heading.firstChild.nodeValue,c.heading.lastChild.nodeValue],reversed?
    [ids.origin.selectedOptions[0].textContent+' ',' '+ids.destination.selectedOptions[0].textContent]:c.baseHeading);
   if(expected) assert.equal(c.links[0].attrs.href,reversed?expected:c.originalHref);
   if(c.offer) assert.equal(c.offer.hidden,reversed);
  }
 }
 ids.origin.value='london';ids.destination.value='paris';click('swap-route');assert.equal(ids.origin.value,'paris');submit();
 assert.equal(shown()[0].offer.hidden,true);assert.equal(shown()[0].links[0].attrs.href,reverse['london-paris']);
 ids.destination.value='paris';submit();assert.equal(shown().length,0);assert.equal(ids['empty-routes'].hidden,true);
 assert.equal(ids['route-status'].hidden,true);assert.equal(ids['route-error'].hidden,false);
 assert.equal(ids.destination.attrs['aria-invalid'],'true');assert.equal(ids.destination.focused,true);
 assert.ok(cards.every(c=>!c.d.open));
 for(const field of ['origin','destination']){
  for(const city of new Set(cards.flatMap(c=>[c.dataset.from,c.dataset.to]))){
   ids.origin.value=field==='origin'?city:'';
   ids.destination.value=field==='destination'?city:'';
   submit();
   assert.deepEqual(shown(),cards.filter(c=>[c.dataset.from,c.dataset.to].includes(city)));
   for(const c of shown()){
    const reversed=field==='origin'?city===c.dataset.to:city===c.dataset.from;
    const first=field==='origin'?ids.origin.selectedOptions[0].textContent:c.baseHeading[1].trim();
    const last=field==='destination'?ids.destination.selectedOptions[0].textContent:c.baseHeading[0].trim();
    assert.deepEqual([c.heading.firstChild.nodeValue,c.heading.lastChild.nodeValue],reversed?[first+' ',' '+last]:c.baseHeading);
    if(c.links.length) assert.equal(c.links[0].attrs.href,reversed?c.links[0].dataset.reverseHref:c.originalHref);
    if(c.offer) assert.equal(c.offer.hidden,reversed);
   }
  }
 }
 click('reset-routes');
 assert.ok(cards.every(c=>!c.offer||!c.offer.hidden));
 ids.origin.value='milan';ids.destination.value='barcelona';submit();assert.equal(shown().length,0);
 assert.equal(ids['empty-routes'].hidden,false);click('empty-reset');assert.equal(shown().length,12);
 for(const f of filters){f.handlers.click();assert.equal(shown().length,f.dataset.regionFilter==='all'?12:cards.filter(c=>c.dataset.region===f.dataset.regionFilter).length)}
 for(const p of presets){p.handlers.click();assert.equal(shown().length,1)}
 click('reset-routes');assert.equal(shown().length,12);assert.equal(ids['route-error'].hidden,true);
 assert.ok(cards.every(c=>!c.d.open));
 console.log('PASS '+page+': 12 pairs in both directions, restored defaults, swaps, partial, no match, invalid, filters and presets');
}
