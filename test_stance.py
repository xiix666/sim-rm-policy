import csv, io, json
from pathlib import Path
from playwright.sync_api import sync_playwright
from browser_config import edge_path

with sync_playwright() as pw:
    b = pw.chromium.launch(executable_path=edge_path)
    p = b.new_page()
    p.set_default_timeout(3500)
    p.goto(Path('RM27.html').resolve().as_uri())
    ev = p.evaluate
    ev("fresh(defaults,27)")
    p.select_option('#labelMode','run')
    p.select_option('#quickPose select','2')
    p.check('#quickPose input')
    p.fill('#custom','守点')
    p.click('#add')
    assert ev("now().robots[3].pose===2&&now().robots[3].enhanced")
    assert p.locator('#enhance').bounding_box()['width'] >= 20
    p.reload()
    p.select_option('#labelMode','run')
    p.get_by_role('button', name='守点', exact=True).click()
    assert ev("now().robots[3].pose===2&&now().robots[3].enhanced")
    p.click('#planNew')
    p.select_option('#planCar','1')
    assert p.locator('#steps .posePicker').is_hidden()
    p.select_option('#planCar','7')
    p.fill('#planName','两段姿态')
    p.select_option('#steps .posePicker select','1')
    p.check('#steps .posePicker input')
    p.click('#planAdd')
    p.locator('#steps .posePicker select').last.select_option('3')
    p.locator('#steps [data-k=until]').last.select_option('持续执行')
    p.click('#planGo')
    assert ev("now().robots[7].pose===1&&now().robots[7].enhanced")
    ev('seek(51)')
    assert ev("""F[1].robots[7].posePending && F[49].robots[7].pose===1 &&
      F[50].robots[7].pose===3 && !F[50].robots[7].enhanced &&
      F[50].robots[3].pose===2 && now().decision===null && F[0].decision==='守点'""")
    ev("requestPose(now().robots[3],{pose:1,enhanced:false},n,now());requestPose(now().robots[3],{pose:3,enhanced:true},n,now())")
    assert ev("row(n,true).pose===null")
    ev("labelFrame('转移',now().robots[3].poseOrder)")
    assert ev("now().robots[3].pose===1&&row(n,true).pose===3")
    for fmt in ('jsonl','json','csv'):
        p.select_option('#format',fmt)
        with p.expect_download() as dl:
            p.click('#save')
        data=dl.value.path().read_text(encoding='utf-8-sig')
        if fmt=='csv':
            rows=list(csv.DictReader(io.StringIO(data)))
            assert (rows[-1]['pose'],rows[-1]['enhanced'])==('3','1')
        else:
            rows=json.loads(data) if fmt=='json' else [json.loads(line) for line in data.splitlines()]
            assert rows[-1]['pose']==3 and rows[-1]['enhanced']==1
            assert rows[0]['pose']==2 and rows[1]['pose'] is None and len(rows[1]['fields'])==211
    p.uncheck('#poseLabels')
    with p.expect_download() as dl:
        p.click('#save')
    assert len(next(csv.reader(io.StringIO(dl.value.path().read_text(encoding='utf-8-sig')))))==212
    p.reload()
    ev('openPlan(library.find(x=>x.i===7))')
    assert p.locator('#steps .posePicker input').first.is_checked()
    assert p.locator('#steps .posePicker select').last.input_value()=='3'
    b.close()
    print('OK')
