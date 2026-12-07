/* Hero — "From chaos to clarity". */
(function(){
  var root=document.querySelector('[data-hero-v2]');if(!root)return;
  var stage=root.querySelector('.hv-stage'),svg=root.querySelector('.hv-lines');
  var go=root.querySelector('[data-hv-go]'),back=root.querySelector('[data-hv-replay]');
  var q=root.querySelector('.hv-q');
  var flts=[].slice.call(root.querySelectorAll('.hv-flt'));
  var calmQ=matchMedia('(prefers-reduced-motion: reduce)'),fineQ=matchMedia('(hover: hover) and (pointer: fine)');
  var DURATION=1400,busy=false,NS='http://www.w3.org/2000/svg';

  /* ---- tangled lines, drawn from each part's chaos position (stage is a 100×100 square) ---- */
  function box(name){
    var el=root.querySelector('[data-hv="'+name+'"]');if(!el)return null;
    var v=function(k){return parseFloat(el.style.getPropertyValue(k))||0};
    return {x:v('--cx')+v('--cw')/2,y:v('--cy')+v('--ch')/2};
  }
  var parts=[],byName={};
  [].slice.call(root.querySelectorAll('.hv-c')).forEach(function(el){
    var n=el.getAttribute('data-hv'),c=box(n);
    var p={el:el,par:el.querySelector('.hv-par'),bx:c.x,by:c.y,x:0,y:0,r:0,vx:0,vy:0,vr:0,
      m:.6+Math.random()*.9,spin:(Math.random()<.5?-1:1)*(.6+Math.random())};
    parts.push(p);byName[n]=p;
  });
  var links=[];
  (svg.getAttribute('data-links')||'').split(/\s+/).filter(Boolean).forEach(function(spec,i){
    var acc=/:a$/.test(spec),pair=spec.replace(/:a$/,'').split('-');
    if(!byName[pair[0]]||!byName[pair[1]])return;
    var p=document.createElementNS(NS,'path');
    p.setAttribute('pathLength','1');if(acc)p.setAttribute('class','a');
    svg.appendChild(p);
    var L={p:p,a:byName[pair[0]],b:byName[pair[1]],k:(i%2?.55:-.45)+(i%3)*.12};links.push(L);drawLine(L);
  });
  /* lines follow the parts when they get knocked around */
  function drawLine(L){
    var ax=L.a.bx+L.a.x,ay=L.a.by+L.a.y,bx=L.b.bx+L.b.x,by=L.b.by+L.b.y,dx=bx-ax,dy=by-ay,k=L.k;
    var c=[ax+dx*.25-dy*k,ay+dy*.25+dx*k,bx-dx*.25+dy*k*.9,by-dy*.25-dx*k*.9,bx,by];
    L.p.setAttribute('d','M'+ax.toFixed(2)+' '+ay.toFixed(2)+'C'+c.map(function(n){return n.toFixed(2)}).join(' '));
  }

  /* ---- state ---- */
  /* ---- the simplified product's tabs ---- */
  var tabs=[].slice.call(root.querySelectorAll('.hv-tab')),panels=[].slice.call(root.querySelectorAll('.hv-panel'));
  function selectTab(name,focus){
    root.setAttribute('data-tab',name);
    tabs.forEach(function(t){var on=t.getAttribute('data-tab')===name;t.setAttribute('aria-selected',on);t.tabIndex=on?0:-1;if(on&&focus)t.focus()});
    panels.forEach(function(p){p.inert=p.getAttribute('data-panel')!==name});
  }
  tabs.forEach(function(t,i){
    t.addEventListener('click',function(){selectTab(t.getAttribute('data-tab'))});
    t.addEventListener('keydown',function(e){
      var k=e.key,n=k==='ArrowRight'?i+1:k==='ArrowLeft'?i-1:k==='Home'?0:k==='End'?tabs.length-1:null;
      if(n===null)return;e.preventDefault();n=(n+tabs.length)%tabs.length;selectTab(tabs[n].getAttribute('data-tab'),true);
    });
  });
  [].slice.call(root.querySelectorAll('.hv-sw-btn')).forEach(function(b){
    b.addEventListener('click',function(){
      var on=b.getAttribute('aria-checked')!=='true';b.setAttribute('aria-checked',on);
      if(b.hasAttribute('data-hv-freeze'))b.closest('.hv-panel').classList.toggle('is-frozen',on);
    });
  });
  selectTab('overview');

  function setState(s){
    root.setAttribute('data-state',s);
    var live=s==='clear';
    stage.inert=!live;
    if(live)stage.removeAttribute('aria-hidden');else{stage.setAttribute('aria-hidden','true');selectTab('overview')}
  }
  function swapControls(toClear){
    var hadFocus=document.activeElement===go||document.activeElement===back;
    go.hidden=toClear;back.hidden=!toClear;
    q.textContent=toClear?'Better, isn’t it?':'Too complicated?';
    if(hadFocus)(toClear?back:go).focus();
  }
  /* stop the floating where it is, then ease each part back to rest */
  function freeze(){
    flts.forEach(function(el){var t=getComputedStyle(el).transform;el.style.transform=t==='none'?'':t});
    root.classList.add('hv-frozen');
    void root.offsetWidth;
    flts.forEach(function(el){el.style.transform=''});
  }
  function crossfade(fn){stage.classList.add('hv-fade');setTimeout(function(){fn();stage.classList.remove('hv-fade')},230)}

  function simplify(){
    if(busy||root.getAttribute('data-state')!=='chaos')return;
    busy=true;go.setAttribute('aria-disabled','true');
    if(calmQ.matches){crossfade(function(){root.classList.add('hv-frozen');setState('clear');swapControls(true);go.removeAttribute('aria-disabled');busy=false});return}
    freeze();setState('simplifying');kick();
    setTimeout(function(){setState('clear');swapControls(true);go.removeAttribute('aria-disabled');busy=false},DURATION);
  }
  function replay(){
    if(busy||root.getAttribute('data-state')!=='clear')return;
    busy=true;
    if(calmQ.matches){crossfade(function(){setState('chaos');swapControls(false);busy=false});return}
    setState('chaos');swapControls(false);
    setTimeout(function(){root.classList.remove('hv-frozen');busy=false},DURATION);
  }
  go.addEventListener('click',simplify);
  back.addEventListener('click',replay);

  /* ---- cursor: gentle depth across the stage, plus parts that scatter when the pointer brushes past them.
     Fine pointers only, chaos state only. Leaving keeps the last position. ---- */
  var raf=0,nx=0,ny=0,lx=null,ly=null,loop=0;
  var R=28,MAXD=26,MAXR=55;
  function step(){
    loop=0;
    var calm=root.getAttribute('data-state')!=='chaos',K=calm?.12:.014,D=calm?.72:.92,KR=calm?.12:.016,DR=calm?.72:.92,moving=false;
    parts.forEach(function(p){
      p.vx=(p.vx-p.x*K)*D;p.vy=(p.vy-p.y*K)*D;p.vr=(p.vr-p.r*KR)*DR;
      p.x=Math.max(-MAXD,Math.min(MAXD,p.x+p.vx));p.y=Math.max(-MAXD,Math.min(MAXD,p.y+p.vy));p.r=Math.max(-MAXR,Math.min(MAXR,p.r+p.vr));
      if(Math.abs(p.x)+Math.abs(p.y)+Math.abs(p.vx)+Math.abs(p.vy)>.02||Math.abs(p.r)+Math.abs(p.vr)>.05)moving=true;
      else{p.x=p.y=p.r=p.vx=p.vy=p.vr=0}
      p.par.style.transform=(p.x||p.y||p.r)?'translate('+p.x.toFixed(2)+'cqw,'+p.y.toFixed(2)+'cqw) rotate('+p.r.toFixed(2)+'deg)':'';
    });
    links.forEach(drawLine);
    if(moving)loop=requestAnimationFrame(step);
  }
  function kick(){if(!loop)loop=requestAnimationFrame(step)}
  root.addEventListener('pointermove',function(e){
    if(!fineQ.matches||calmQ.matches||e.pointerType!=='mouse')return;
    var r=stage.getBoundingClientRect();
    var ux=(e.clientX-r.left)/r.width*100,uy=(e.clientY-r.top)/r.height*100;
    nx=Math.max(-1,Math.min(1,(ux/100-.5)*2));ny=Math.max(-1,Math.min(1,(uy/100-.5)*2));
    if(!raf)raf=requestAnimationFrame(function(){raf=0;stage.style.setProperty('--px',nx.toFixed(3));stage.style.setProperty('--py',ny.toFixed(3))});
    var pvx=lx===null?0:ux-lx,pvy=ly===null?0:uy-ly;lx=ux;ly=uy;
    if(root.getAttribute('data-state')!=='chaos')return;
    var sp=Math.min(8,Math.sqrt(pvx*pvx+pvy*pvy)),hit=false;
    parts.forEach(function(p){
      var dx=p.bx+p.x-ux,dy=p.by+p.y-uy,d=Math.sqrt(dx*dx+dy*dy);
      if(d>=R)return;
      var f=1-d/R;f*=f;
      var a=Math.atan2(dy,dx)+(Math.random()-.5)*1.6,push=f*(.6+sp*.32)*p.m;
      p.vx+=Math.cos(a)*push+pvx*f*.22*p.m;p.vy+=Math.sin(a)*push+pvy*f*.22*p.m;
      p.vr+=p.spin*f*(1+sp*.75)*(.6+Math.random()*.8);hit=true;
    });
    if(hit)kick();
  });
  root.addEventListener('pointerleave',function(){lx=ly=null});

  /* ---- pause the float loop while the hero is off screen ---- */
  if('IntersectionObserver' in window){
    new IntersectionObserver(function(es){root.classList.toggle('hv-off',!es[0].isIntersecting)}).observe(stage);
  }
})();
