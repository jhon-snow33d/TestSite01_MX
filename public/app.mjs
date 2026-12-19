import { Chess } from './chess.mjs';
import {mountStudio,startStudio,renderChess,enable3d,disable3d,resetCamera,cinemaAgain,is3d,orbitCamera,zoomCamera} from './three-scene.mjs';
const $=s=>document.querySelector(s), chess=new Chess(),board=$('#board'),dlg=$('#dialog'),body=$('#dialog-body');
const cols='abcdefgh', kinds=['k','q','b','n','r','p'], details={
 k:['Король','Хранитель сада','Золотая корона и тяжёлый ниспадающий плащ. Один шаг в любую сторону; под шах ходить нельзя.'],
 q:['Ферзь','Владычица луны','Высокая диадема ловит последний свет. Ферзь скользит по прямой и по диагонали на любое число полей.'],
 b:['Слон','Жрица листьев','Узнаваемый высокий головной убор и посох. Слон скользит по диагонали, всегда оставаясь на одном цвете.'],
 n:['Конь','Вестник сумерек','В изогнутой шее застыло движение. Конь ходит буквой «Г» и умеет перепрыгивать через фигуры.'],
 r:['Ладья','Башня плюща','Увенчанная зубцами башня охраняет края поляны. Ладья ходит по вертикали и горизонтали.'],
 p:['Пешка','Танцовщица росы','Сдержанный наклон маленькой статуэтки задаёт ритм. Пешка ходит вперёд, берёт наискосок и на последней линии превращается.']};
