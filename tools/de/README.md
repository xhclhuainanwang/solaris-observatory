# SOLARIS · 行星与月球星历

## 原始资料

[NASA/JPL NAIF 的 DE440s 原始 SPK 文件](https://naif.jpl.nasa.gov/pub/naif/generic_kernels/spk/planets/de440s.bsp)来自 2020 年 6 月 25 日积分的 DE440，NAIF 目录中的文件日期为 2020 年 12 月 21 日。本项目于 2026 年 12 月 12 日获取并按[官方校验表](https://naif.jpl.nasa.gov/pub/naif/generic_kernels/spk/planets/aa_checksums.txt)比对 MD5。原始文件 MD5 为 `3917ee56769db332790c751e2168843d`，SHA-256 为 `c1c7feeab882263fc493a9d5a5b2ddd71b54826cdf65d8d17a76126b260a49f2`。

数据来自观测约束下的数值积分与拟合。压缩缓存由本项目制作，NASA/JPL 未对本网站进行认证。遵循 [NAIF 署名与引用说明](https://naif.jpl.nasa.gov/naif/credit.html)，再使用时请保留原始资料来源、版本及变换说明。主要科学参考为 [Park et al., AJ 161, 105, 2021](https://doi.org/10.3847/1538-3881/abd414)，SPK 文件格式见 [NAIF SPK Required Reading](https://naif.jpl.nasa.gov/pub/naif/toolkit_docs/C/req/spk.html)。

## 覆盖边界与接口

- 输入为 TDB 儒略日，首尾均包含。范围为 JD 2396752.5 至 2506352.5，即 1849 年 12 月 26 日 00 时至 2150 年 1 月 22 日 00 时 TDB。UTC 日期需另行转换。
- 输出为以太阳系质心为原点的 ECLIPJ2000 几何状态，前三项单位为 km，后三项单位为 km/s。此处不加光行时、光行差、引力偏折、岁差或章动。
- `sun`、`mercury`、`venus`、`earth`、`moon` 分别对应 10、199、299、399、301。该核中水星与金星的本体中心恰与各自系统质心一致。`emb` 为地月质心 3。`mars`、`jupiter`、`saturn`、`uranus`、`neptune`、`pluto` 分别给出系统质心 4 至 9。`ssb` 恒为零向量。靠近行星时，系统质心与本体中心偏差可能显著影响测距和掩星预测。
- 浏览器通过同源 HTTP 加载三个本地分块，共 9,360,525 字节。安全上下文使用 Web Crypto 核对各分块 SHA-256，其他环境至少核对长度。加载失败时 `init()` 抛出异常。未完成加载、未知 ID 或时刻越界时 `state()` 返回 `null`。`status()` 返回 idle、loading、ready 或 error。

从网站 dist 目录下的模块调用示例

```js
import { init, state, range } from './ephem/ephem.js'
await init()
const earth = state('earth', 2451545.0)
const moon = state('moon', 2451545.0)
const distanceKm = Math.hypot(...moon.slice(0, 3).map((x, i) => x - earth[i]))
console.log(range, distanceKm)
```

## 数据处理与数值方法

保留原始 SPK type 2 的全部时段、各段多项式阶数和原始 4、8、16 或 32 日分段长度。按每个系数量化步长 0.000001 km 四舍六入、五取偶至整数。分量按记录、轴、升幂次序，以逐阶变长的带符号大端整数保存。每个整数均小于 JavaScript 的安全整数上限。系数索引、分块长度和校验值见 `dist/ephem/index.js`。

归一化时间为 x = 2 Δt / h − 1，Δt 为记录起点后经历时间，h 为段长。位置按 T₀ = 1、T₁ = x、Tₙ₊₁ = 2x Tₙ − Tₙ₋₁ 的切比雪夫递推求值。速度由同一递推式直接求导，乘以 2 / h，h 用秒。地心与月心由地月质心及月球相对地月质心的坐标重建，地心相对坐标为月球相对坐标乘以 −1 / EMRAT。核中地月质量比为 81.30056822149722。原始分量使用 J2000 赤道方向，将位置与速度绕 x 轴旋转 −84381.448 角秒得到 SPICE ECLIPJ2000 方向。

## 复现与检验

在 tools/de 目录下运行以下命令。测试环境为 Python 3.12 和 Node.js 24。浏览器使用无需 Python，不会访问 NASA 的实时接口。

```bash
python -m pip install numpy==2.3.5 jplephem==2.24 spiceypy==8.4.0
curl -fL https://naif.jpl.nasa.gov/pub/naif/generic_kernels/spk/planets/de440s.bsp -o de440s.bsp
python pack.py de440s.bsp
python verify.py de440s.bsp
```

交叉验证直接调用浏览器使用的模块，与独立 CSPICE 对未压缩文件的求值比较。详见[验证结果](validation.md)。同一星历之间的软件一致性检验无法评估星历模型本身对真实天体位置的不确定度。
