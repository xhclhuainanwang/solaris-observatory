# 航天器历史轨道

数据来自 [NASA/JPL Horizons](https://ssd.jpl.nasa.gov/horizons/manual.html)，下载于 2026 年 12 月 12 日。任务日期来自每条记录的 NASA 任务主页、补充链接和 Horizons 目标说明。数据署名为 NASA/JPL Solar System Dynamics。所列样本仅供科学教育与历史回放，无 NASA 认可或导航保证。

## 数据契约

- `dist/missions.json` 内有 14 条任务档案，11 条含轨迹，余下 3 条仅含历史事件。59 个时间轴条目中，57 个是任务事件，2 个是近地轨道样本时间窗。
- `events` 采用 UTC 日历日、相关天体键、中文标题、英文标题。天体键只用于定位相关对象。例如收到信号时关联地球，绝不表示飞行器已回到地球。事件时刻与轨道采样互相独立，时间轴上有记录并不保证相同日期有轨道样本。
- `samples` 每一行依次为 JDTDB、x、y、z、vx、vy、vz，日心几何量，黄道 J2000，km 和 km/s。没有光行时、光行差或姿态。没有把 UTC 日期直接作为 TDB 返回。转入质心系需加上同一 TDB 时刻太阳的质心状态。仅可在首尾采样点之间插值。
- `forecastSince` 记录两艘旅行者号最后跟踪日的后一天，之后的轨道主要来自外推。此前仍有早期任务近似段。其他任务此键为空，不能据此断定每个采样点都来自实测。先驱者号为早期轨道模型拼接，国际空间站和哈勃望远镜为 TLE 解。
- UTC 日历日有时与美国当地日期不同。先驱者十号发射时间取自 Horizons 的 UTC 记录，旅行者二号飞掠土星日期依据 NASA《Deep Space Chronicle》世界时。旅行者二号穿越日球层顶采用 JPL 任务页，旅行者一号发射日采用 NASA 任务页。
- 文件保留全部 39,681 个源历元。位置分量保留 0.001 km，速度分量保留 0.0000001 km/s。这一数值精度只表示文件舍入。不同任务的时间间隔从 3 分钟至 15 天，飞掠、近拱点与发动机变轨可能严重欠采样，不用于测量最小距离、撞击预测或导航。

## 复验

从项目根目录执行以下离线校验。Python 3.10 及以上，只需标准库。

```sh
python3 -B tools/missions/verify.py
```

`audit.json` 收录请求地址、API 版本、目标内核、修订日期、原响应与成品 SHA256、首尾历元和舍入误差。该批 API 的 JSON 签名为 1.2。处理器检查签名和输出字段。日后获得的数据可能因 JPL 更新轨道而改变，响应中的生成时间也会改变原始哈希。

复核采用把中间一点剔除、用前后点三次 Hermite 插值再与该点比较的办法。检验间距是实际采样周期的两倍，报告里的中位及最大误差仅诊断欠采样，无法给出真实轨道误差上界。两艘旅行者号早期及先驱者号飞掠附近误差尤其大。例如先驱者十号剔点检验的最大偏差约 702 万公里。国际空间站和哈勃在同一检验下最大偏差均低于 0.5 km。这里没有评估 TLE 本身的跟踪误差。

## 重新取数

仅在确需更新时执行。遵守 [SSD 服务规范](https://ssd-api.jpl.nasa.gov/doc/index.php) 和 [Horizons 参数约定](https://ssd-api.jpl.nasa.gov/doc/horizons.html)。将 HORIZONS_CONTACT 设为有效的联系邮箱或联系页 URL，全程一次一个请求，切勿同时运行其他 SSD 自动任务。指定一个本机缓存目录，脚本自动跳过已有文件。若有错误，先核查服务和缓存后再决定是否重试。客户端不嵌入 NASA API。

```sh
python3 -B tools/missions/cache.py /tmp/solaris-horizons
python3 -B tools/missions/build.py /tmp/solaris-horizons
python3 -B tools/missions/verify.py
```
