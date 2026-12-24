from pathlib import Path
from playwright.sync_api import sync_playwright
from browser_config import edge_path

with sync_playwright() as pw:
    b = pw.chromium.launch(executable_path=edge_path)
    p = b.new_page(viewport={"width": 1366, "height": 768})
    p.goto(Path("RM27.html").resolve().as_uri())
    ev = p.evaluate
    ev("""fresh(defaults,27)
    Object.assign(now().robots[1],{shot:0,target:5,confirmedShot:0})
    Object.assign(now().robots[5],{shot:0,target:1})
    render()""")
    assert p.locator('#shots span').all_text_contents()==['红3 → 蓝3 ✓','蓝3 → 红3']
    assert ev("document.documentElement.scrollWidth<=innerWidth")
    assert p.locator('#custom').bounding_box()['y']<700
    p.select_option('#view',index=1)
    assert not p.inner_text('#shots')
    p.select_option('#view',index=0)
    ev('seek(5)')
    assert not p.inner_text('#shots')
    assert ev("""[1,3,5,7].every(d=>{
      const chance=(v,still)=>shotChance({v,still},d)
      const values=[chance(0,3),chance(0,2),chance(0,1),chance(0,0),chance(1,0),chance(2,0),chance(3,0)]
      return values[0]<=.93&&values[6]>=.3&&values[0]>values[5]&&
        values.every((x,i)=>!i||values[i-1]>=x)
    })""")
    assert ev("""()=>{
      const odds=[.8,1,1.5,2,2.5,3,5,7].map(d=>shotChance({v:0,still:3},d))
      return odds[1]>.8&&Math.abs(odds[5]-.443)<1e-6&&odds.every((x,i)=>!i||x<odds[i-1])
    }""")
    b.close()
    print('OK')
