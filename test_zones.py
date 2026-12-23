from browser_config import edge_path
from pathlib import Path
from playwright.sync_api import sync_playwright

with sync_playwright() as pw:
    browser = pw.chromium.launch(executable_path=edge_path)
    page = browser.new_page()
    errors = []
    page.on('pageerror', lambda e: errors.append(str(e)))
    page.goto(Path('RM27.html').resolve().as_uri())
    ev = page.evaluate
    ev('fresh(defaults,27)')
    ev("""()=>{
      for(let i=0;i<8;i++){
        const side=i>>2,bot=now().robots[i]
        for(const [k,x,y] of [[0,2,1.5],[1,13.18,8.1],[2,2.45,7.5],[3,1.2,14.5]]){
          for(const team of [0,1]){
            const [u,v]=pointAt(team,x,y),illegal=k>=2||side!==team
            if(!!forbidden(i,u,v)!==illegal)throw Error([i,k,u,v,'mask'])
            const path=route(bot,u,v,i)
            if(!!path===illegal)throw Error([i,k,u,v,'path'])
            if(!path)continue
            let a=bot.x,b=bot.y
            for(const [c,d] of path){
              if(!zoneClear(i,a,b,c,d))throw Error([i,k,c,d,'transit'])
              a=c;b=d
            }
          }
        }
        const [x,y]=pointAt(side,2.45,8.7)
        if(!forbidden(i,x,y)||terrain(x,y)===1)throw Error('base clearance')
        const [u,v]=pointAt(1-side,3.8,1.5)
        if(!forbidden(i,u,v))throw Error('supply clearance')
        const [l,m]=pointAt(1-side,11,8.1),[r,s]=pointAt(1-side,14.6,8.1)
        if(zoneClear(i,l,m,r,s))throw Error('overflight')
      }
    }""")
    ev("""()=>{
      for(const i of [1,5]){
        const [x,y]=pointAt(1-(i>>2),12,9.7),[u,v]=pointAt(1-(i>>2),12,6.2)
        const r={x,y,lane:0},path=route(r,u,v,i,grid.slice())
        if(!path)throw Error('no detour')
        let a=x,b=y
        for(const [c,d] of path){
          if(!zoneClear(i,a,b,c,d))throw Error('detour crossed boundary')
          a=c;b=d
        }
        const bot=now().robots[i],old=bot.x
        change(i,...worksite(i<4?4:0),bot.h,bot.cap)
        if(now().robots[i].x!==old)throw Error('placed in opposing zone')
      }
    }""")
    page.check('#mask')
    assert page.is_visible('#zoneKey')
    assert '红7' in page.inner_text('#zoneKey')
    page.click('#planNew')
    page.select_option('#planCar','5')
    page.locator('.pick').first.click()
    assert '蓝3' in page.inner_text('#zoneKey')
    page.keyboard.press('Escape')
    assert '红7' in page.inner_text('#zoneKey')
    page.select_option('#planCar','1')
    page.fill('#planName','禁区测试')
    page.select_option('[data-k=place]','地图坐标')
    page.fill('[data-k=x]','14.82')
    page.fill('[data-k=y]','6.9')
    page.click('#planSave')
    assert '蓝方装配禁区' in page.inner_text('#planError')
    assert not errors,errors
    print('OK')
    browser.close()
