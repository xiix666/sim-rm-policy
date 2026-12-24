from pathlib import Path
from playwright.sync_api import sync_playwright
from browser_config import edge_path

with sync_playwright() as pw:
    b=pw.chromium.launch(executable_path=edge_path)
    p=b.new_page()
    p.set_default_timeout(3500)
    p.goto(Path('RM27.html').resolve().as_uri())
    ev=p.evaluate
    assert ev("library.filter(x=>x.i===3).length===3")
    p.select_option('#planList',label='红7 · 进攻')
    p.click('#planEdit')
    p.select_option('[data-k=place]','当前位置')
    p.select_option('[data-k=aim]','不射击')
    p.click('#planSave')
    p.reload()
    p.select_option('#labelMode','run')
    p.locator('#dec button',has_text='进攻').click()
    ev("seek(3)")
    assert ev("now().robots[3].aim==='不射击'&&!now().robots[3].path.length")
    p.select_option('#labelMode','label')
    ev("""fresh(defaults,27)
    const steps=[{place:'当前位置',aim:'不射击',action:'无',until:'持续执行',stance:{pose:2,enhanced:true}}]
    library.unshift({i:3,name:'守桥',steps},{i:7,name:'蓝方巡行',steps})
    refreshPlans();seek(12);seek(4)
    window.before=JSON.stringify(F.map(f=>f.robots));window.branches=B.length""")
    assert '蓝方巡行' not in p.locator('#dec [data-plan]').all_text_contents()
    p.locator('#dec [data-plan]',has_text='守桥').click()
    assert ev("""B.length===branches&&F.length===13&&JSON.stringify(F.map(f=>f.robots))===before&&
        F.every((f,t)=>t===4?row(t,true).decision==='守桥'&&row(t,true).pose===2&&row(t,true).enhanced===1:
        !f.decision&&row(t,true).pose===null&&row(t,true).enhanced===null)""")
    p.select_option('#quickPose select','3')
    p.click('#updatePose')
    assert ev("row(4,true).pose===3&&library[0].steps[0].stance.pose===2")
    p.click('#next')
    p.locator('#dec button',has_text='进攻').click()
    p.click('#back')
    p.click('#clearLabel')
    assert ev("!F[4].decision&&F[5].decision==='进攻'&&F.length===13")
    p.select_option('#labelMode','run')
    p.locator('#dec [data-plan]',has_text='守桥').click()
    ev("seek(10)")
    assert ev("""B.length===branches+1&&F[4].decision==='守桥'&&F[10].robots[3].plan.name==='守桥'&&
        F.slice(5).every(f=>f.decision===null)&&B[branches-1][5].decision==='进攻'""")
    ev("seek(1);labelFrame('回家防御',null)")
    assert ev("!B[branches-1][1].decision")
    b.close()
    print('OK')
