# 潮汐日历助手 V2.7
免费静态 PWA。潮汐经验推算与天气模型风险提示均不替代正式调度。
## 模块
js/tide.js 日期及潮汐；flood.js 汛期；risk.js 风险规则；storage.js 本地存储；weather.js 气象工具；app.js 界面与业务编排；css/app.css 样式；sw.js 离线资源；version.json 版本。
## 验收记录
已通过 JS 语法、静态 DOM ID 检查、730天农历转换有效性和汛期边界检查。尚未完成真实浏览器、iOS/安卓、流量、天气接口、PNG图标、自动化持续集成和完整回归验收。发布前应补齐。
## 版本路线
V2.7 底层质量；V2.8 智能分析；V2.9 体验；V3.0 成熟维护。禁止无关模块。

## 第二阶段
新增 charts.js、water.js、version.js、flood-ui.js；离线缓存覆盖全部10个JS模块。3660天农历转换、汛期边界、部分风险规则、静态引用和语法检查通过。tests/core.cjs 可重复执行。真实浏览器、真机、PNG图标、实际流量及完整回归仍待验收。
