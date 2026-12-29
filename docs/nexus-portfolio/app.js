const $ = id => document.getElementById(id);
const START_CASH = 1000;
const assets = [
 {symbol:'NVDA',name:'NVIDIA',sector:'Semiconductors',initial:'N'},
 {symbol:'MSFT',name:'Microsoft',sector:'Software & Cloud',initial:'M'},
 {symbol:'AAPL',name:'Apple',sector:'Consumer Technology',initial:'A'},
 {symbol:'GOOGL',name:'Alphabet',sector:'Internet & AI',initial:'G'},
 {symbol:'AMZN',name:'Amazon',sector:'Cloud & Commerce',initial:'a'},
 {symbol:'BRK.B',name:'Berkshire Hathaway',sector:'Financials',initial:'B'},
 {symbol:'VOO',name:'Vanguard S&P 500 ETF',sector:'Index ETF',initial:'V'}
];
const prices = {};
const firstSeen = {};
let socket = null;
let heartbeat = null;
let portfolio = loadPortfolio();

function freshPortfolio(){return {cash:START_CASH,positions:{},transactions:[],history:[]};}
function loadPortfolio(){try{return JSON.parse(localStorage.getItem('nexus-paper-portfolio'))||freshPortfolio();}catch(e){return freshPortfolio();}}
function save(){localStorage.setItem('nexus-paper-portfolio',JSON.stringify(portfolio));}
function money(n){return new Intl.NumberFormat('en-US',{style:'currency',currency:'USD'}).format(Number(n)||0);}
function signed(n){return (n>=0?'+':'')+money(n);}
function pct(n){return (n>=0?'+':'')+n.toFixed(2)+'%';}
function toast(message){const el=$('toast');el.textContent=message;el.classList.add('show');clearTimeout(toast.timer);toast.timer=setTimeout(()=>el.classList.remove('show'),3200);}
function status(message,ok){$('connectionText').textContent=message;$('marketDot').style.background=ok?'#39d6a0':'#d6a34b';$('marketDot').style.boxShadow=ok?'0 0 10px #39d6a077':'none';}

