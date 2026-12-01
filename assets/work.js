/* Work carousel.
   - Endless: the projects are cloned once on each side; whenever the carousel rests on a clone it is
     swapped, invisibly, for the original, so you can keep turning in either direction.
   - The track is moved with a transform (no native scrolling), so every movement is eased and the
     centred project always lands exactly in the middle of the screen.
   - Input: drag (mouse + touch), horizontal trackpad/wheel, arrow keys, and the cursor itself:
     over the centred cover it shows a blinking eye (click opens the case study); over a side cover it shows an
     arrow moving in the direction the carousel will turn (click brings that project to the centre).
   - The viewer stands inside a flattened half-oval: the centred project is furthest away and the side
     projects curve towards you.
   - The first time the section scrolls into view, it starts on the last project and turns to the first. */
(function(){
  var wc=document.querySelector('[data-work-carousel]');if(!wc)return;
  var track=wc.querySelector('.wc-track'),orig=[].slice.call(track.querySelectorAll('.proj'));if(!orig.length)return;
  var digs=[].slice.call(document.querySelectorAll('.wc-dig span')),live=document.querySelector('.wc-live');
  var calm=matchMedia('(prefers-reduced-motion: reduce)'),fine=matchMedia('(hover: hover) and (pointer: fine)');
  var N=orig.length;

  /* clones: one full set before and one after (decorative, not focusable) */
  function cloneSet(){return orig.map(function(c){var k=c.cloneNode(true);k.classList.add('wc-clone');k.setAttribute('aria-hidden','true');k.tabIndex=-1;return k})}
  var before=cloneSet(),after=cloneSet();
  before.forEach(function(k){track.insertBefore(k,orig[0])});
  after.forEach(function(k){track.appendChild(k)});
  var cards=before.concat(orig,after);
  cards.forEach(function(c){c.draggable=false;[].forEach.call(c.querySelectorAll('img'),function(im){im.draggable=false;im.loading='eager'})});

  var pos=0,active=-1,raf=0,animating=false,onFrame=null,touched=false;
  var clamp=function(v,a,b){return Math.max(a,Math.min(b,v))};
  var easeInOut=function(t){return t<.5?4*t*t*t:1-Math.pow(-2*t+2,3)/2};
  var easeOut=function(t){return 1-Math.pow(1-t,3)};
  var real=function(k){return((k%N)+N)%N};

  /* layout is measured once (and on resize): the centre of the screen and each card's centre on the flat track */
  var mid=0,centers=[],step=1;
  function measure(){
    mid=document.documentElement.clientWidth/2-wc.getBoundingClientRect().left;
    centers=cards.map(function(c){return c.offsetLeft+c.offsetWidth/2});
    step=Math.max(1,centers[1]-centers[0]);
    var v=cards[0].querySelector('.vis');
    wc.style.perspective=Math.round(step*2.6)+'px';
    if(v)wc.style.perspectiveOrigin='50% '+Math.round(v.offsetTop+v.offsetHeight/2+4)+'px';
  }
  /* translateX that puts card k in the exact middle of the visible screen */
  function xFor(k){return mid-centers[k]}

  /* the half-oval: a card d projects away from the centre sits at angle d*ANGLE on an ellipse that is
     RX wide and RZ deep (RZ < RX makes it flatter than a circle). We look from the centre of the oval,
     so side cards come towards us and turn to face the middle. */
  var ANGLE=32*Math.PI/180,RX=1.8,RZ=.62;
  function place(){
    for(var k=0;k<cards.length;k++){
      var c=cards[k],lin=centers[k]+pos-mid,d=lin/step,th=d*ANGLE,ad=Math.abs(d);
      /* behind the drum: invisible (but still focusable, so keyboard focus is never lost) */
      if(Math.abs(th)>Math.PI*.42){if(c._far!==1){c._far=1;c.style.opacity='0';c.style.pointerEvents='none'}continue}
      if(c._far!==0){c._far=0;c.style.opacity='';c.style.pointerEvents=''}
      var x=RX*step*Math.sin(th),z=RZ*RX*step*(1-Math.cos(th));
      c.style.transform='translate3d('+(x-lin).toFixed(2)+'px,0,'+z.toFixed(2)+'px) rotateY('+(-th*180/Math.PI).toFixed(3)+'deg)';
      c.style.setProperty('--ad',ad.toFixed(3));
    }
  }
  function nearest(x){var best=0,bd=Infinity;cards.forEach(function(c,k){var d=Math.abs(xFor(k)-x);if(d<bd){bd=d;best=k}});return best}
  /* the copy of project r that is closest to where we are */
  function nearestCopy(r){var best=r+N;[r,r+N,r+2*N].forEach(function(k){if(Math.abs(k-active)<Math.abs(best-active))best=k});return best}
  /* if we are on a clone, jump to the same spot on the original set (looks identical). Returns the shift. */
  function wrap(){
    var k=nearest(pos);if(k>=N&&k<2*N)return 0;
    var to=k<N?k+N:k-N,shift=xFor(to)-xFor(k);pos+=shift;render();return shift;
  }

  function render(){track.style.transform='translate3d('+pos.toFixed(2)+'px,0,0)';place();setActive(nearest(pos));if(onFrame)onFrame()}
  function stop(){cancelAnimationFrame(raf);animating=false;wc.classList.remove('is-moving')}
  function tween(to,dur,ease,done){
    stop();
    var finish=function(){animating=false;wc.classList.remove('is-moving');wrap();if(onFrame)onFrame();if(done)done()};
    if(calm.matches||dur<=0||Math.abs(to-pos)<.5){pos=to;render();finish();return}
    var from=pos,t0=performance.now();animating=true;wc.classList.add('is-moving');
    (function step(now){
      var t=clamp((now-t0)/dur,0,1);pos=from+(to-from)*ease(t);render();
      if(t<1)raf=requestAnimationFrame(step);else finish();
    })(t0);
  }
  /* keys / clicks: slow, smooth ease-in-out */
  function go(k){tween(xFor(clamp(k,0,cards.length-1)),1100,easeInOut)}
  /* after a drag or swipe: carry the hand's speed into the landing so there is no jump */
  function settle(v){
    var proj=pos+v*260,k=nearest(proj);
    if(Math.abs(v)>.3&&k===active)k=active+(v<0?1:-1);
    k=clamp(k,0,cards.length-1);
    var to=xFor(k),dist=Math.abs(to-pos);
    if(dist<.5){tween(to,0);return}
    var sameDir=v!==0&&(to-pos)*v>0,dur=sameDir?clamp(3*dist/Math.abs(v),450,1200):800;
    tween(to,dur,sameDir?easeOut:easeInOut);
  }

  function setActive(k){
    if(k===active)return;active=k;
    cards.forEach(function(c,j){c.classList.toggle('is-active',j===k)});
    var r=real(k),n=String(r+1).padStart(2,'0');
    digs.forEach(function(s,j){s.style.transform='translateY(-'+(+n[j])+'em)'});
    var t=orig[r].querySelector('h3');if(live&&t)live.textContent='Project '+(r+1)+' of '+N+': '+t.textContent.trim();
  }
  function interact(){touched=true}

  /* keyboard: arrows move between projects (endlessly), Enter opens (native link). Only originals take focus. */
  track.addEventListener('keydown',function(e){
    if(e.key!=='ArrowRight'&&e.key!=='ArrowLeft')return;
    e.preventDefault();interact();
    var k=active+(e.key==='ArrowRight'?1:-1);orig[real(k)].focus({preventScroll:true});go(k);
  });
  orig.forEach(function(c,r){c.addEventListener('focus',function(){if(real(active)!==r&&!down){interact();go(nearestCopy(r))}})});

  /* drag (mouse + touch). Vertical swipes on touch still scroll the page (touch-action: pan-y). */
  var down=false,dragging=false,sx=0,sy=0,sp=0,moved=0,v=0,lx=0,lt=0,pid=null;
  track.addEventListener('pointerdown',function(e){
    if(e.button!==0||!e.isPrimary)return;
    down=true;dragging=false;moved=0;sx=lx=e.clientX;sy=e.clientY;lt=performance.now();v=0;pid=e.pointerId;
  });
  track.addEventListener('pointermove',function(e){
    if(!down||e.pointerId!==pid)return;
    var dx=e.clientX-sx,dy=e.clientY-sy;
    if(!dragging){
      if(Math.abs(dx)<6)return;
      if(Math.abs(dy)>Math.abs(dx)){down=false;return}
      interact();dragging=true;stop();sp=pos;sx=e.clientX;dx=0;wc.classList.add('is-dragging');
      try{track.setPointerCapture(e.pointerId)}catch(_){}
    }
    moved=Math.max(moved,Math.abs(dx)+6);
    pos=sp+dx;render();sp+=wrap();
    var now=performance.now(),dt=Math.max(1,now-lt),inst=(e.clientX-lx)/dt;v=v*.6+inst*.4;lx=e.clientX;lt=now;
  });
  function release(e){
    if(!down||(e&&e.pointerId!==pid))return;down=false;
    if(!dragging)return;dragging=false;
    setTimeout(function(){wc.classList.remove('is-dragging')},0);
    if(performance.now()-lt>90)v=0;
    settle(v);
  }
  track.addEventListener('pointerup',release);
  track.addEventListener('pointercancel',release);
  track.addEventListener('click',function(e){if(moved>6){e.preventDefault();e.stopPropagation();moved=0}},true);

  /* horizontal trackpad / wheel. Vertical wheel is left alone so the page scrolls normally. */
  var idle=0,lastD=0,wv=0,wt=0;
  wc.addEventListener('wheel',function(e){
    var d=e.deltaMode===1?e.deltaX*16:e.deltaX;
    if(Math.abs(d)<=Math.abs(e.deltaY))return;
    e.preventDefault();interact();
    /* ignore the fading momentum tail once we have started landing */
    if(animating&&Math.abs(d)<=Math.abs(lastD)+1){lastD=d;return}
    lastD=d;stop();
    var now=performance.now();wv=wv*.5+(-d/Math.max(8,now-wt))*.5;wt=now;
    pos-=d;render();wrap();
    clearTimeout(idle);idle=setTimeout(function(){settle(clamp(wv,-2,2));wv=0},120);
  },{passive:false});

  /* clicking a side cover brings it to the centre first; clicking empty space turns one step towards that side */
  cards.forEach(function(c,k){c.addEventListener('click',function(e){if(k!==active){e.preventDefault();interact();go(k)}})});
  wc.addEventListener('click',function(e){
    if(e.defaultPrevented||(e.target.closest&&e.target.closest('.proj')))return;
    interact();go(active+(e.clientX<document.documentElement.clientWidth/2?-1:1));
  });

  /* the cursor is the navigation (fine pointers) */
  if(fine.matches){
    var cur=document.createElement('div');cur.className='wc-cursor';cur.setAttribute('aria-hidden','true');
    cur.innerHTML='<span class="wc-cur-e"><svg viewBox="0 0 40 40" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><g class="lid"><path d="M4 20c4.5-7 9.8-10.5 16-10.5S31.5 13 36 20c-4.5 7-9.8 10.5-16 10.5S8.5 27 4 20z"/><g class="pupil"><circle cx="20" cy="20" r="5.2" fill="currentColor" stroke="none"/></g></g></svg></span>'+
      '<span class="wc-cur-a"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="M4 12h15M13 6l6 6-6 6"/></svg></span>';
    document.body.appendChild(cur);
    var cx=0,cy=0,craf=0,mode='';
    var setMode=function(m){if(m===mode)return;mode=m;cur.className='wc-cursor'+(m?' on is-'+m:'')};
    /* always the eye (on the centred project) or an arrow (anywhere else, pointing the way it will turn) */
    var update=function(el){
      var card=el&&el.closest&&el.closest('.proj');
      if(dragging){setMode(v<0?'next':v>0?'prev':mode||'next');return}
      /* the eye only once a project has landed in the centre, never while one slides past the pointer */
      if(card&&card===cards[active]&&!animating){setMode('view');return}
      if(card&&card===cards[active]){setMode(mode==='view'?'view':cx<document.documentElement.clientWidth/2?'prev':'next');return}
      setMode(card&&wc.contains(card)?(cards.indexOf(card)<active?'prev':'next'):(cx<document.documentElement.clientWidth/2?'prev':'next'));
    };
    /* the carousel can turn under a still pointer (click, keys, intro): re-check what is under it every frame */
    onFrame=function(){if(mode&&!dragging)update(document.elementFromPoint(cx,cy))};
    wc.addEventListener('pointermove',function(e){
      cx=e.clientX;cy=e.clientY;update(dragging?null:e.target);
      if(!craf)craf=requestAnimationFrame(function(){craf=0;cur.style.transform='translate('+cx+'px,'+cy+'px)'});
    });
    wc.addEventListener('pointerleave',function(){setMode('')});
    addEventListener('hashchange',function(){setMode('')});
  }

  /* start: on the last project (the copy just left of the first), unless motion is reduced.
     Keep the centred one centred on resize / when returning from a case study. */
  var intro=!calm.matches&&'IntersectionObserver' in window;
  measure();pos=xFor(intro?N-1:N);render();
  var rz=0;function recentre(){if(!wc.offsetParent)return;stop();measure();pos=xFor(active<0?N:active);render()}
  addEventListener('resize',function(){cancelAnimationFrame(rz);rz=requestAnimationFrame(recentre)});
  addEventListener('hashchange',function(){requestAnimationFrame(recentre);setTimeout(recentre,80)});
  if(document.fonts&&document.fonts.ready)document.fonts.ready.then(recentre);

  /* intro: the first time the carousel comes into view it turns from the last project to the first
     (Telefónica), which then stays in focus. */
  if(intro){
    var io=new IntersectionObserver(function(es){
      if(!es[0].isIntersecting)return;io.disconnect();
      setTimeout(function(){if(!touched&&wc.offsetParent)tween(xFor(N),1500,easeInOut)},300);
    },{threshold:.55});
    io.observe(wc);
  }
})();
