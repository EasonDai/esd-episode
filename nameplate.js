// Compare metrics instead of prompting for access to the local font list.
(()=>{
  const ctx=document.createElement('canvas').getContext('2d');
  if(ctx){
    const width=tail=>{
      ctx.font='500 92px Futura,"Futura Medium",'+tail;
      return ctx.measureText('ESD_Episode EasonDai').width;
    };
    if(Math.abs(width('monospace')-width('serif'))>.1)
      document.documentElement.setAttribute('data-name-art','');
  }
  window.episodeName=(el,copy)=>{
    const i=copy.indexOf('EasonDai');
    if(i<0){el.textContent=copy;return}
    const mark=document.createElement('strong');
    mark.className='name-ink dai';mark.textContent='EasonDai';
    el.replaceChildren(copy.slice(0,i),mark,copy.slice(i+8));
  };
})();
