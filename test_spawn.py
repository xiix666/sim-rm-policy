from pathlib import Path
from browser_config import edge_path
from playwright.sync_api import sync_playwright
pw=sync_playwright().start()
b=pw.chromium.launch(executable_path=edge_path)
p=b.new_page(viewport={'width':1440,'height':880},device_scale_factor=1)
p.set_default_timeout(3500)
p.on('pageerror',lambda e:print('ERROR',e))
p.goto(Path('RM27.html').resolve().as_uri())
ev=p.evaluate
click=p.click
fill=p.fill
sel=p.select_option
try:
    click('#reset')
    assert not p.inner_text('#spawnError')
    fill('#startX3','2.22')
    fill('#startY3','9.02')
    click('#create')
    assert '间距' in p.inner_text('#spawnError')
    fill('#startX3','2.45')
    fill('#startY3','7.5')
    click('#create')
    assert '禁区' in p.inner_text('#spawnError')
    click('#defaultSpawn')
    click('#routes .carRow:nth-child(4) button')
    rect=p.locator('#spawnMap').bounding_box()
    p.mouse.click(rect['x']+rect['width']*5/28,rect['y']+rect['height']*9/15)
    click('#create')
    assert '启动区' in p.inner_text('#spawnError')
    assert ev("defaultStarts().every(([x,y],i)=>insideLaunch(i,x,y)&&!insideLaunch((i+4)%8,x,y))")
    assert not ev("insideLaunch(3,4.1,7.5)")
    fill('#startX3','3.8')
    fill('#startY3','7.1')
    fill('#startX7','22')
    fill('#startY7','8')
    click('#create')
    assert '蓝7' in p.inner_text('#spawnError')
    fill('#startX7','24.19')
    fill('#seed','27')
    click('#create')
    assert not p.is_visible("#config"),p.inner_text("#spawnError")
    assert ev('now().robots[7].x===24.19&&now().robots[7].y===8&&Math.abs(now().robots[3].x-3.8)<.1&&now().robots[3].seed===27')
    ev('change(3,5.2,6.4,400,2.7)')
    assert ev('now().robots[3].x===3.8')
    ev('seek(10)')
    click('#reset')
    assert p.input_value('#startX7')=='24.19'
    click('#cancel')
    assert ev('n===10')
    print('OK')
finally:
    b.close()
    pw.stop()