const key='nocturne-garden-v1';let sel=null,flipped=false,num=1,targets=[],last=null,focus='e2',viewKind='q',color='w',pending=null;
function restore(){try{const x=JSON.parse(localStorage.getItem(key));if(!x||!Array.isArray(x.moves)||x.moves.length>4096)return;for(const m of x.moves)chess.move(m);flipped=x.flip===true;num=Number.isSafeInteger(x.num)&&x.num>0?x.num:1;let h=chess.history({verbose:true});last=h[h.length-1]??null}catch{chess.reset();last=null}}
function save(){try{localStorage.setItem(key,JSON.stringify({moves:chess.history(),flip:flipped,num}))}catch{}}
const art=(kind,side='w',extra='')=>'<span aria-hidden="true" class="sculpt '+kind+' mat-'+side+' '+extra+'"></span>';
function message(){if(chess.isCheckmate())return ['Мат',chess.turn()==='w'?'Чёрные выиграли партию.':'Белые выиграли партию.'];if(chess.isStalemate())return ['Пат','Ничья: у стороны нет легального хода.'];if(chess.isInsufficientMaterial())return ['Ничья','Недостаточно материала для мата.'];if(chess.isThreefoldRepetition())return ['Ничья','Троекратное повторение позиции.'];if(chess.isDrawByFiftyMoves())return ['Ничья','Правило пятидесяти ходов.'];let white=chess.turn()==='w';return [white?'Ход белых':'Ход чёрных',chess.inCheck()?'Шах. Необходимо защитить короля.':white?'Светлые фигуры.':'Тёмные фигуры.']}
function paint({refocus=false}={}){
 let ranks=flipped?[1,2,3,4,5,6,7,8]:[8,7,6,5,4,3,2,1],files=flipped?[...cols].reverse():[...cols];$('#ranks').innerHTML=ranks.map(r=>'<span>'+r+'</span>').join('');$('#files').innerHTML=files.map(x=>'<span>'+x+'</span>').join('');
 const checked=chess.inCheck();let h='';for(const r of ranks)for(const f of files){let s=f+r,p=chess.get(s),dest=targets.find(m=>m.to===s),cl='sq '+((cols.indexOf(f)+r)%2?'dark':'light');if(last&&[last.from,last.to].includes(s))cl+=' last';if(sel===s)cl+=' sel';if(dest)cl+=' dest'+(dest.isCapture()||dest.isEnPassant()?' capture':'');if(p?.type==='k'&&p.color===chess.turn()&&checked)cl+=' check';let label=s+', '+(p?(p.color==='w'?'белые, ':'чёрные, ')+details[p.type][0]:'пусто')+(dest?', доступный ход':'');h+='<button class="'+cl+'" type="button" tabindex="'+(s===focus?'0':'-1')+'" aria-label="'+label+'" aria-pressed="'+(sel===s)+'" data-s="'+s+'" style="background-position:'+((r*47+cols.indexOf(f)*17)%161)+'px '+((r*31+cols.indexOf(f)*37)%161)+'px">'+(p?art(p.type,p.color):'')+'</button>'}
 board.innerHTML=h;const state=message();$('#turntext').textContent=state[0];$('#turnsub').textContent=state[1];$('#turnstone').classList.toggle('black',chess.turn()==='b');$('#game-number').textContent='№ '+String(num).padStart(2,'0');
 const hist=chess.history(),el=$('#log');$('#undo').disabled=!hist.length;$('#count').textContent=String(Math.ceil(hist.length/2)).padStart(2,'0');let rows='';for(let i=0;i<hist.length;i+=2)rows+='<div class="log-row"><span>'+(i/2+1)+'.</span><span>'+hist[i]+'</span><span>'+(hist[i+1]??'·')+'</span></div>';el.innerHTML=rows||'<p>Первый ход откроет запись.</p>';el.scrollTop=el.scrollHeight;$('#hint').textContent=chess.isGameOver()?'Партия завершена. Начните новую или отмените ход.':sel?details[chess.get(sel).type][0]+' на '+sel+' · '+(targets.length?'Выберите отмеченное поле.':'Нет доступных ходов.'):'Выберите свою фигуру, затем поле назначения.';if(refocus&&is3d())$('#studio-board').focus({preventScroll:true});else if(refocus)board.querySelector('[data-s="'+focus+'"]')?.focus({preventScroll:true});
 renderChess(Object.fromEntries(chess.board().flatMap((row,r)=>row.flatMap((piece,f)=>piece?[[cols[f]+(8-r),piece]]:[]))),{selected:sel,targets:targets.map(m=>m.to),last:last?[last.from,last.to]:null,flipped,turn:chess.turn(),onSelect:select});
 if(is3d())$('#studio-board').setAttribute('aria-label','3D-доска. Клетка '+focus+'. Стрелки выбирают поле, Enter подтверждает.');
}
function select(s){focus=s;if(chess.isGameOver()){paint({refocus:true});return}let a=targets.filter(m=>m.to===s);if(sel&&a.length){if(a.some(m=>m.isPromotion())){pending=[sel,s];body.innerHTML='<p class="eyebrow">ПРЕВРАЩЕНИЕ</p><h3>Выберите фигуру</h3><div class="promotes">'+['q','r','b','n'].map(k=>'<button data-pro="'+k+'">'+art(k,chess.turn())+'<small>'+details[k][0]+'</small></button>').join('')+'</div>';dlg.showModal();return}play(sel,s);return}sel=sel!==s&&chess.get(s)?.color===chess.turn()?s:null;targets=sel?chess.moves({square:sel,verbose:true}):[];paint({refocus:true})}
function play(from,to,promotion){last=chess.move({from,to,...promotion&&{promotion}});sel=null;targets=[];focus=to;save();paint({refocus:true})}
board.addEventListener('click',e=>{let b=e.target.closest('[data-s]');if(b)select(b.dataset.s)});
board.addEventListener('keydown',e=>{let b=e.target.closest('[data-s]');if(!b)return;if(e.key==='Escape'){sel=null;targets=[];paint({refocus:true});return}let d={ArrowUp:[0,1],ArrowDown:[0,-1],ArrowLeft:[-1,0],ArrowRight:[1,0]}[e.key];if(!d)return;e.preventDefault();let s=b.dataset.s,k=flipped?-1:1,f=cols.indexOf(s[0])+d[0]*k,r=+s[1]+d[1]*k;if(f<0||f>7||r<1||r>8)return;focus=cols[f]+r;b.tabIndex=-1;let n=board.querySelector('[data-s="'+focus+'"]');n.tabIndex=0;n.focus()});
$('#flip').onclick=()=>{flipped=!flipped;save();paint()};$('#undo').onclick=()=>{if(!chess.undo())return;sel=null;targets=[];let h=chess.history({verbose:true});last=h.at(-1)??null;save();paint()};
const close=()=>dlg.close();$('#close').onclick=close;dlg.addEventListener('close',()=>{pending=null});dlg.addEventListener('click',e=>{if(e.target===dlg)close()});
$('#restart').onclick=()=>{body.innerHTML='<p class="eyebrow">ИГРОВОЙ СТОЛ</p><h3>Новая партия?</h3><p>Текущая позиция и журнал будут заменены начальной расстановкой.</p><div class="actions"><button class="outline" data-no>Оставить партию</button><button class="primary" data-new>Начать заново</button></div>';dlg.showModal()};
document.querySelectorAll('[data-rules]').forEach(b=>b.onclick=()=>{body.innerHTML='<p class="eyebrow">ЭТИКЕТ САЛОНА</p><h3>За игровым столом</h3><p>Два игрока за одним устройством. Белые начинают; нажмите свою фигуру и отмеченную клетку. Кружок означает возможный ход, кольцо — взятие.</p><ul><li>Рокировка: выберите короля и передвиньте его на две клетки.</li><li>Взятие на проходе доступно только сразу после двойного шага пешки.</li><li>На последней горизонтали выберите фигуру для превращения.</li><li>Мат завершает партию. В этом салоне ничья фиксируется автоматически при пате, нехватке материала, трёхкратном повторении или 50 ходах каждой стороны без взятия и движения пешек.</li></ul><p>Стрелки перемещают фокус; Enter или пробел выбирают; Esc снимает выбор. В 3D перетаскивание вращает камеру, колесо или щипок меняют масштаб. Позиция сохраняется в этом браузере.</p>';dlg.showModal()});
body.onclick=e=>{let b=e.target.closest('button');if(!b)return;if(b.hasAttribute('data-no'))return close();if(b.hasAttribute('data-new')){chess.reset();last=sel=null;targets=[];focus='e2';num++;flipped=false;save();close();paint();return}if(b.hasAttribute('data-pro')&&pending){let [from,to]=pending;close();play(from,to,b.dataset.pro);return}};

