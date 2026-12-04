# 脑 CT 空间学习器（本地原型）

## 新增：无需上传的纯网页学习版

当前推荐入口为 `docs/index.html`，包含四分区界面、128 个内置公开头颈 CT 展示层面、可旋转的脑区及血管示意、底部层面进度条、功能与供血说明。双击即可使用，无 Python 后端和外部网页依赖。前交通动脉、双侧后交通动脉均有引线标注。部署到 GitHub Pages 见 `WEB_DEPLOY.md`；以下保留的 Python 说明仅针对早期本机 DICOM 原型。

CT 样本并非已确认的正常片，期相未核实；新增实验性 CT–CerebrA 仿射参考定位，未经专业验证；真实皮层来自另一标准表面，血管来自独立 MRA 样本，不表示可靠的个体解剖匹配。不能用于诊断。网页内已加入真实小脑、脑干及深部结构，可展开、透视、隔离并放大。详细边界见 `docs/README.md`。

[![Geometry checks](https://github.com/HD9237/brain-ct-learning/actions/workflows/test.yml/badge.svg)](https://github.com/HD9237/brain-ct-learning/actions/workflows/test.yml)

源代码仓库：https://github.com/HD9237/brain-ct-learning 。在线部署入口选择 `public_app.py`（仅合成演示）；本机使用 `app.py` 可读取自己的 DICOM。详细步骤见 `DEPLOY.md`。上传源码不等于已有在线运行网址。

## 可行性与技术选择

采用 Python 3.11/3.12 + pydicom + NumPy + Streamlit + Plotly。无需数据库、云服务或显卡；浏览器显示二维 CT 和可旋转的三维模型。优先实现稳定的单帧轴位 DICOM 读取和物理坐标切面同步，不训练识别模型。

重要边界：蓝色切面使用真实 DICOM LPS 坐标；脑外形、脑区及血管是手绘几何示意，并非医学图谱，也未与患者配准。初始模型仅放在视野中心，可人工平移。不能根据模型与切面的交点断言患者图像中某像素属于某脑区或血管。真正的患者级对应需要分割、配准和专业验证，超出本原型。

## Windows 安装与启动

1. 从 https://www.python.org/downloads/ 安装 Python 3.12（启用 Python launcher）。
2. 双击 `setup.bat`，首次联网安装依赖。
3. 双击 `start.bat`，浏览器打开 http://127.0.0.1:8501 。保持命令窗口开启，结束时按 Ctrl+C。

也可手动运行（macOS/Linux 将激活步骤换成 `source .venv/bin/activate`）：

```powershell
py -3.12 -m venv .venv
.venv\Scripts\python.exe -m pip install -r requirements.txt
.venv\Scripts\python.exe -m streamlit run app.py --server.address 127.0.0.1 --browser.gatherUsageStats false
```

## 使用自己的 CT

从影像系统导出完整、已获授权的脑平扫轴位 DICOM 序列，保留几何信息。不要使用截图、JPEG 或报告 PDF。将文件放在本机文件夹，在侧栏输入完整路径，点击加载，选择序列，再点击打开。程序不依据文件名或 InstanceNumber 排序，而按 ImagePositionPatient 和 ImageOrientationPatient 计算位置。显示各层独立位置，支持轻度倾斜与层面平移，不将其假装为规则体积。

支持经典单帧灰度 CT；不支持 Enhanced CT 多帧、非轴位、混合方向/尺寸。重复切面会拒绝；不均匀层距会提示。压缩影像需可用解码器，失败时可从影像系统导出未压缩 DICOM。大序列可能耗用较多内存，建议先使用单个常规脑序列。程序不自动判断是否增强，请自行选择平扫序列。

拖动切片滑块，或聚焦滑块后按左右方向键逐层浏览；当前版本不使用图像区域鼠标滚轮切层，三维区域滚轮用于缩放。调整窗宽窗位查看图像。图像保留原始采集像素方向，边缘标签由 DICOM 方向计算，不能假定屏幕左侧永远是患者右侧。常规轴位一般为屏幕左 R、右 L、上 A、下 P。

无数据时点击“合成测试体”可试用所有控件。它是算法生成的椭球测试体，绝不是公开患者 CT，也不能用于解剖训练。无需下载患者样本即可检查操作。

## 血管与功能

选择 A1/A2、M1/M2、P1/P2，显示对应手绘血管及位置说明；还包括双侧颈总、颈内、颈外、椎动脉及基底动脉。省略部分交通动脉、小脑动脉与穿支，颈内动脉颅内各段和椎动脉 V1–V4 未细分。头部扫描不覆盖颈部时，颈部血管仍仅作为教学拓扑显示。

支持额叶、顶叶、颞叶、枕叶、岛叶、丘脑、基底节、内囊、海马、胼胝体、小脑、脑干的选择和主要功能说明；这不是覆盖每个脑回、核团或 Brodmann 区的完整功能图谱。示意体积可重叠，不是分区边界。功能具有网络性和个体差异。

平扫无法可靠标注患者实际血管段，不做血管识别、闭塞检测、灌注或供血区预测；患者血管需结合 CTA/MRA 等由专业人员评估。A1/M1 是血管分段；ASPECTS 的 M1–M6 是不同的评分区。此软件不是医疗器械，不能用于诊断、治疗或手术导航。

## 本地数据与故障

影像从本地路径读取到进程内存，无影像上传接口，不持久化患者信息；不要将服务绑定到公网，不共享带敏感信息的截图。关闭服务可结束进程。缺少几何标签时应重新导出，不能凭文件名补造坐标。

三维渲染依赖浏览器 WebGL；空白时更新浏览器、启用硬件加速。依赖为兼容版本范围，尚未锁定所有平台版本。运行 `python -m unittest discover -s tests -v` 可测试几何、HU 和拒绝异常数据的行为。

## 资料

- DICOM 几何标准：https://dicom.nema.org/dicom/2013/output/chtml/part03/sect_c.7.html
- pydicom HU 转换：https://pydicom.github.io/pydicom/stable/reference/generated/pydicom.pixels.apply_rescale.html
- Streamlit：https://docs.streamlit.io/
- NINDS 脑基础：https://www.ninds.nih.gov/health-information/public-education/brain-basics
- ACA：https://www.ncbi.nlm.nih.gov/books/NBK27396/
- MCA：https://www.ncbi.nlm.nih.gov/books/NBK27374/
- 脑血供：https://www.ncbi.nlm.nih.gov/books/NBK532297/
- 颈动脉：https://www.ncbi.nlm.nih.gov/books/NBK545238/

本项目是可运行的教学原型；真实 CT 验证与临床准确性验证均未完成。

开发检查包括合成 DICOM 的排序、HU 转换、切面角点、重复/非轴位拒绝，以及公开演示加载、切片切换、血管和脑区选择。未使用真实患者数据验证，自动页面测试也不等于人工检查所有浏览器的三维画面。
