from pathlib import Path
import json,base64,pymupdf,openpyxl
root=Path(__file__).parent
pdf=pymupdf.open(next(root.glob('*规则*.pdf')))
img=next(t[0] for t in pdf[58].get_images() if t[2]==1203)
bg=base64.b64encode(pdf.extract_image(img)['image']).decode()
book=openpyxl.load_workbook(root/'outputs/rm27obs/哨兵与雷达可读信息.xlsx',read_only=True)
def rows(i):return book.worksheets[i].iter_rows(min_row=4,values_only=True)
groups={r[0]:[r[1],r[4],r[6],[]] for r in rows(0)}
def add(code,name,note='',link=''):
    groups['0x'+code[-4:]][3].append([name,note,link])
for code,obj,name,off,size,note,_ in rows(1):
    link=''
    if code in ['0x0A01','0x0A02']:link='蓝'+obj[0]+('h' if code.endswith('2') else name[-1])
    add(code,obj+' · '+name,f'{note} / B{off} / {size} B',link)
for code,side,off,bits,name,note,_ in rows(2):add(code,name,f'{note} / B{off} bit {bits}')
for side,code,off,bits,name,note,_ in rows(3):add(code,name,f'{note} / B{off} bit {bits}')
for code,fields in {
'0001':'比赛类型 比赛阶段 阶段剩余时间(s) UNIX时间',
'0002':'胜负结果','0003':'R前哨血量 B前哨血量 己方基地血量 对方基地血量 己方累计控制度 对方累计控制度 己方减对方总伤害差',
'0104':'判罚等级 违规机器人ID 次数','0105':'剩余时间(s) 最近命中对象 累计次数 当前目标',
'0201':'本机ID 等级 上限血量 每秒冷却 热量上限 底盘功率上限 初速度上限 云台供电 底盘供电 发射机构供电',
'0202':'缓冲能量(J) 17mm热量 42mm热量','0203':'测速模块朝向(°)',
'0204':'回血(%) 冷却增量 防御(%) 负防御(%) 攻击(%)',
'0206':'模块ID 血量变化类型 命中序号 局部x(mm) 局部y(mm)',
'0207':'弹丸类型 机构ID 频率(Hz) 初速度(m/s)',
'0208':'17mm允许发弹量 42mm允许发弹量 己方剩余金币 堡垒储备额度',
'0301':'子内容ID 发送者ID 接收者ID 自定义内容','0303':'目标x(m) 目标y(m) 按键 对方ID 来源ID','0311':'自定义指令'
}.items():
    for name in fields.split():add(code,name)
for i in '1347':
    add('0003','红'+i+'血量','','红'+i+'h')
    for a in 'xy':add('0203' if i=='7' else '020B','红'+i+'位置'+a+'(m)','','红'+i+a)
add('0201','本机血量','','红7h')
assert len(groups)==27 and all(v[3] for v in groups.values())
groups.pop("0x0209")
print(sum(len(v[3]) for v in groups.values()))

assets = root / "assets"
assets.mkdir(exist_ok=True)
(assets / "arena.jpg").write_bytes(base64.b64decode(bg))
(assets / "fields.json").write_text(json.dumps(groups, ensure_ascii=False, indent=2), encoding="utf8")
