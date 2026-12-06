import {PNG} from 'pngjs';
import assert from 'node:assert/strict';
import {spawn} from 'node:child_process';
import {once} from 'node:events';
import {setTimeout as delay} from 'node:timers/promises';
import {chromium} from 'playwright-core';

const binary = process.argv[2];
async function checkPaint(page) {
  const {width, height, data} = PNG.sync.read(await page.screenshot());
  let lit = 0;
  // Exclude the title bar and look for foreground pixels in the planner itself.
  for (let i=64*width*4; i<width*height*4; i+=4) {
    if (data[i]>110 && data[i+1]>110 && data[i+2]>110) lit++;
  }
  assert.ok(lit>500, 'Planner content was black in the rendered frame: ' + lit);
}
async function run(restored) {
  const app = spawn(binary,['--remote-debugging-port=9323'],{stdio:'inherit'});
  const exited = once(app,'exit');
  let browser;
  try {
    for(let i=0;i<60&&!browser;i++){
      if(app.exitCode!==null || app.signalCode)throw Error('Path exited during startup');
      try{browser=await chromium.connectOverCDP('http://127.0.0.1:9323',{timeout:1500});}
      catch{await delay(400);}
    }
    assert.ok(browser,'Path did not open');
    const context=browser.contexts()[0];
    const page=context.pages()[0]||await context.waitForEvent('page');
    await page.waitForURL('path2://app/');
    await page.locator('.pw-mac .pw-plus').waitFor();
    assert.equal(await page.locator('.pw-caption').isVisible(),false);
    assert.equal(await page.evaluate(async()=>(await window.pathDesktop.accounts.status()).configured),true);
    assert.equal(await page.evaluate(async()=>(await window.pathDesktop.updates.status()).supported),false);
    await checkPaint(page);
    if(!restored){
      await page.keyboard.press('Meta+t');
      assert.equal(await page.locator('.pw-tab:not([inert])').count(),2);
      await page.locator('[data-nav="projects"]').first().click();
      const tabs=page.locator('.pw-open');
      await tabs.nth(0).click();
      await page.waitForFunction(()=>view==='today' && !PathPortrait.transition && PathPortrait.points.length>0);
      await tabs.nth(1).click();
      await page.waitForFunction(()=>view==='projects' && !PathPortrait.transition);
      await checkPaint(page);
      await page.keyboard.press('Meta+w');
      assert.equal(await page.locator('.pw-tab:not([inert])').count(),1);
      const ok=await page.evaluate(()=>{
        const board={id:uid(),name:'Mac desktop smoke',nodes:[],edges:[]};
        data.canvases.push(board);
        if(!save())return false;
        view='canvas';canvasId=board.id;render();return true;
      });
      assert.ok(ok);
      await page.locator('#canvas-space').waitFor();
    }else{
      await page.locator('#canvas-space').waitFor();
      assert.equal(await page.locator('.pw-tab.current .pw-name').textContent(),'Mac desktop smoke');
    }
    console.log(restored?'PASS saved canvas and active tab after relaunch':'PASS native startup, Mac chrome, command shortcuts, account configuration and canvas save');
  }finally{
    await browser?.close();
    if(app.exitCode===null&&!app.signalCode)app.kill('SIGTERM');
    await exited;
  }
}
await run(false);
await run(true);
