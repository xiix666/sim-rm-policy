# RM27 哨兵决策模拟器

在二维赛场中模拟红蓝双方的移动、交战、补给和资源变化，编辑单车决策，导出连续的协议观测与哨兵决策。规则和车辆行为为仿真近似，不能替代官方裁判系统。

## 离线运行

在项目根目录用 Python 3.10 或更高版本执行以下命令，无需安装第三方包。

```sh
python build_demo.py
```

双击生成的 RM27.html，用 Edge 或 Chrome 打开。该文件可单独复制。自定义决策保存在浏览器本地，移动文件或更换浏览器时可能无法读取旧设置。

## 源码与数据

- demo.template 包含界面和主循环。match.js、motion.js、zones.js、sight.js 负责比赛行为、移动和空间判断。
- plans.js 和 controls.js 负责决策编辑与操作。systems.js、rune.js、objectives.js、economy.js 负责比赛机制。
- assets 保存从 RMUC 2027 规则手册 V1.0.0 图 4-36 和协议整理表提取的底图与字段。日常构建直接使用这两个资源。
- 如需更新资源，将文件名包含“规则”的对应版本 PDF 放在项目根目录，准备 outputs/rm27obs/哨兵与雷达可读信息.xlsx，安装 pymupdf 和 openpyxl 后执行 python extract_assets.py。
- intent.json、pace.json、timing.json 是已拟合的参数。可选的 train_intent.py、train_pace.py、fit_timing.py、fit_motion.py 和 fit_station.py 接收 RMUC 2026 SQLite 数据库路径作为首个参数，部分脚本依赖 numpy。没有 motion.json 时使用内置运动参数。仓库不含原始比赛数据库。

## 回归测试

先构建页面，再从项目根目录执行各个 test_*.py 脚本。Windows 优先使用默认安装的 Edge，其他环境可安装 Playwright Chromium。

```sh
python -m pip install playwright
python -m playwright install chromium
python test_feedback.py
python test_demo.py
```

## 哨兵标注

红 7 的进攻、回家防御和原地等待均可在全局决策中编辑。保存同名决策即可更新。面板中的“仅标注”保留仿真轨迹，“标注并执行”从当前帧开始执行，修改历史仿真时自动创建分支。全局决策栏中的执行按钮同样采用所选标注范围。

- 单帧仅修改当前帧。可单独清除或覆盖某帧，也可更新本帧的姿态标签。
- 指定区间包含起止帧，以 0 为第一帧。后写的标注仅覆盖选中的区间。
- 从本帧起覆盖到比赛结束。浏览器会记住这一选择，切回单帧即可逐帧修订。
- 尚未生成的帧将在仿真推进时应用预设标注。保存工程保留这些设置，导出数据仍仅包含已生成帧。

未标注帧的三个输出均为空。旧工程中已经保存的标签会原样保留。

红 7 快捷标签和双方 7 号的每个决策步骤均可选姿态与强化。步骤开始时申请切换，冷却期间自动等待切换，移动继续。强化额度用完后以普通姿态执行。选择保持当前不会发出新姿态指令。

默认导出红 7 的 decision、pose（1 进攻、2 防御、3 移动）和 enhanced（1 强化、0 普通）。后两项是当前请求的标签，无请求时为 null（CSV 留空）。实际生效状态见 fields 中的 0x020D。取消勾选“姿态标签”即可导出原格式。
