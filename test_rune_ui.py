from browser_config import edge_path
from pathlib import Path
from playwright.sync_api import sync_playwright
with sync_playwright() as pw:
    b=pw.chromium.launch(executable_path=edge_path)
    p=b.new_page()
    p.goto(Path('RM27.html').resolve().as_uri())
    ev=p.evaluate
    p.click('#planNew')
    for i in range(8):
        p.select_option('#planCar',str(i))
        assert p.locator('[data-k=action] option',has_text='装配').count()==(0 if i%4 else 4)
        assert p.locator('[data-k=until] option',has_text='装配完成').count()==(0 if i%4 else 1)
        if not i%4:
            p.select_option('[data-k=action]','装配一级')
        else:
            assert p.locator('[data-k=action]').input_value()=='无'
    p.fill('#planText','蓝3 经济：装配一级')
    p.click('#planParse')
    assert '只有 1 号' in p.inner_text('#planError')
    p.click('#planClose')
    ev("fresh(defaults,27);j=1;Object.assign(now().teams[0],{larger:true,arms:8,rings:66,groups:4});runeGroup(now(),0,0);render()")
    assert p.inner_text('#rune0')=='红方 · 小符 0 次 · 大符 1 次 · 平均 8.3 环'
    assert p.inner_text('#runeBuff')=='大符 · 攻击 ×2 · 防御 +25% · 冷却 ×3 · 剩余 45 秒'
    ev('j=5;render()')
    assert p.is_hidden('#runeBuff')
    ev("j=1;Object.assign(now().teams[0],{larger:false,arms:5,rings:0,groups:4});runeGroup(now(),0,0);render()")
    assert '经验 ×2' in p.inner_text('#runeBuff')
    ev('j=3;render()')
    assert '经验' not in p.inner_text('#runeBuff')
    ev('now().teams[0].energyEnd=0;render()')
    assert p.is_hidden('#runeBuff')
    b.close()
    print('OK')
