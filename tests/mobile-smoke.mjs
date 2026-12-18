import { chromium } from 'playwright';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const appVersion=JSON.parse(readFileSync(new URL('../package.json',import.meta.url),'utf8')).version;
import {spawn,execFileSync} from 'node:child_process';
import {mkdtempSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
const base=process.env.TEST_BASE||'/chess-review/';
const server=spawn(process.execPath,['node_modules/vite/bin/vite.js','preview','--host','127.0.0.1','--port','4173','--strictPort','--base',base],{stdio:'inherit'});
const url='http://127.0.0.1:4173'+base;
let browser;
try{
 for(let i=0;i<60;i++){try{if((await fetch(url)).ok)break;}catch{}await new Promise(r=>setTimeout(r,500));}
 browser=await chromium.launch({headless:true,args:['--no-sandbox']});
 {const page=await browser.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true});await page.goto(url);await page.getByRole('button',{name:'Chess Academy',exact:true}).click();const academy=page.getByRole('dialog',{name:'Chess Academy'});await academy.waitFor();await academy.getByText('50,000 Lichess CC0 puzzles',{exact:false}).waitFor({timeout:30000});await academy.getByRole('button',{name:'Opening trainer',exact:true}).click();await academy.getByRole('button',{name:'Start lesson',exact:true}).click();await academy.getByTestId('academy-board').waitFor();assert.equal(await academy.getByTestId('academy-board').locator('img').count(),32);const layout=await academy.evaluate(el=>{const b=el.querySelector('[data-testid="academy-board"]').getBoundingClientRect(),n=el.querySelector('.academy-lesson-nav').getBoundingClientRect(),p=el.querySelector('[data-testid="opening-lesson-panel"]').getBoundingClientRect();return {boardWidth:b.width,boardHeight:b.height,boardBottom:b.bottom,navTop:n.top,navBottom:n.bottom,panelTop:p.top,client:el.clientWidth,scroll:el.scrollWidth};});assert.ok(layout.scroll<=layout.client+1,'repertoire horizontal overflow');assert.ok(Math.abs(layout.boardWidth-layout.boardHeight)<2,'repertoire board must be square');assert.ok(layout.navTop>=layout.boardBottom-1&&layout.navTop-layout.boardBottom<65,'lesson navigation must sit directly below board');assert.ok(layout.panelTop>=layout.navBottom-1,'explanation must follow navigation on portrait');assert.ok(await academy.getByRole('button',{name:'Next move',exact:true}).evaluate(el=>el.getBoundingClientRect().height>=44),'touch-friendly next button');assert.equal(await academy.getByRole('button',{name:'Start practice',exact:true}).isDisabled(),true);const lessonStart=await academy.getByTestId('academy-board').getAttribute('data-fen');await academy.getByRole('button',{name:'Next move',exact:true}).click();assert.notEqual(await academy.getByTestId('academy-board').getAttribute('data-fen'),lessonStart);await academy.getByRole('button',{name:'Previous move',exact:true}).click();assert.equal(await academy.getByTestId('academy-board').getAttribute('data-fen'),lessonStart);for(let i=0;i<9;i++)await academy.getByRole('button',{name:'Next move',exact:true}).click();await academy.getByRole('button',{name:'Start practice',exact:true}).click();await academy.getByRole('button',{name:'Show solution',exact:true}).click();assert.match(await academy.getByTestId('academy-feedback').textContent(),/Solution:/);await academy.getByRole('button',{name:'Rated puzzles',exact:true}).click();await academy.getByRole('button',{name:'Start training',exact:true}).click();await academy.getByTestId('academy-board').waitFor();await page.waitForFunction(()=>document.querySelector('[data-testid="academy-board"]')?.dataset.pendingReply==='false');await academy.getByRole('button',{name:'Hint',exact:true}).click();await page.waitForFunction(()=>document.querySelector('[data-testid="academy-rating"]')?.textContent!=='800');await academy.getByRole('button',{name:'Close academy',exact:true}).click();await page.reload();await page.getByRole('button',{name:'Chess Academy',exact:true}).click();await page.waitForFunction(()=>document.querySelector('[data-testid="academy-rating"]')?.textContent!=='800');console.log('PASS Academy puzzle library, opening drill, rated hint penalty and IndexedDB persistence');await page.close();}
 for(const viewport of [{width:320,height:640},{width:844,height:390}]){const page=await browser.newPage({viewport,isMobile:true,hasTouch:true});await page.goto(url);await page.getByRole('button',{name:'Chess Academy',exact:true}).click();const academy=page.getByRole('dialog',{name:'Chess Academy'});await academy.getByRole('button',{name:'Opening trainer',exact:true}).click();await academy.getByLabel('Opening lesson',{exact:true}).selectOption('caro');await academy.getByRole('button',{name:'Start lesson',exact:true}).click();const board=academy.getByTestId('academy-board');await board.waitFor();const m=await academy.evaluate(el=>{const b=el.querySelector('[data-testid="academy-board"]').getBoundingClientRect();return {w:b.width,h:b.height,client:el.clientWidth,scroll:el.scrollWidth};});assert.ok(m.scroll<=m.client+1,'repertoire overflow '+viewport.width);assert.ok(Math.abs(m.w-m.h)<2&&m.w>=140,'repertoire board size '+viewport.width);await academy.getByRole('button',{name:'Next move',exact:true}).click();await academy.getByTestId('opening-lesson-panel').getByText('Why e4?',{exact:true}).waitFor();await academy.getByRole('button',{name:'Previous move',exact:true}).click();await academy.getByTestId('opening-lesson-panel').getByText('Strategic plan',{exact:true}).waitFor();console.log('PASS repertoire responsive layout '+viewport.width+'x'+viewport.height);await page.close();}

 // A narrow viewport makes the Analyze and Cancel labels wrap differently.
 const stablePage=await browser.newPage({viewport:{width:340,height:845},isMobile:true,hasTouch:true});
 await stablePage.goto(url);
 const stableBoard=stablePage.locator('.board');
 await stableBoard.locator('img').first().waitFor();
 await stableBoard.scrollIntoViewIfNeeded();
 await stablePage.evaluate(()=>{
  const board=document.querySelector('.board');
  const top=board.getBoundingClientRect().top;
  window.maxBoardShift=0;
  function measure(){
   window.maxBoardShift=Math.max(window.maxBoardShift,Math.abs(board.getBoundingClientRect().top-top));
   requestAnimationFrame(measure);
  }
  measure();
 });
 for(const square of ['e2','e4'])await stableBoard.locator('[data-square="'+square+'"]').tap();
 await stablePage.locator('.quick-feedback .classification-icon').waitFor({timeout:120000});
 assert.ok(await stablePage.evaluate(()=>window.maxBoardShift<1),'board shifted during move analysis');
 await stablePage.close();

 const onlinePage=await browser.newPage({viewport:{width:390,height:844}});
 const samplePgn='[White "Ada"]\n[Black "Ben"]\n[Result "1-0"]\n\n1. e4 e5 1-0';
 const archive='https://api.chess.com/pub/player/ada/games/2026/12';
 await onlinePage.route('https://api.chess.com/**',route=>route.fulfill({json:route.request().url().endsWith('/archives')?{archives:[archive]}:{games:[{rules:'chess',url:'game1',white:{username:'Ada'},black:{username:'Ben'},time_class:'blitz',end_time:1800000000,pgn:samplePgn}]}}));
 await onlinePage.route('https://lichess.org/api/games/user/**',route=>route.fulfill({contentType:'application/x-ndjson',body:JSON.stringify({id:'game2',variant:'standard',players:{white:{user:{name:'Ada'}},black:{user:{name:'Ben'}}},speed:'rapid',lastMoveAt:1800000000000,pgn:samplePgn})+'\n'}));
 await onlinePage.goto(url);
 for(const provider of ['chesscom','lichess']){
  await onlinePage.getByRole('button',{name:'Import position'}).click();
  await onlinePage.getByRole('tab',{name:'Online',exact:true}).click();
  await onlinePage.getByLabel('Platform',{exact:true}).selectOption(provider);
  await onlinePage.getByLabel('Player username').fill('Ada');
  await onlinePage.getByRole('button',{name:'Find games'}).click();
  await onlinePage.getByRole('button',{name:/Ada vs Ben/}).click();
  assert.equal(await onlinePage.locator('.move-counter').textContent(),'0 / 2 plies');
 }
 await onlinePage.close();
 for(const [width,height] of [[320,700],[390,844],[430,932],[844,390],[1280,800],[1440,900],[1920,1080]]){
  const page=await browser.newPage({viewport:{width,height},isMobile:width<500,hasTouch:width<500,deviceScaleFactor:1});
  const errors=[];page.on('pageerror',e=>errors.push(e.message));
  await page.goto(url);await page.locator('.board').waitFor();await page.locator('.board img').first().waitFor();assert.equal(await page.getByTestId('app-version').textContent(),'Chess Review Studio · v'+appVersion+' · Free Beta');assert.ok((await page.locator('.brand').textContent()).includes('STUDIO V'+appVersion));await page.getByTestId('theme-switch').click();await page.waitForFunction(()=>document.documentElement.dataset.theme==='light');assert.equal(await page.getByTestId('theme-switch').getAttribute('aria-pressed'),'true');assert.equal(await page.locator('html').getAttribute('data-theme'),'light');assert.equal(await page.evaluate(()=>localStorage.getItem('chess-app-theme')),'light');assert.equal(await page.evaluate(()=>getComputedStyle(document.documentElement).colorScheme),'light');assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),'light theme overflow');await page.getByTestId('theme-switch').click();await page.waitForFunction(()=>document.documentElement.dataset.theme==='dark');assert.equal(await page.getByTestId('theme-switch').getAttribute('aria-pressed'),'false');assert.equal(await page.locator('html').getAttribute('data-theme'),'dark');
  const metrics=await page.evaluate(()=>({doc:document.documentElement.scrollWidth,win:innerWidth,board:document.querySelector('.board').getBoundingClientRect().toJSON()}));
  assert.ok(metrics.doc<=metrics.win+1,'horizontal overflow '+width+' '+JSON.stringify(metrics));
  const graphMetrics=await page.locator('.evaluation-title').evaluate(el=>{const r=el.getBoundingClientRect(),p=el.querySelector('.evaluation-perspective').getBoundingClientRect(),i=el.querySelector('svg').getBoundingClientRect();return {headerRight:r.right,perspectiveRight:p.right,iconWidth:i.width,viewport:document.documentElement.clientWidth,doc:document.documentElement.scrollWidth};});
  assert.ok(graphMetrics.perspectiveRight<=graphMetrics.headerRight+1&&graphMetrics.perspectiveRight<=graphMetrics.viewport+1,'evaluation text overflows '+width+' '+JSON.stringify(graphMetrics));assert.ok(graphMetrics.iconWidth<=17,'evaluation title icon expanded '+width);
  assert.ok(Math.abs(metrics.board.width-metrics.board.height)<2,'board square '+width);
  const tabs=page.getByRole('group',{name:'Analysis panels'});
  assert.equal(await tabs.getByRole('button',{name:'Moves',exact:true}).getAttribute('aria-pressed'),'true');
  await tabs.getByRole('button',{name:'Engine',exact:true}).click();assert.equal(await page.locator('.lines').isVisible(),true);assert.equal(await page.locator('.move-panel').isVisible(),false);
  await tabs.getByRole('button',{name:'Accuracy',exact:true}).click();assert.equal(await page.locator('.summary').isVisible(),true);
  await tabs.getByRole('button',{name:'Moves',exact:true}).click();assert.equal(await page.locator('.move-panel').isVisible(),true);
  if(width>=1100&&height>600){const size=page.getByLabel('Desktop board size',{exact:true});const initial=(await page.locator('.board').boundingBox()).width;await size.press('End');const enlarged=(await page.locator('.board').boundingBox()).width;assert.ok(enlarged>=initial-1,'desktop board resize');await size.press('Home');for(let j=0;j<9;j++)await size.press('ArrowRight');await page.getByRole('button',{name:'Collapse sidebar',exact:true}).click();assert.equal(await page.getByRole('button',{name:'Expand sidebar',exact:true}).getAttribute('aria-expanded'),'false');await page.getByRole('button',{name:'Board focus',exact:true}).click();assert.equal(await page.locator('.right-col').isVisible(),false);await page.getByRole('button',{name:'Exit focus',exact:true}).click();assert.equal(await page.locator('.right-col').isVisible(),true);await page.getByRole('button',{name:'Expand sidebar',exact:true}).click();assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),'desktop layout overflow');}
  if(width<=600&&height>width){const mobile=await page.evaluate(()=>{const b=document.querySelector('.board').getBoundingClientRect(),nav=document.querySelector('.navigation').getBoundingClientRect(),tools=document.querySelector('.manual-toolbar').getBoundingClientRect();return {bottom:b.bottom,navTop:nav.top,navBottom:nav.bottom,toolsTop:tools.top};});assert.ok(mobile.navTop>=mobile.bottom&&mobile.toolsTop>=mobile.navBottom,'mobile board-first navigation');}

  assert.equal(await page.locator('.move-counter').textContent(),'0 / 0 plies');
  assert.equal(await page.locator('.move-cell').count(),0);
  assert.equal(await page.getByRole('button',{name:'Next move',exact:true}).isDisabled(),true);
  const before=await page.evaluate(()=>({y:scrollY,board:document.querySelector('.board').getBoundingClientRect().top}));
  await page.getByRole('button',{name:'Next move',exact:true}).evaluate(el=>el.click());
  await page.waitForTimeout(250);
  const after=await page.evaluate(()=>({y:scrollY,board:document.querySelector('.board').getBoundingClientRect().top}));
  assert.equal(after.y,before.y,'page jumped on move '+width);assert.ok(Math.abs(after.board-before.board)<2,'board shifted '+width);
  assert.equal(errors.length,0,errors.join('; '));
  console.log('PASS viewport '+width+'x'+height+'; square board; no horizontal overflow; no page jump');
  await page.close();
 }
 const page=await browser.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true});
 await page.goto(url);await page.locator('.board').waitFor();assert.equal(await page.locator('.move-cell').count(),0);
 const box=await page.locator('.board').boundingBox();
 const tap=async(file,rank)=>page.touchscreen.tap(box.x+(file+.5)*box.width/8,box.y+(8-rank+.5)*box.height/8);
 const y=await page.evaluate(()=>scrollY);await tap(4,2);await tap(4,4);
 await page.waitForFunction(()=>document.querySelector('.quick-move b')?.textContent==='e4',{}, {timeout:15000});
 assert.equal(await page.evaluate(()=>scrollY),y,'manual move scrolled page');
 await page.locator('.quick-feedback .classification-icon').waitFor({timeout:120000});const iconBox=await page.locator('.piece-classification').boundingBox();assert.ok(iconBox&&iconBox.width/box.width<.05,'compact badge too large');
 const reviewedLayout=await page.evaluate(()=>({width:document.documentElement.clientWidth,scroll:document.documentElement.scrollWidth,perspective:document.querySelector('.evaluation-perspective').getBoundingClientRect().right,scale:visualViewport?.scale||1}));
 assert.ok(reviewedLayout.scroll<=reviewedLayout.width+1&&reviewedLayout.perspective<=reviewedLayout.width+1,'reviewed move layout overflows '+JSON.stringify(reviewedLayout));assert.ok(Math.abs(reviewedLayout.scale-1)<.02,'unexpected viewport zoom '+reviewedLayout.scale);
 console.log('PASS touch move e2-e4; live classification; compact badge; no page jump; no evaluation overflow or zoom');
 await page.getByRole('button',{name:'Draw attack',exact:true}).evaluate(el=>el.click());
 const layer=page.getByTestId('arrow-gesture');await layer.waitFor();
 const b=await layer.boundingBox(), a={x:b.x+b.width*4.5/8,y:b.y+b.height*4.5/8},z={x:b.x+b.width*5.5/8,y:b.y+b.height*3.5/8};
 const cdp=await page.context().newCDPSession(page);
 const touch=async(type,point)=>cdp.send('Input.dispatchTouchEvent',{type,touchPoints:point?[{...point,id:1}]:[]});
 const scrollBefore=await page.evaluate(()=>scrollY),moveBefore=await page.locator('.move-counter').textContent();
 await touch('touchStart',a);await touch('touchMove',{x:(a.x+z.x)/2,y:(a.y+z.y)/2});await touch('touchMove',z);
 await layer.locator('polygon').waitFor();await touch('touchEnd');await layer.locator('polygon').waitFor({state:'detached'});
 assert.equal(await page.locator('.move-counter').textContent(),moveBefore,'annotation made a chess move');assert.equal(await page.evaluate(()=>scrollY),scrollBefore,'swipe scrolled the page');
 await page.getByRole('button',{name:'Done drawing',exact:true}).first().evaluate(el=>el.click());await layer.waitFor({state:'detached'});
 console.log('PASS one-finger touch arrow gesture; live preview; no move or page scroll');
 await page.getByRole('button',{name:'Settings',exact:true}).first().click();const settings=page.getByRole('dialog',{name:'Settings'});await settings.getByLabel('Automatically analyze manual moves').uncheck();await settings.getByRole('button',{name:'Close settings',exact:true}).evaluate(el=>el.click());await page.getByRole('button',{name:'New game',exact:true}).click();await page.locator('.board').scrollIntoViewIfNeeded();const nb=await page.locator('.board').boundingBox();await page.touchscreen.tap(nb.x+nb.width*4.5/8,nb.y+nb.height*6.5/8);await page.touchscreen.tap(nb.x+nb.width*4.5/8,nb.y+nb.height*4.5/8);await page.locator('.board [data-highlight-square="e2"]').waitFor();await page.locator('.board [data-highlight-square="e4"]').waitFor();console.log('PASS manual board last-move square highlights rendered');await page.getByRole('button',{name:'Analyze this move',exact:true}).evaluate(el=>el.click());await page.locator('.quick-feedback .classification-icon').waitFor({timeout:120000});console.log('PASS manual on-demand single-move analysis');await page.close();
 // Test FEN loading, position editor, and empty-square premove cancellation.
 const fenPage=await browser.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true});
 await fenPage.goto(url);await fenPage.locator('.board').waitFor();
 await fenPage.getByRole('button',{name:'Import position',exact:true}).click();
 await fenPage.getByRole('tab',{name:'FEN',exact:true}).click();
 const fen='4k3/8/8/8/8/8/P7/4K3 w - - 0 12';
 await fenPage.getByRole('textbox',{name:'FEN',exact:true}).fill(fen);
 await fenPage.getByRole('button',{name:'Load position',exact:true}).click();
 assert.equal(await fenPage.locator('.move-counter').textContent(),'0 / 0 plies');
 await fenPage.getByRole('button',{name:'Import position',exact:true}).click();
 await fenPage.getByRole('tab',{name:'Board editor',exact:true}).click();
 assert.equal(await fenPage.locator('.editor-board button').count(),64);
 assert.equal(await fenPage.getByRole('textbox',{name:'Generated FEN'}).inputValue(),fen);
 await fenPage.getByRole('button',{name:'White knight',exact:true}).click();
 await fenPage.locator('.editor-board [data-square="b1"]').click();
 assert.ok((await fenPage.getByRole('textbox',{name:'Generated FEN'}).inputValue()).includes('1N2K3'));
 await fenPage.getByRole('button',{name:'Analyze & load',exact:true}).click();
 await fenPage.getByRole('group',{name:'Analysis panels'}).getByRole('button',{name:'Engine',exact:true}).click();await fenPage.locator('.line').first().waitFor({timeout:120000});
 console.log('PASS FEN import, editor placement, analysis from custom position');
 await fenPage.getByRole('button',{name:'Settings',exact:true}).first().click();
 const ps=fenPage.getByRole('dialog',{name:'Settings'});
 await ps.getByLabel('Enable premove',{exact:true}).check();
 await ps.getByRole('button',{name:'Close settings',exact:true}).evaluate(el=>el.click());
 await fenPage.getByRole('button',{name:'New game',exact:true}).click();
 await fenPage.locator('.board').scrollIntoViewIfNeeded();
 const pb=await fenPage.locator('.board').boundingBox();const ptap=(file,rank)=>fenPage.touchscreen.tap(pb.x+(file+.5)*pb.width/8,pb.y+(8-rank+.5)*pb.height/8);
 await ptap(4,2);await ptap(4,4);await fenPage.waitForFunction(()=>document.querySelector('.quick-move b')?.textContent==='e4');
 await ptap(6,1);await ptap(5,3);await fenPage.locator('.premove-chip').waitFor();
 await ptap(0,3);await fenPage.locator('.premove-chip').waitFor({state:'detached'});
 assert.equal(await fenPage.locator('.move-counter').textContent(),'1 / 1 plies');
 console.log('PASS tap empty square cancels premove without changing game');
 await fenPage.getByRole('button',{name:'Import position',exact:true}).click();
 await fenPage.getByRole('tab',{name:'FEN',exact:true}).click();
 await fenPage.getByRole('textbox',{name:'FEN',exact:true}).fill('4k3/8/8/8/8/8/3P1P2/3QK3 b - - 0 1');
 await fenPage.getByRole('button',{name:'Load position',exact:true}).click();
 await fenPage.locator('.board').scrollIntoViewIfNeeded();
 const qt=async(file,rank)=>{await fenPage.locator('.board').scrollIntoViewIfNeeded();const qb=await fenPage.locator('.board').boundingBox();await fenPage.touchscreen.tap(qb.x+(file+.5)*qb.width/8,qb.y+(8-rank+.5)*qb.height/8);await fenPage.waitForTimeout(300);};
 await qt(3,1);await qt(3,2);await fenPage.locator('.premove-chip').waitFor();
 await qt(3,2);await qt(3,3);assert.equal(await fenPage.locator('.premove-chip').count(),2);
 await qt(3,1);await qt(3,2);await fenPage.locator('.premove-chip').waitFor({state:'detached'});
 await qt(3,1);await qt(3,2);await fenPage.waitForFunction(()=>document.querySelectorAll('.premove-chip').length===1);await qt(3,2);await qt(3,3);await fenPage.waitForFunction(()=>document.querySelectorAll('.premove-chip').length===2);assert.equal(await fenPage.locator('.premove-chip').count(),2);
 await qt(3,1);await qt(2,2);assert.equal(await fenPage.locator('.premove-chip').count(),1);assert.match(await fenPage.locator('.premove-chip').textContent(),/d1.*c2/);
 for(let rank=2;rank<6;rank++){await qt(2,rank);await qt(2,rank+1);}
 assert.equal(await fenPage.locator('.premove-chip').count(),5);await qt(2,6);await qt(2,7);assert.equal(await fenPage.locator('.premove-chip').count(),6);await qt(2,7);await qt(2,6);await qt(2,6);await qt(2,7);assert.equal(await fenPage.locator('.premove-chip').count(),8);assert.equal(await fenPage.locator('.board').getAttribute('data-preview'),'true');await fenPage.getByRole('button',{name:'Opponent move',exact:true}).click();assert.equal(await fenPage.locator('.board').getAttribute('data-preview'),'false');await fenPage.getByRole('button',{name:'Show premoves',exact:true}).click();assert.equal(await fenPage.locator('.board').getAttribute('data-preview'),'true');
 assert.equal(await fenPage.locator('.move-counter').textContent(),'0 / 0 plies');
 // Cancel from the visible projected board, even when an underlying real piece still occupies a square.
 await fenPage.getByRole('button',{name:'Clear queue',exact:true}).click();await qt(3,1);await qt(2,2);await qt(2,2);await qt(2,3);assert.equal(await fenPage.locator('.premove-chip').count(),2);await qt(7,3);assert.equal(await fenPage.locator('.premove-chip').count(),0);
 // Switching to single-premove mode keeps actual sources visible and repeat cancellation works.
 await fenPage.getByRole('button',{name:'Settings',exact:true}).first().click();await ps.getByLabel('Enable multiple premoves',{exact:true}).uncheck();await ps.getByRole('button',{name:'Close settings',exact:true}).evaluate(el=>el.click());await fenPage.locator('.board').scrollIntoViewIfNeeded();await qt(3,1);await qt(2,2);assert.equal(await fenPage.locator('.board').getAttribute('data-preview'),'false');assert.equal(await fenPage.locator('.premove-chip').count(),1);await qt(3,1);await qt(2,2);assert.equal(await fenPage.locator('.premove-chip').count(),0);
 console.log('PASS mobile premove chain, repeated cancellation, correction, unlimited queue and opponent view');await fenPage.close();
 // Real Stockfish bot, with independent review after stopping.
 const botPage=await browser.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true});
 await botPage.goto(url);await botPage.getByRole('button',{name:'Play bot',exact:true}).click();
 const setup=botPage.getByRole('dialog',{name:'Play computer'});
 await setup.getByRole('button',{name:'1500',exact:true}).click();
 await setup.getByRole('button',{name:'White',exact:true}).click();
 await setup.getByRole('button',{name:'Start bot game',exact:true}).click();
 await botPage.locator('.board').scrollIntoViewIfNeeded();
 const bb=await botPage.locator('.board').boundingBox(),bt=(file,rank)=>botPage.touchscreen.tap(bb.x+(file+.5)*bb.width/8,bb.y+(8-rank+.5)*bb.height/8);
 await bt(4,2);await bt(4,4);
 await botPage.waitForFunction(()=>document.querySelector('.move-counter')?.textContent==='2 / 2 plies',{},{timeout:60000});
 assert.equal(await botPage.locator('.quick-feedback .classification-icon').count(),0);
 await botPage.getByRole('button',{name:'Stop bot',exact:true}).click();
 await botPage.getByRole('button',{name:'Analyze game',exact:true}).click();
 await botPage.waitForFunction(()=>document.querySelector('.status-text')?.textContent==='Analysis complete',{},{timeout:120000});
 console.log('PASS local Stockfish bot opponent and post-game analysis');await botPage.close();
 const whyPage=await browser.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true});await whyPage.goto(url);await whyPage.getByRole('button',{name:'Import position',exact:true}).click();await whyPage.getByRole('tab',{name:'FEN',exact:true}).click();await whyPage.getByRole('textbox',{name:'FEN',exact:true}).fill('7k/5Q2/6K1/8/8/8/8/8 w - - 0 1');await whyPage.getByRole('button',{name:'Load position',exact:true}).click();await whyPage.locator('.board').scrollIntoViewIfNeeded();const wb=await whyPage.locator('.board').boundingBox();await whyPage.touchscreen.tap(wb.x+wb.width*5.5/8,wb.y+wb.height*1.5/8);await whyPage.touchscreen.tap(wb.x+wb.width*6.5/8,wb.y+wb.height*1.5/8);await whyPage.locator('.quick-feedback .classification-icon').waitFor({timeout:120000});const why=whyPage.getByRole('region',{name:'Move explanation'});await why.getByRole('button',{name:/^Why /}).waitFor({timeout:120000});assert.equal(await why.getByTestId('why-preview-board').count(),0);await why.getByRole('button',{name:/^Why /}).click();await whyPage.waitForFunction(()=>{const imgs=[...document.querySelectorAll('[data-testid="why-preview-board"] img')];return imgs.length===3&&imgs.every(i=>i.complete&&i.naturalWidth>0);});await why.getByRole('button',{name:'Final position',exact:true}).click();await why.getByText(/Checkmate — White wins/).waitFor();assert.equal(await whyPage.locator('.move-counter').textContent(),'1 / 1 plies');await why.getByRole('button',{name:'Close explanation',exact:true}).click();assert.equal(await why.getByTestId('why-preview-board').count(),0);await whyPage.close();console.log('PASS lazy move explanation, correct piece images, mating final position and immutable game');
 // Verify the actual muxed file, not merely the WebAudio input or a declared audio track.
 const exportPage=await browser.newPage({viewport:{width:1280,height:800},acceptDownloads:true});
 await exportPage.goto(url);await exportPage.locator('.board').waitFor();
 await exportPage.locator('.board').scrollIntoViewIfNeeded();const eb=await exportPage.locator('.board').boundingBox();
 await exportPage.mouse.click(eb.x+eb.width*4.5/8,eb.y+eb.height*6.5/8);
 await exportPage.mouse.click(eb.x+eb.width*4.5/8,eb.y+eb.height*4.5/8);await exportPage.waitForFunction(()=>document.querySelector('.quick-move b')?.textContent==='e4',{},{timeout:15000});
 await exportPage.getByRole('button',{name:'Video',exact:true}).waitFor();
 await exportPage.locator('.quick-feedback .classification-icon').waitFor({timeout:120000});await exportPage.waitForFunction(()=>[...document.querySelectorAll('button')].some(b=>b.textContent.trim()==='Video'&&!b.disabled),{}, {timeout:120000});
 const threatPanel=exportPage.getByRole('region',{name:'Smart threat visualization'});await threatPanel.getByRole('button',{name:'Smart Analysis / Threats',exact:true}).click();const mini=threatPanel.getByTestId('smart-preview-board');await mini.waitFor();await exportPage.waitForFunction(()=>{const imgs=[...document.querySelectorAll('[data-testid="smart-preview-board"] img')];return imgs.length===32&&imgs.every(i=>i.complete&&i.naturalWidth>0);});await mini.locator('[data-square="e7"]').click();await mini.locator('[data-square="e5"]').click();await threatPanel.getByRole('button',{name:/Option 3/}).waitFor({timeout:120000});assert.equal(await exportPage.locator('.move-counter').textContent(),'1 / 1 plies');await threatPanel.getByRole('button',{name:'Final position',exact:true}).click();await threatPanel.getByText('End of preview · not a guaranteed game result',{exact:true}).waitFor();await threatPanel.getByRole('button',{name:'Close Smart Analysis',exact:true}).click();console.log('PASS independent animated Smart Analysis with three legal engine replies and loaded piece images');
 await exportPage.getByRole('button',{name:'Video',exact:true}).click();
 const dialog=exportPage.getByRole('dialog',{name:'Create video'});assert.equal(await dialog.getByLabel('Adaptive soundtrack · follow the game',{exact:true}).isChecked(),true);await dialog.getByRole('button',{name:'Preview build + drop (20s)',exact:true}).click();await dialog.getByRole('button',{name:'Stop preview',exact:true}).waitFor();await dialog.getByRole('button',{name:'Stop preview',exact:true}).click();await dialog.getByLabel('Music preset',{exact:true}).selectOption('stems');for(const name of ['melody','bass','drums','tension'])await dialog.getByLabel(name+' stem',{exact:true}).waitFor();await dialog.getByRole('button',{name:'Preview build + drop (20s)',exact:true}).click();await dialog.getByText('Choose all four aligned stems: melody, bass, drums and tension.',{exact:true}).waitFor();await dialog.getByLabel('Music preset',{exact:true}).selectOption('festival');assert.equal(await dialog.getByRole('button',{name:/Cinematic Shorts/}).getAttribute('aria-pressed'),'true');assert.equal(await dialog.getByLabel('Video board orientation',{exact:true}).inputValue(),'white');assert.equal(await dialog.getByTestId('video-side-preview').locator('[data-side]').first().getAttribute('data-side'),'b');await dialog.getByLabel('Video board orientation',{exact:true}).selectOption('black');assert.equal(await dialog.getByTestId('video-side-preview').locator('[data-side]').first().getAttribute('data-side'),'w');assert.equal(await dialog.getByLabel('Video board framing',{exact:true}).inputValue(),'full');assert.equal(await dialog.getByLabel('Piece movement speed',{exact:true}).inputValue(),'normal');assert.equal(await dialog.getByLabel('Learning hold',{exact:true}).inputValue(),'350');assert.equal(await dialog.getByLabel('Enable smart cinematic effects',{exact:true}).isChecked(),true);assert.equal(await dialog.getByLabel('Effect frequency',{exact:true}).inputValue(),'selective');await dialog.getByText('Customize effects per move or tactic',{exact:true}).click();await dialog.getByLabel('Effect trigger',{exact:true}).selectOption('Good');assert.equal(await dialog.getByLabel('Camera zoom',{exact:true}).isChecked(),false);await dialog.getByLabel('Camera zoom',{exact:true}).check();assert.equal(await dialog.getByLabel('Effect frequency',{exact:true}).inputValue(),'custom');await dialog.getByRole('button',{name:'Restore recommended defaults',exact:true}).click();await dialog.getByText('Customize effects per move or tactic',{exact:true}).click();await dialog.getByRole('button',{name:/Super Video/}).click();assert.equal(await dialog.getByRole('button',{name:'Action Highlights',exact:true}).getAttribute('aria-pressed'),'true');assert.equal(await dialog.getByLabel('Super Video quality',{exact:true}).inputValue(),'mobile');await dialog.getByRole('button',{name:'Full Gameplay',exact:true}).click();assert.equal(await dialog.getByRole('button',{name:'Full Gameplay',exact:true}).getAttribute('aria-pressed'),'true');await dialog.getByLabel('Super Video quality',{exact:true}).selectOption('hd');await dialog.getByRole('button',{name:'Action Highlights',exact:true}).click();await dialog.getByLabel('Super Video quality',{exact:true}).selectOption('mobile');await dialog.getByRole('button',{name:/Clean Review/}).click();
 const tmp=mkdtempSync(join(tmpdir(),'chess-audio-'));
 try{
  for(const format of ['webm','auto','cinematic','music-only','upload']){
   if(format==='cinematic'){await dialog.getByRole('button',{name:/Cinematic Shorts/}).click();assert.equal(await dialog.getByLabel('Cinematic preset',{exact:true}).inputValue(),'viral');await dialog.getByLabel('Cinematic speed',{exact:true}).selectOption('fast');assert.equal(await dialog.getByLabel('Cinematic clip',{exact:true}).inputValue(),'highlights');await dialog.getByLabel('Cinematic clip',{exact:true}).selectOption('smart');assert.equal(await dialog.getByLabel('Moves before',{exact:true}).inputValue(),'5');assert.equal(await dialog.getByLabel('Moves after',{exact:true}).inputValue(),'5');await dialog.getByRole('button',{name:'Add clip',exact:true}).click();await dialog.getByRole('button',{name:'Add clip',exact:true}).click();await dialog.getByRole('button',{name:'Merge clips',exact:true}).click();assert.equal(await dialog.locator('.highlight-clip').count(),1);assert.equal(await dialog.locator('.highlight-output button').count(),1);assert.equal(await dialog.locator('.highlight-mini-board img').count(),32);}
   if(format==='cinematic'){assert.equal(await dialog.getByLabel('Music preset',{exact:true}).inputValue(),'festival');assert.equal(await dialog.getByLabel('Beat sync mode',{exact:true}).inputValue(),'adaptive');assert.equal(await dialog.getByLabel('Smooth motion & speed ramping',{exact:true}).isChecked(),true);assert.equal(await dialog.getByLabel('Cinematic resolution',{exact:true}).inputValue(),'1080');assert.equal(await dialog.getByLabel('Automatic beat synchronization',{exact:true}).isChecked(),true);assert.equal(await dialog.getByLabel('Match the song drop to the strongest move',{exact:true}).isChecked(),true);assert.equal(await dialog.getByLabel('Feedback-based animation variation',{exact:true}).isChecked(),true);assert.equal(await dialog.getByLabel('Smart threat arrows in video',{exact:true}).isChecked(),true);await dialog.getByRole('button',{name:'Advanced Editor · Free Beta',exact:true}).click();const creator=dialog.getByRole('group',{name:'Advanced editor sections'});await dialog.getByRole('button',{name:'Black & Gold',exact:true}).click();await creator.getByRole('button',{name:'Timeline',exact:true}).click();await dialog.getByLabel('Move effect',{exact:true}).selectOption('lightning');await dialog.getByLabel('Custom move duration',{exact:true}).check();await dialog.getByLabel('Move caption',{exact:true}).fill('Watch closely');await dialog.getByRole('button',{name:'Open draft preview',exact:true}).click();await dialog.getByTestId('creator-preview').waitFor();await dialog.getByRole('button',{name:'Play draft',exact:true}).waitFor();await exportPage.waitForFunction(()=>{const c=document.querySelector('[data-testid="creator-preview"]');return c&&c.getContext('2d').getImageData(180,320,1,1).data[3]>0;});await dialog.getByRole('button',{name:'Close draft preview',exact:true}).click();await creator.getByRole('button',{name:'Presets',exact:true}).click();await dialog.getByLabel('Preset name',{exact:true}).fill('Test creator');await dialog.getByRole('button',{name:'Save preset',exact:true}).click();assert.ok(await exportPage.evaluate(()=>localStorage.getItem('chess-creator-presets-v1').includes('Test creator')));await dialog.getByRole('button',{name:'Test creator',exact:true}).click();console.log('PASS advanced creator theme, timeline, visual preview and local preset');}
   if(format==='music-only'||format==='upload'){await dialog.getByLabel('Background music',{exact:true}).setChecked(true);await dialog.getByLabel('Wooden move & event sounds',{exact:true}).setChecked(false);if(format==='upload'){await dialog.getByLabel('Cinematic resolution',{exact:true}).selectOption('720');await dialog.getByLabel('Music preset',{exact:true}).selectOption('upload');const wav=Buffer.alloc(44+16000*2);wav.write('RIFF');wav.writeUInt32LE(wav.length-8,4);wav.write('WAVEfmt ',8);wav.writeUInt32LE(16,16);wav.writeUInt16LE(1,20);wav.writeUInt16LE(1,22);wav.writeUInt32LE(16000,24);wav.writeUInt32LE(32000,28);wav.writeUInt16LE(2,32);wav.writeUInt16LE(16,34);wav.write('data',36);wav.writeUInt32LE(32000,40);for(let i=0;i<16000;i++)wav.writeInt16LE(Math.round(6000*Math.sin(2*Math.PI*220*i/16000)),44+i*2);await dialog.getByLabel('Upload local music',{exact:true}).setInputFiles({name:'test-original.wav',mimeType:'audio/wav',buffer:wav});}}
   if(format==='upload')await dialog.getByLabel('Cinematic FPS',{exact:true}).selectOption('60');await dialog.getByLabel('Video format',{exact:true}).selectOption(format==='auto'?'auto':'webm');
   // Test move sounds in isolation, so a music bed cannot mask missing move effects.
   if(format==='webm'||format==='auto')await dialog.getByLabel('Background music',{exact:true}).setChecked(false);else if(format==='cinematic')await dialog.getByLabel('Background music',{exact:true}).setChecked(false);
   await dialog.getByRole('button',{name:/^(Create video|Render again)$/}).click();
   await dialog.locator('video').waitFor({timeout:180000}).catch(async e=>{throw Error('Precision export: '+(await dialog.innerText())+' '+e.message);});
   const pending=exportPage.waitForEvent('download');await dialog.getByRole('link',{name:'Download video'}).click();const download=await pending;
   assert.match(download.suggestedFilename(),/^White-Pawn-to-e4/);assert.match(download.suggestedFilename(),/_[0-9]{4}-[0-9]{2}-[0-9]{2}_[0-9]{2}-[0-9]{2}-[0-9]{2}(?:_[0-9]+)?\.(?:mp4|webm)$/);const path=join(tmp,format+'-'+download.suggestedFilename());await download.saveAs(path);
   const probe=JSON.parse(execFileSync('ffprobe',['-v','error','-show_streams','-show_format','-of','json',path],{encoding:'utf8'}));
   assert.ok(probe.streams.some(s=>s.codec_type==='video'),'missing video stream');if(!['webm','auto'].includes(format)){const stream=probe.streams.find(s=>s.codec_type==='video');assert.equal(stream.width,format==='upload'?720:1080);assert.equal(stream.height,format==='upload'?1280:1920);}
   assert.ok(probe.streams.some(s=>s.codec_type==='audio'),'missing audio stream');const fps=format==='upload'?60:30,frames=JSON.parse(execFileSync('ffprobe',['-v','error','-select_streams','v:0','-show_packets','-show_entries','packet=pts_time','-of','json',path],{encoding:'utf8',maxBuffer:10000000})).packets.map(p=>Number(p.pts_time)).sort((a,b)=>a-b);assert.ok(frames.length>0);for(let i=0;i<frames.length;i++)assert.ok(Math.abs(frames[i]-frames[0]-i/fps)<.002,'nonconstant frame timestamp '+i);assert.ok(Math.abs(frames.length/fps-Number(probe.format.duration))<.15,'frame count differs from duration');console.log('PASS fixed '+fps+' FPS '+frames.length+' packets');const duration=Number(probe.format.duration);assert.ok(Number.isFinite(duration)&&duration>0,'invalid duration metadata');const packetProbe=JSON.parse(execFileSync('ffprobe',['-v','error','-show_packets','-show_entries','packet=pts_time,duration_time','-of','json',path],{encoding:'utf8',maxBuffer:10000000}));const packetEnd=Math.max(...packetProbe.packets.map(p=>Number(p.pts_time)+Number(p.duration_time||0)).filter(Number.isFinite));assert.ok(Math.abs(packetEnd-duration)<.4,'duration metadata differs from packet timestamps: '+duration+' vs '+packetEnd);console.log('PASS validated duration '+duration+' seconds');
   const pcm=execFileSync('ffmpeg',['-v','error','-i',path,'-map','0:a:0','-ac','1','-ar','16000','-f','s16le','-'],{maxBuffer:10000000});
   let peak=0;for(let i=0;i+1<pcm.length;i+=2)peak=Math.max(peak,Math.abs(pcm.readInt16LE(i)));
   assert.ok(pcm.length>32000&&peak>100,'silent or empty decoded audio: '+peak);
   console.log('PASS '+format+' exported video contains audible decoded audio; peak '+peak+'; '+probe.streams.filter(s=>s.codec_type==='audio').map(s=>s.codec_name).join(','));
  }
 }finally{rmSync(tmp,{recursive:true,force:true});await exportPage.close();}
 process.env.STUDY_URL=url;await import('./study-ui.mjs');
}finally{await browser?.close();server.kill();}
