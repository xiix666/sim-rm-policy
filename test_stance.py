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
    p.select_option('#quickPose select','2')
    p.check('#quickPose input')
    p.fill('#custom','守点')
    p.click('#add')
    assert ev("now().robots[3].pose===2&&now().robots[3].enhanced")
    assert p.locator('#enhance').bounding_box()['width'] >= 20
    p.reload()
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
      F[50].robots[3].pose===2 && now().decision==='守点'""")
    p.reload()
    ev('openPlan(library[0])')
    assert p.locator('#steps .posePicker input').first.is_checked()
    assert p.locator('#steps .posePicker select').last.input_value()=='3'
    b.close()
    print('OK')