function connectQuotes(key){
 disconnectQuotes(false);
 try{socket=new WebSocket('wss://ws.twelvedata.com/v1/quotes/price?apikey='+encodeURIComponent(key));}
 catch(e){status('Falha ao abrir conexão',false);toast('Não foi possível iniciar o WebSocket.');return;}
 status('Conectando à Twelve Data...',false);
 socket.onopen=()=>{
  status('Conectado ao provedor',true);
  $('feedLabel').textContent='CONECTANDO AOS SÍMBOLOS';
  socket.send(JSON.stringify({action:'subscribe',params:{symbols:assets.map(a=>a.symbol).join(',')}}));
  heartbeat=setInterval(()=>{if(socket&&socket.readyState===WebSocket.OPEN)socket.send(JSON.stringify({action:'heartbeat'}));},10000);
 };
 socket.onmessage=event=>{
  let data;try{data=JSON.parse(event.data);}catch(e){return;}
  if(data.event==='price'&&data.symbol&&data.price!==undefined){
   const price=Number(data.price);if(!Number.isFinite(price))return;
   const sym=String(data.symbol).toUpperCase();prices[sym]={price:price,time:data.timestamp?Number(data.timestamp)*1000:Date.now()};
   if(firstSeen[sym]===undefined)firstSeen[sym]=price;
   $('feedLabel').textContent='PREÇOS RECEBIDOS';renderMarkets();renderPortfolio();
  }else if(data.event==='subscribe-status'){
   if(data.status==='error'||data.code)toast(data.message||'O provedor recusou uma ou mais assinaturas.');
  }else if(data.status==='error'||data.code){
   status('Erro do provedor',false);toast(data.message||'A chave, plano ou assinatura não foi aceita.');
  }else if(data.message){toast(String(data.message));}
 };
 socket.onerror=()=>{status('Erro na conexão',false);$('feedLabel').textContent='ERRO DE CONEXÃO';};
 socket.onclose=()=>{if(heartbeat)clearInterval(heartbeat);heartbeat=null;status('Desconectado',false);};
}
function disconnectQuotes(showToast=true){
 if(heartbeat)clearInterval(heartbeat);heartbeat=null;
 if(socket){socket.onclose=null;socket.close();socket=null;}
 if(showToast)toast('Conexão de cotações encerrada.');
 status('Sem conexão',false);$('feedLabel').textContent='AGUARDANDO COTAÇÕES';
}
function setApiKey(){
 const current=sessionStorage.getItem('nexus-td-key')||'';
 const key=prompt('Cole a chave API da Twelve Data. Ela ficará somente na sessão deste navegador e não será publicada no GitHub.',current);
 if(key===null)return;
 const clean=key.trim();
 if(!clean){sessionStorage.removeItem('nexus-td-key');disconnectQuotes(false);toast('Chave removida desta sessão.');return;}
 sessionStorage.setItem('nexus-td-key',clean);connectQuotes(clean);
}
function valueFor(symbol,position){return prices[symbol]?prices[symbol].price:position.avg;}
function totals(){
 let holdings=0,invested=0;
 Object.entries(portfolio.positions).forEach(([symbol,p])=>{holdings+=valueFor(symbol,p)*p.qty;invested+=p.avg*p.qty;});
 return {holdings:holdings,invested:invested,equity:portfolio.cash+holdings,profit:holdings-invested};
}
function recordHistory(){const t=totals();portfolio.history.push({time:Date.now(),value:t.equity});if(portfolio.history.length>120)portfolio.history=portfolio.history.slice(-120);save();}
function renderMarkets(){
 $('marketGrid').innerHTML=assets.map(a=>{
  const q=prices[a.symbol];const change=q&&firstSeen[a.symbol]?(q.price/firstSeen[a.symbol]-1)*100:null;
  const update=q?new Date(q.time).toLocaleTimeString('pt-BR'):'Sem cotação';
  const changeText=change===null?'Aguardando cotação':pct(change)+' desde a 1ª cotação';
  return '<article class="market-card"><div class="market-card-top"><div><h3>'+a.name+'</h3><div class="ticker">'+a.symbol+' · '+a.sector+'</div></div><div class="coin">'+a.initial+'</div></div><div class="market-price">'+(q?money(q.price):'US$ —')+'</div><div class="market-change">'+(q?changeText+' · '+update:'Conecte uma chave habilitada')+'</div><div class="market-actions"><button data-buy="'+a.symbol+'" '+(q?'':'disabled')+'>Comprar</button><button data-details="'+a.symbol+'">Detalhes</button></div></article>';
 }).join('');
 document.querySelectorAll('[data-buy]').forEach(btn=>btn.addEventListener('click',()=>trade(btn.dataset.buy,'buy')));
 document.querySelectorAll('[data-details]').forEach(btn=>btn.addEventListener('click',()=>{
  const sym=btn.dataset.details;const q=prices[sym];toast(q?sym+' — último preço recebido: '+money(q.price):sym+' — ainda sem cotação nesta sessão.');
 }));
}
function renderPortfolio(){
 const t=totals();$('totalValue').textContent=money(t.equity);$('cashValue').textContent=money(portfolio.cash);
 $('investedValue').textContent=money(t.invested);$('holdingsValue').textContent=money(t.holdings);$('profitValue').textContent=money(t.profit);
 const deposits=portfolio.transactions.filter(x=>x.type==='deposit').reduce((sum,x)=>sum+x.total,0);
 const baseline=START_CASH+deposits;const delta=t.equity-baseline;
 $('totalChange').textContent=signed(delta)+' ('+pct(baseline?delta/baseline*100:0)+')';$('totalChange').className=delta>=0?'positive':'negative';
 const positions=Object.entries(portfolio.positions).filter(([,p])=>p.qty>0.0000001);
 $('holdingsRows').innerHTML=positions.length?positions.map(([symbol,p])=>{
  const a=assets.find(x=>x.symbol===symbol);const price=valueFor(symbol,p);const pl=(price-p.avg)*p.qty;const plPct=p.avg?(price/p.avg-1)*100:0;
  return '<div class="holding-row"><div class="asset-cell"><div class="coin">'+(a?a.initial:symbol.charAt(0))+'</div><div><b>'+(a?a.name:symbol)+'</b><small>'+symbol+'</small></div></div><span class="mono">'+money(price)+'</span><span class="mono">'+p.qty.toFixed(4)+'</span><span class="mono">'+money(price*p.qty)+'</span><span class="'+(pl>=0?'positive':'negative')+' mono">'+pct(plPct)+'</span><span><button class="text-btn" data-sell="'+symbol+'">Vender</button></span></div>';
 }).join(''):'<div class="empty-row">Você ainda não possui ativos. Conecte as cotações e escolha um ativo no mercado.</div>';
 document.querySelectorAll('[data-sell]').forEach(btn=>btn.addEventListener('click',()=>trade(btn.dataset.sell,'sell')));
 renderActivity();drawChart();
}
function renderActivity(){
 const tx=portfolio.transactions.slice().reverse().slice(0,8);
 $('activityRows').innerHTML=tx.length?tx.map(x=>'<div class="activity-row"><b>'+(x.type==='buy'?'Compra':x.type==='sell'?'Venda':'Depósito')+' · '+(x.symbol||'USD')+'</b><span>'+new Date(x.date).toLocaleString('pt-BR')+'</span><b>'+(x.qty?x.qty.toFixed(4)+' ações':'')+'</b><b>'+money(x.total)+'</b></div>').join(''):'<div class="empty-row">Suas compras e vendas simuladas aparecerão aqui.</div>';
}
function drawChart(){
 const canvas=$('portfolioChart');const ctx=canvas.getContext('2d');const w=canvas.clientWidth;const h=canvas.clientHeight;const dpr=window.devicePixelRatio||1;
 canvas.width=w*dpr;canvas.height=h*dpr;ctx.scale(dpr,dpr);ctx.clearRect(0,0,w,h);
 const hist=portfolio.history;$('chartEmpty').style.display=hist.length>1?'none':'block';if(hist.length<2)return;
 const values=hist.map(x=>x.value);const min=Math.min.apply(null,values);const max=Math.max.apply(null,values);const range=max-min||1;
 const points=values.map((v,i)=>({x:i/(values.length-1)*w,y:h-8-(v-min)/range*(h-20)}));
 ctx.beginPath();points.forEach((p,i)=>i?ctx.lineTo(p.x,p.y):ctx.moveTo(p.x,p.y));ctx.strokeStyle='#42d9a6';ctx.lineWidth=2;ctx.stroke();
 ctx.lineTo(w,h);ctx.lineTo(0,h);ctx.closePath();const grad=ctx.createLinearGradient(0,0,0,h);grad.addColorStop(0,'#39d6a033');grad.addColorStop(1,'#39d6a000');ctx.fillStyle=grad;ctx.fill();
}
function trade(symbol,type){
 const q=prices[symbol];if(!q){toast('Não há cotação disponível para '+symbol+'.');return;}
 const quantity=Number(prompt((type==='buy'?'Comprar ':'Vender ')+symbol+'\nPreço recebido: '+money(q.price)+'\nInforme a quantidade de ações (pode ser fracionária):','1'));
 if(!Number.isFinite(quantity)||quantity<=0)return;
 const total=quantity*q.price;const p=portfolio.positions[symbol]||{qty:0,avg:0};
 if(type==='buy'){
  if(total>portfolio.cash+0.000001){toast('Saldo fictício insuficiente.');return;}
  p.avg=(p.avg*p.qty+total)/(p.qty+quantity);p.qty+=quantity;portfolio.cash-=total;portfolio.positions[symbol]=p;
 }else{
  if(quantity>p.qty+0.0000001){toast('Você não possui essa quantidade.');return;}
  p.qty-=quantity;portfolio.cash+=total;if(p.qty<0.0000001)delete portfolio.positions[symbol];
 }
 portfolio.transactions.push({type:type,symbol:symbol,qty:quantity,total:total,price:q.price,date:Date.now()});
 recordHistory();renderPortfolio();toast((type==='buy'?'Compra':'Venda')+' simulada registrada.');
}
$('apiKeyBtn').addEventListener('click',setApiKey);
$('addFunds').addEventListener('click',()=>{
 const amount=Number(prompt('Quanto deseja adicionar ao saldo fictício? (US$)','100'));
 if(!Number.isFinite(amount)||amount<=0)return;
 portfolio.cash+=amount;portfolio.transactions.push({type:'deposit',total:amount,date:Date.now()});recordHistory();renderPortfolio();toast('Saldo fictício adicionado.');
});
$('resetBtn').addEventListener('click',()=>{
 if(!confirm('Apagar operações e reiniciar a carteira com US$ 1.000 fictícios?'))return;
 portfolio=freshPortfolio();save();renderPortfolio();toast('Carteira reiniciada.');
});
window.addEventListener('resize',drawChart);
renderMarkets();renderPortfolio();
if(sessionStorage.getItem('nexus-td-key'))connectQuotes(sessionStorage.getItem('nexus-td-key'));
