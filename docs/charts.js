(() => {
'use strict';
const colors = {up:'#ff576f',down:'#27ce9c',muted:'#9b9ba9',grid:'#24242c',main:'#e3e1ed',
  gold:'#efbb70',ice:'#81b3ff',lilac:'#b79bff'};
const sessionName={night:'夜盘',pre:'盘前',regular:'盘中',post:'盘后',day:'盘中',market:'盘中',normal:'盘中',cash:'盘中'};
const providers={cnbc:'CNBC · 估算',sina:'新浪 · 估算',rh:'Robinhood · 估算',em:'东方财富',tx:'腾讯财经 · 差额'};
const shade={night:'#151421',pre:'#201a14',regular:'#0d0d11',post:'#121927'};
const clamp=(x,lo,hi)=>Math.max(lo,Math.min(hi,x));
const compact=v=>v>=1e8?(v/1e8).toFixed(2)+'亿':v>=1e4?(v/1e4).toFixed(1)+'万':Math.round(v).toLocaleString('zh-CN');
const bj=t=>new Date((t+28800)*1000).toISOString().slice(0,16).replace('T',' ');
const sign=v=>v>0?colors.up:v<0?colors.down:colors.muted;
function nearest(arr,t) {
  let lo=0,hi=arr.length-1;
  while(lo<hi){const p=(lo+hi)>>1;if(arr[p][0]<t)lo=p+1;else hi=p;}
  return lo>0 && t-arr[lo-1][0]<arr[lo][0]-t?lo-1:lo;
}
window.FrontierChart = (canvas,{data,per,series,mode,event,at,money})=>{
  const ctx=canvas.getContext('2d'), root=canvas.parentElement;
  const price = v=>money(v,v>0&&v<10?3:2);
  const info=root.querySelector('#inspect'),legend=root.querySelector('#legend'),note=root.querySelector('#markerText');
  const line=per==='line', intraday=['5m','15m'].includes(per);
  const raw=line?data.line:series.bars;
  const amounts=line?(data.amount||[]):[];
  const amountMap=new Map(amounts.map(b=>[Math.floor(b[0]/60),b]));
  const sub=line?'amount':mode;
  let cursor=null, windowSize=0,offset=0,drawRequest=0,scale;
  const eventTime=event?.published||0;
  const index=eventTime?raw.findIndex(b=>line?b[0]>=eventTime:b[0]<=eventTime && b[15]>eventTime):-1;
  const isAfter=eventTime>(line?raw.at(-1)[0]:raw.at(-1)[15]);
  const isBefore=eventTime<raw[0][0];
  const markerMessage=!event?'':isAfter?'新闻发布晚于最后一笔行情，尚无发布后数据。':isBefore?'新闻早于本周期的图表范围。':
    event.dateOnly?'仅有来源日期，未标注具体时刻。':index<0?'新闻处于相邻交易时段之间，虚线标示相邻位置。':'虚线为新闻发布时间对应的位置。';
  note.textContent=markerMessage;note.hidden=!markerMessage;
  const schedule=()=>{if(!drawRequest)drawRequest=requestAnimationFrame(()=>{drawRequest=0;draw();});};
  function draw(){
    if(!canvas.isConnected)return;
    const w=canvas.clientWidth,h=canvas.clientHeight,dpr=clamp(window.devicePixelRatio||1,1,3);
    if(w<80||h<80)return;
    const targetWidth=Math.round(w*dpr),targetHeight=Math.round(h*dpr);
    if(canvas.width!==targetWidth || canvas.height!==targetHeight){canvas.width=targetWidth;canvas.height=targetHeight;}
    ctx.setTransform(dpr,0,0,dpr,0,0);ctx.clearRect(0,0,w,h);
    ctx.font=(w<450?'10px':'11px')+' "Segoe UI",sans-serif';ctx.textBaseline='middle';
    const L=5,R=w-(w<450?52:65),T=24,B=Math.round(h*.65),S=B+35,E=h-15;
    if(!windowSize){
      windowSize=line?raw.length:Math.min(raw.length,clamp(Math.floor((R-L)/6.5),44,117));
      if(!line&&index>=0)offset=clamp(raw.length-index-Math.floor(windowSize/2),0,raw.length-windowSize);
    }
    const start=raw.length-offset-windowSize;
    const bars=raw.slice(start,start+windowSize),n=bars.length;
    const from=line?Math.min(bars[0][0],amounts[0]?.[0]||Infinity):bars[0][0];
    const to=line?Math.max(bars.at(-1)[0],amounts.at(-1)?.[0]||0):bars.at(-1)[15];
    const step=(R-L)/n;
    const timeX=t=>L+(t-from)/Math.max(1,to-from)*(R-L);
    const x=i=>line?timeX(bars[i][0]):L+(i+.5)*step;
    const range=line?bars.map(b=>b[1]):bars.flatMap(b=>[b[2],b[3],b[6],b[7]]).filter(Number.isFinite);
    let min=Math.min(...range),max=Math.max(...range);
    const pad=Math.max((max-min)*.07,.0005*Math.abs(max),.0001);
    min-=pad;max+=pad;
    const y=v=>B-(v-min)/(max-min)*(B-T);
    const stroke=(x1,y1,x2,y2,c,wide=1)=>{
      ctx.beginPath();ctx.strokeStyle=c;ctx.lineWidth=wide;ctx.moveTo(x1,y1);ctx.lineTo(x2,y2);ctx.stroke();
    };
    const text=(v,x0,y0,c=colors.muted,align='left')=>{
      ctx.fillStyle=c;ctx.textAlign=align;ctx.fillText(v,x0,y0);
    };
    const path=(field,fn,c,wide=1.25)=>{
      ctx.beginPath();ctx.lineWidth=wide;ctx.strokeStyle=c;let begun=false;
      bars.forEach((bar,i)=>{
        if(!Number.isFinite(bar[field])){begun=false;return;}
        if(!begun){ctx.moveTo(x(i),fn(bar[field]));begun=true;}
        else ctx.lineTo(x(i),fn(bar[field]));
      });
      ctx.stroke();
    };
    if(line){
      for(let i=0;i<n;){
        let end=i+1;
        while(end<n && bars[end][2]===bars[i][2])end++;
        const a=i?x(i):L,z=end<n?x(end):R;
        ctx.fillStyle=shade[bars[i][2]]||shade.regular;
        ctx.fillRect(a,T-22,z-a,B-T+22);
        if(z-a>30)text(sessionName[bars[i][2]]||'',(a+z)/2,T-11,colors.muted,'center');
        i=end;
      }
    }else text(intraday?'北京时间':'交易所交易日',L,T-10);
    for(let j=0;j<=4;j++){
      const val=min+(max-min)*j/4;stroke(L,y(val),R,y(val),colors.grid);
      text(money(val,max<20?3:2),w-2,y(val),colors.muted,'right');
    }
    const crossDay=(line||intraday)&&bj(bars[0][0]).slice(0,10)!==bj(bars.at(-1)[0]).slice(0,10);
    const count=Math.min(n,crossDay?(w<450?3:Math.min(6,Math.floor((R-L)/110)+1)):(w<450?4:6));
    for(let j=0;j<count;j++){
      const i=line?nearest(bars,from+(to-from)*j/(count-1||1)):Math.round((n-1)*j/(count-1||1)),b=bars[i];
      const time=crossDay?bj(line?from+(to-from)*j/(count-1||1):b[0]).slice(5):(line||intraday?bj(b[0]).slice(11):b[16].slice(5));
      text(time,j===0?L:j===count-1?R:line?L+(R-L)*j/(count-1||1):x(i),B+15,colors.muted,j===0?'left':j===count-1?'right':'center');
    }
    if(line){
      const color=sign(bars.at(-1)[1]-bars[0][1]);path(1,y,color,1.5);
      const gradient=ctx.createLinearGradient(0,T,0,B);
      gradient.addColorStop(0,color+'38');gradient.addColorStop(1,color+'02');
      ctx.lineTo(x(n-1),B);ctx.lineTo(x(0),B);ctx.closePath();ctx.fillStyle=gradient;ctx.fill();
    }else{
      const width=Math.max(1.2,Math.min(13,step*.66));
      bars.forEach((b,i)=>{
        const col=sign(b[4]-b[1]);stroke(x(i),y(b[2]),x(i),y(b[3]),col,1);
        ctx.fillStyle=col;ctx.fillRect(x(i)-width/2,y(Math.max(b[1],b[4])),width,Math.max(1,Math.abs(y(b[4])-y(b[1]))));
      });
      path(6,y,colors.gold);path(7,y,colors.ice);
    }
    const axes=sub==='macd'?[8,9,10]:sub==='kdj'?[11,12,13]:[5];
    const seriesVals=(line?amounts.map(b=>b[1]):bars.flatMap(b=>axes.map(f=>b[f]))).filter(Number.isFinite);
    let low=Math.min(0,...seriesVals),high=Math.max(sub==='kdj'?100:0,...seriesVals);
    if(high===low)high=low+1;
    const yy=v=>E-(v-low)/Math.max(.000001,high-low)*(E-S);
    [low,(high+low)/2,high].forEach(v=>{
      stroke(L,yy(v),R,yy(v),colors.grid);
      if(seriesVals.length)text(line||sub==='volume'?compact(v):money(v,2),w-2,yy(v),colors.muted,'right');
    });
    if(line){
      const width=Math.max(.72,Math.min(4,60*(R-L)/(to-from)*.82));
      const priceAt=new Map(bars.map((b,i)=>[Math.floor(b[0]/60),i]));
      if(!seriesVals.length)text('本时段未收录分钟成交额',(L+R)/2,(S+E)/2,colors.muted,'center');
      amounts.forEach(row=>{
        const i=priceAt.get(Math.floor(row[0]/60));
        ctx.fillStyle=i>0?sign(bars[i][1]-bars[i-1][1]):colors.ice;
        ctx.fillRect(timeX(row[0])-width/2,yy(row[1]),width,Math.max(1,E-yy(row[1])));
      });
    }else{
      if(sub!=='kdj')bars.forEach((b,i)=>{
        const v=b[sub==='macd'?10:5];
        if(!Number.isFinite(v))return;
        ctx.fillStyle=sign(sub==='macd'?v:b[4]-b[1]);
        ctx.fillRect(x(i)-step*.32,Math.min(yy(0),yy(v)),Math.max(1,step*.64),Math.max(1,Math.abs(yy(v)-yy(0))));
      });
      if(sub!=='volume') {
        path(axes[0],yy,colors.gold);path(axes[1],yy,colors.ice);
        if(sub==='kdj')path(13,yy,colors.lilac);
      }
    }
    if(eventTime&&!event.dateOnly&&eventTime>=from&&eventTime<=to){
      let pos=line?timeX(eventTime):index>=start&&index<start+n?x(index-start):null;
      if(!line&&index<0){const next=bars.findIndex(b=>b[0]>eventTime);if(next>0)pos=x(next)-step/2;}
      if(pos!==null){
        ctx.setLineDash([5,4]);stroke(pos,T,pos,E,colors.gold,1.4);ctx.setLineDash([]);
        const tag='发布 '+at(eventTime);
        const tw=ctx.measureText(tag).width+12,px=clamp(pos-tw/2,L,R-tw);
        ctx.fillStyle='#3a2c1c';ctx.fillRect(px,T+4,tw,19);text(tag,px+6,T+14,colors.gold);
      }
    }
    const i=cursor===null?n-1:clamp(cursor,0,n-1),b=bars[i];
    if(cursor!==null){
      const price=b[line?1:4];
      ctx.setLineDash([3,3]);stroke(x(i),T,x(i),E,'#afb0bd');stroke(L,y(price),R,y(price),'#868393');ctx.setLineDash([]);
      ctx.fillStyle=colors.main;ctx.beginPath();ctx.arc(x(i),y(price),3.3,0,Math.PI*2);ctx.fill();
    }
    if(line){
      const item=amountMap.get(Math.floor(b[0]/60));
      info.textContent=at(b[0])+' '+(sessionName[b[2]]||'')+' '+money(b[1],3);
      legend.textContent='分钟成交额　'+(item?compact(item[1])+' '+data.currency+' · '+providers[item[3]]:'无对应记录');
    }else{
      const date=intraday?at(b[0])+'–'+bj(b[15]).slice(11):b[16];
      info.textContent=date+'　开 '+price(b[1])+'　高 '+price(b[2])+'　低 '+price(b[3])+'　收 '+price(b[4]);
      const fields=sub==='kdj'?['K','D','J']:sub==='macd'?['DIF','DEA','MACD 柱']:['成交量'];
      legend.textContent=fields.map((f,j)=>f+' '+(sub==='volume'?(Number.isFinite(b[5])?compact(b[5]):'—'):money(b[axes[j]],sub==='kdj'?2:3))).join('　');
    }
    scale={n,L,R,from,to,step,bars};
  }
  function locate(ev){
    if(!scale)return;
    const rect=canvas.getBoundingClientRect();
    const v=clamp((ev.clientX-rect.left-scale.L)/(scale.R-scale.L),0,1);
    cursor=line?nearest(scale.bars,scale.from+v*(scale.to-scale.from)):clamp(Math.floor(v*scale.n),0,scale.n-1);
    schedule();
  }
  const events=new AbortController();
  const listen=(name,fn)=>canvas.addEventListener(name,fn,{signal:events.signal});
  listen('pointermove',locate);listen('pointerdown',locate);
  listen('pointerleave',ev=>{if(ev.pointerType==='mouse'){cursor=null;schedule();}});
  listen('keydown',ev=>{
    if(!['ArrowRight','ArrowLeft','Home','End','Escape'].includes(ev.key))return;
    ev.preventDefault();
    const change=ev.key==='ArrowRight'?1:-1;
    cursor=ev.key==='Escape'?null:ev.key==='Home'?0:ev.key==='End'?windowSize-1:clamp((cursor??windowSize-1)+change,0,windowSize-1);
    schedule();
  });
  const observer=new ResizeObserver(schedule);observer.observe(canvas);draw();
  return ()=>{events.abort();observer.disconnect();cancelAnimationFrame(drawRequest);};
};
})();