const button3d=$('#view3d'),board3d=$('#studio-board'),game=$('#game'),hint=$('#hint');
const std=matchMedia('(prefers-reduced-motion: reduce)');
let pressed=false;
const updateMode=ok=>{button3d.setAttribute('aria-pressed',String(ok));button3d.textContent=ok?'Режим 2D':'Режим 3D'};
async function begin(e){e?.preventDefault();if(pressed)return;pressed=true;
 for(const b of document.querySelectorAll('[data-play]'))b.setAttribute('aria-busy','true');
 const ok=await startStudio();updateMode(ok);paint();
 game.scrollIntoView({behavior:std.matches?'instant':'smooth',block:'start'});
 game.focus({preventScroll:true});pressed=false;for(const b of document.querySelectorAll('[data-play]'))b.removeAttribute('aria-busy');
}
document.querySelectorAll('[data-play]').forEach(b=>b.onclick=begin);
document.querySelectorAll('[data-cinema]').forEach(b=>b.onclick=e=>{e.preventDefault();cinemaAgain();updateMode(false);window.scrollTo({top:0,behavior:std.matches?'instant':'smooth'});});
button3d.onclick=async()=>{if(is3d()){updateMode(disable3d());paint();}else{enable3d();updateMode(await startStudio());paint();}};
$('#camera-reset').onclick=resetCamera;$('#zoom-in').onclick=()=>zoomCamera(-1.3);$('#zoom-out').onclick=()=>zoomCamera(1.3);
board3d.addEventListener('keydown',e=>{
  if(e.key==='Enter'||e.key===' '){e.preventDefault();select(focus);return;}
  if(e.key==='Escape'){sel=null;targets=[];paint({refocus:true});return;}
  if(e.key==='+'||e.key==='='){e.preventDefault();zoomCamera(-1);return;}
  if(e.key==='-'){e.preventDefault();zoomCamera(1);return;}
  if(e.altKey&&['ArrowLeft','ArrowRight'].includes(e.key)){e.preventDefault();orbitCamera(e.key==='ArrowLeft'?-.25:.25);return;}
  const d={ArrowUp:[0,1],ArrowDown:[0,-1],ArrowLeft:[-1,0],ArrowRight:[1,0]}[e.key];if(!d)return;
  e.preventDefault();const dir=flipped?-1:1,f=cols.indexOf(focus[0])+d[0]*dir,r=+focus[1]+d[1]*dir;
  if(f<0||f>7||r<1||r>8)return;
  focus=cols[f]+r;const pc=chess.get(focus),name=focus+(pc?', '+details[pc.type][0]:'');
  hint.textContent='Клетка '+name+'. Enter — выбрать.';board3d.setAttribute('aria-label',hint.textContent);
});
restore();mountStudio();paint();
