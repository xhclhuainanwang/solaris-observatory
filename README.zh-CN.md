# SOLARIS 2.0.4 | 本地运行与续作

从 [GitHub 发布页](https://github.com/xhclhuainanwang/solaris-observatory/releases/tag/v2.0.4) 下载并解压 SOLARIS_2.0.4.zip。进入含 dist 和 tools 的目录后执行

    python -m http.server 8080 --bind 127.0.0.1 --directory dist

Windows 可将 python 换为 py。在现代桌面浏览器访问 http://127.0.0.1:8080/ 。不需要 npm、外部 API 或在线纹理。直接双击 index.html 会受到浏览器模块与 fetch 策略限制。离线包不含独立发布的演示视频。

使用说明和数值验证见 dist/downloads/SOLARIS_Report.html。来源、文件 SHA-256、单位和样本区间见 dist/downloads/SOLARIS_Data.json。数据较大，启动时请等待星历解码完成。

## 结构

- dist/astro.js 管理状态向量、历元、自转与观测。dist/ephem 是 DE440s 缓存和 Chebyshev 求值器。
- dist/app.js、ui.js 和 pages.js 处理路由、界面状态、时间与交互。scene.js 和 render.js 完成空间投影、相机、像素光照、环面与阴影。Three.js 用于透视相机和坐标投影，主场景的近景、星空、轨道、带区和地图天体优先采用 WebGL 2，兼容模式和独立截图保留 CPU 逐像素求交。
- dist/atlas.js 为地形、档案与对比。dist/instruments.js 负责历史回放、任务规划和虚拟望远镜。
- dist/physics.js 提供纯计算接口。worker.js 运行隔离的多体模拟。lab.js、science.js 与 planetary.js 负责不同实验视图。
- dist/lib 含本地前端依赖及许可证。dist/maps/credits.json 记录每项素材及修改。发布衍生作品请保留署名、资料链接和各项使用条件。
- tools/de 与 tools/missions 各有独立 README 和复验步骤。tools/catalog.py、small.py、fetch_maps.py 用于重取数据。更新时检查来源格式及条款，按 JPL 规范串行获取，勿将抓取脚本放在浏览器端。

## 离线复验

    node tools/test.mjs
    python -B tools/missions/verify.py
    python -B tools/verify_maps.py

第一项建议使用 Node 24，第三项需要 numpy 和 Pillow。完整 SPK 对照另需原核和 CSPICE，见 tools/de/README.md。tools/validation.json 是本次执行结果。运行时间取决于主机。浏览器可在数据管理页再次检查纹理。

## 2.0.4 卫星入影、月火地形和大气图层

- 在探索页选择木星或土星，再点卫星系统。在观测卫星列表切换目标，点击曲线定位时刻，或查找下次入影。时间超出缓存后可点「前往 Horizons 时段」。搜索遇到较长区间会分批让出主线程。进入另一个卫星面板会取消原搜索。
- dist/ephem/sat.js 将木星、土星及 13 颗卫星相对各自系统质心的 Horizons 状态与 DE440s 组合。有效期从 2026-11-01 至 2027-03-01 零时 TDB。超出或加载失败时母星退回系统质心，卫星回到平均根数近似。边界处可能发生跳变，不宜跨段做差。dist/satellite.js 计算卫星中心的几何遮挡，母星视为球体，环和光行时未计。
- 地球近景可独立切换动态云层和极光，点击极光视角移向极区。云纹平流和发光椭圆均为示意。时间暂停时图层也暂停。
- 月球与火星百科的「自动精细」模式按需加载 45° 分块，静止后查看格网标签。dist/relief.js 最多缓存 12 块。网络异常、校验失败或缺少 DecompressionStream 时使用基础格网。导出的 step_deg 列为本次测线格距，单位为度。图像远处可能混用基础格网。地形精度菜单可强制基础格网。
- 离线复验运行 node tools/observatory.mjs。tools/observatory.json 给出逐天体残差、地标高度和入影时间。脚本使用 Node 24，读取随包数据。
- 仅在重新获取原始数据时需要联网、Python、numpy、Pillow 和 curl。按顺序执行以下命令，分别使用单独的空目录。Horizons 请求串行，响应格式、数据版本或散列变化时需要重新验证。勿把缓存目录发布到网站。

    python -B tools/moon_cache.py cache/moons
    python -B tools/moon_build.py cache/moons
    python -B tools/relief.py cache/elevation
    node tools/observatory.mjs > tools/observatory.json
    node tools/manifest.mjs

## 2.0.3 地形测线和交互性能

天体百科选择月球或火星，向下滚动到局部地形与测线。选择地标后可远眺、回到地标或拖动转向和移动。测线上点击或拖动，或通过下方滑块选取距离。移至采样点会以该点重新出发，仍使用原航向角。CSV 包含初始方位角、球面弧长、纬度、东经和双线性插值高程。地形渲染会调整高度夸张，图表和导出不受影响。

探索页打开设置，选择记录 10 秒性能，然后持续旋转、缩放或播放。再次打开设置导出 JSON。每组按后端、目标、视图和画质区分，画质 0、1、2 对应节能、自动和高画质。只统计相邻同组活动帧，静止间隔排除。摘要显示有效间隔最多的一组。文件包含帧开始相对时间、主线程场景计算及提交时间、渲染缓冲区尺寸和 WebGL 调用数。采样未覆盖完整 GPU 管线。数据只在当前页面内存中保留，刷新即清空。

dist/survey.js 负责地形交互和剖面。dist/terrain.js 为球面投影和地形光栅化。dist/terrain-worker.js 在后台处理当前帧，繁忙时仅保留最近一次待处理视角。浏览器不支持 Worker 时同步绘制。地形和阴影按原格网插值，不增加实测分辨率。光晕、晨昏带与雾气是视觉近似。

运行 node tools/survey.mjs 和 node tools/record.mjs 可复验。前者调用 python 与 Pillow 解码贴图。tools/survey.json 保留 2.0.3 的历史结果。可选的旧版基线来自 c7d773a942ce727931f41286e021e482c4dd3f87 的 dist/render.js。复测新旧对比时，将旧文件复制到 dist/old-render.js，运行 node tools/survey.mjs ../dist/old-render.js。每组预热 3 次后，地形取 5 次中位数，球体取 17 次中位数。相同主机上的时长也会波动。

## 2.0.2 连续缩放与地图绘制

在探索页近景中退出剖面，使用滚轮、双指或数字键 1 至 5，依次定位到近景、卫星尺度、内太阳系、外太阳系、奥尔特云。近景中选择不同天体可观看 2.15 秒加速转场。Esc 跳过，Backspace 返回上一天体。设置中可选即时切换天体。跨天体镜头只用于导航。屏幕中的目标大小由可用空间和缩放倍率共同确定。云团和带区表示示意分布。

dist/navigation.js 负责对数距离缓动和四元数姿态插值。dist/mapgpu.js 为参考椭圆和示意点群分别提交一批绘制。dist/field.js 提供相同分布的 CPU 后备计算。复验时运行 node tools/navigation.mjs、python -B tools/check_gpu.py。前者结果记录在 tools/navigation.json，后者对独立 EGL 上下文执行像素检查。浏览器中的实际 WebGL 2 交互帧率尚待实机验证。tools/performance.json 保留 2.0.1 的微基准作为历史参考。

## 2.0.1 渲染更新

按 P 开关性能面板。自动画质在运动中调整分辨率，闲置后恢复清晰图像。高画质固定较高的像素倍率。节能档在交互时限制帧率。设置中可指定 Canvas 2D。帧率按实际渲染的帧间隔计算，跳过超过一秒的中断。JS 是主线程生成和提交场景的耗时，GL 计数不含 Canvas 2D。MiB 仅估算常驻图形纹理和 mipmap 的大小。

dist/gpu.js 和 shaders.js 负责图形上下文、星表缓冲、光照与光环。dist/decode.js 使用 Worker 逐项解码。dist/orbit.js 按偏近点角参数化椭圆。dist/perf.js 统计帧间隔和调整分辨率。离线测试可运行 node tools/performance.mjs 和 python tools/check_gpu.py。后者需要 Linux Mesa EGL 及 GLES 3。

## 续作记录

已保存七个页面及全部运行数据、测试和预处理脚本。基线测试及边界见报告。优先实测桌面显卡上的交互帧率、飞行长按、移动端窄屏、磁层面板绘图与 4K 导出。下一阶段可用高频 SPK 替换飞掠和近卫星段，用姿态核替换平均自转模型，细化着陆区地形、接入带时间戳的天气资料和真实航天器模型。科学精度改进应先提供独立验证，不能仅提升显示小数位。
