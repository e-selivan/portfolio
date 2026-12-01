/* "How I work" section.
   Each illustration resolves while the pointer is over its principle, while its illustration has
   keyboard focus, or after a tap on touch screens (tap again to return). It returns when you leave. */
(function(){
  var cards=[].slice.call(document.querySelectorAll('[data-hw]'));if(!cards.length)return;
  var touch=matchMedia('(hover: none)');
  /* a spinning part (data-spin) stops where it is and eases back, instead of jumping, when it is switched off */
  function settleSpin(card){
    [].forEach.call(card.querySelectorAll('[data-spin]'),function(el){
      var tr=getComputedStyle(el).transform;if(!tr||tr==='none')return;
      el.style.transition='none';el.style.transform=tr;el.style.animation='none';
      void el.getBoundingClientRect();
      el.style.transition='';el.style.transform='';
      setTimeout(function(){el.style.animation=''},50);
    });
  }
  function set(card,on){
    if(!on&&card.classList.contains('is-on'))settleSpin(card);
    card.classList.toggle('is-on',on);
    var b=card.querySelector('.hw-fig');if(b)b.setAttribute('aria-pressed',on);
  }
  cards.forEach(function(card){
    var fig=card.querySelector('.hw-fig');
    card.addEventListener('pointerenter',function(e){if(e.pointerType==='mouse')set(card,true)});
    card.addEventListener('pointerleave',function(e){if(e.pointerType==='mouse'&&document.activeElement!==fig)set(card,false)});
    fig.addEventListener('focus',function(){if(fig.matches(':focus-visible'))set(card,true)});
    fig.addEventListener('blur',function(){if(!card.matches(':hover'))set(card,false)});
    /* tap (touch) or Enter/Space (keyboard) toggles */
    fig.addEventListener('click',function(e){
      if(e.detail===0||touch.matches){set(card,!card.classList.contains('is-on'))}
    });
  });
})();
