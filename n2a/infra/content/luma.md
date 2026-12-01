# 面向 Agent 时代的 OS UI/UX 设计

> 主线整合候选：原版默认，小艺可选。此页截图来自整合前 `.7` 演示，只解释设计，不作为当前构建验收。最新状态见[整合清单](../../../planning/MAIN_INTEGRATION.md)。

**用户掌握方向，系统承担过程。** 把分散在应用里的变化，整理成看得懂的局面、可判断的建议和有下文的行动；需要继续或改主意时，一句话就能接上。

[查看小艺只读回放](/studio.html?review=reference&ui=xiaoyi-v3&task=luma-world-task&stage=8&surface=home) · [设计规范](../../design-system/MASTER.md) · [实现与验证状态](../../../planning/STATUS.md)

<div class="product-gallery" role="region" tabindex="0" aria-label="历史参考中的三个主要界面">
<figure><img src="../../../planning/2026-11-11/reference/product-ui/home.webp" alt="当前桌面：鸿蒙风格应用图标、时间和服务卡，底部四个常用应用下方是小艺输入胶囊" width="684" height="1520"><figcaption><strong>桌面 · 随时发起</strong><span>熟悉的应用入口，加上随手可用的小艺。</span></figcaption></figure>
<figure><img src="../../../planning/2026-11-11/reference/product-ui/overview.webp" alt="负一屏：关注三榜、工作结论、金融走势、生活到达时间、日程和后台进展共享同一玻璃界面" width="684" height="1520"><figcaption><strong>负一屏 · 掌握局面</strong><span>主桌面右滑进入，重要结论先到眼前。</span></figcaption></figure>
<figure><img src="../../../planning/2026-11-11/reference/product-ui/notifications.webp" alt="通知中心：日期时间、折叠的此刻与允许全部，来源消息下方紧邻小字建议和允许按钮" width="684" height="1520"><figcaption><strong>通知 · 及时判断</strong><span>看见变化，也看见可采取的下一步。</span></figcaption></figure>
</div>

<p class="product-caption">下图保留整合前小艺 V3 `2026.11.11.7` 的历史界面截图，可点击放大。采集于 2026-11-11，画面日期来自模拟场景；新闻、持仓等为虚构数据，回放中的操作不会执行。</p>

<span id="1-设计目标-减少总负担"></span><span id="2-系统界面-各有分工-共享现场"></span>

## 1. 总览：从信息堆叠，到判断与下一步

用户不必自己拼接“会议改期、预览失败、回家路程和家人安排”。系统应先讲清**发生了什么、对我有什么影响、接下来怎样**，再按需展开依据和行动。

<div class="product-feature">
<figure class="product-phone"><img src="../../../planning/2026-11-11/reference/product-ui/work-detail.webp" alt="从总览工作卡展开的详情：建议将 Atlas 演示提前，保留回家与晚餐安排；飞书草稿可查看，等待用户决定" width="684" height="1520"><figcaption>点击总览中的“工作”，进入同一事项的详情。</figcaption></figure>
<div class="product-explanation">
<p class="product-eyebrow">同一场景 · Atlas 演示</p>
<h3>先给结论，展开有依据。</h3>
<ol class="product-steps">
<li><strong>识别影响</strong><p>18:30 的演示与 18:20 出发冲突；预览仅 48／52 项通过。</p></li>
<li><strong>给出策略</strong><p>建议改到 17:40–18:10，保留回家路程和 19:00 晚餐，准备录屏作为备用。</p></li>
<li><strong>留下明确的下一步</strong><p>先征询 Maya；确认后再改日历。草稿已呈现，尚未代发消息。</p></li>
</ol>
<p class="product-aside">总览保持简洁，长拟稿和操作进入详情。信息是否有价值，要看它是否帮助用户判断，以及事情是否有人继续跟进。</p>
</div>
</div>

**每个领域有自己的视觉重点。** 关注呈现三个自选榜单的首条动态，金融用曲线和仓位边界解释变化，生活突出到达时间，后台展示产物与阻塞。模块可插拔、位置稳定；丰富和精简共享后台能力，密度在设置里管理。

<span id="3-三个关键交互"></span>

## 2. 通知：先看要做什么，细节按需展开

<figure class="product-closeup"><img src="../../../planning/2026-11-11/reference/product-ui/notification-closeup.webp" alt="通知局部：来源消息下方呈现短动作请求，右侧小蓝色允许；完整回复点击展开" width="609" height="330"><figcaption>上方通知界面的局部放大：来源、变化、短动作请求和操作处于同一连续表面。</figcaption></figure>

<div class="product-principles">
<div><b>01</b><strong>事情一眼看懂</strong><p>短标题突出变化，实际收件人与来源清楚可见。</p></div>
<div><b>02</b><strong>允许一个清楚的动作</strong><p>“回复可以到家”“回复资料已收到”紧邻小“允许”，不让长拟稿占满通知。</p></div>
<div><b>03</b><strong>需要时再核对措辞</strong><p>点开查看完整回复，直接修改并允许；复杂方案先展开，“此刻”只保留“允许全部”。</p></div>
</div>

**把阅读负担留给系统，把判断留给用户。** 紧凑行说明要做什么，通常 12–18 个汉字、尽量不超过 20 个全宽字；完整稿件按需展开，不截取正文冒充摘要。长回复本身不必增加一次点击，关键条件与承诺却不能省略。

允许绑定明确对象与当前提案版本；来源和实际收件人不一致时先核对。用户改稿后显示“发送修改后的回复”，展开核对后即可允许，不再重复确认。普通信息没有多余请求；**拟好不等于已发送**，结果以回执为准，失败或不确定时保留现场。

## 3. 表达意图：就在原处，继续这件事

“发消息，或按住说话”是各系统页面共有的入口。点按后，原胶囊直接成为输入框并随键盘抬升；需要完整对话时再进入小艺，继续同一组事项。

<div class="product-gallery product-gallery-pair" role="region" tabindex="0" aria-label="原地输入与完整对话">
<figure><img src="../../../planning/2026-11-11/reference/product-ui/typing.webp" alt="在通知中心原有输入胶囊中输入妈妈先别回，演示改到五点四十；键盘抬升，通知现场仍在，未跳转聊天页" width="684" height="1520"><figcaption><strong>原地输入</strong><span>保留当前通知和条件，直接说出变化；本图只试写，未发送。</span></figcaption></figure>
<figure><img src="../../../planning/2026-11-11/reference/product-ui/chat.webp" alt="完整小艺对话页：问候、相同的妈妈和 Atlas 项目组建议、后台结论和可展开的对话记录" width="684" height="1520"><figcaption><strong>完整对话</strong><span>主动进入后继续查看同一批建议与历史，不需要重新交代。</span></figcaption></figure>
</div>

多轮交互的目标是保留已有条件，只修改相关部分。系统应结合上下文理解对象，核对已发生的动作；只有影响执行的重要歧义才询问。收到、处理中、等待、失败和完成要准确区分，未解决的问题不能随提示一起消失。

<span id="4-一致性与可控性"></span>

## 4. 界面背后：四个循环，一份共同现场

<div class="product-model" role="group" aria-label="目标架构示意，尚非完整实现证明">
<p class="product-eyebrow">目标机制 · 设计示意</p>
<div class="product-model-flow">
<div><b>理解变化</b><span>消息、资料、日程<br>关联到同一件事</span></div><i aria-hidden="true">→</i>
<div><b>持续负责</b><span>记住条件与承诺<br>协调资源和下一步</span></div><i aria-hidden="true">→</i>
<div><b>执行核验</b><span>按权限推进<br>检查真实结果</span></div><i aria-hidden="true">→</i>
<div><b>适时呈现</b><span>重点、例外与结果<br>按参与偏好汇报</span></div>
</div>
<div class="product-model-ground"><strong>共享现场</strong><span>事实 · 目标版本 · 草稿 · 授权 · 执行回执</span></div>
<p class="product-aside">新变化再次进入循环；用户随时可以改主意。界面不要求用户管理多个 Agent 之间的分歧。</p>
</div>

持续委托需要可理解的责任边界，例如“日常协作交给你，价格和合同先问我”。**授权、参与意愿和汇报方式分别管理**，偏好学习不能暗中扩大权限。好的体验应减少阅读、交代、审核、核查与返工的总负担，而不是让许可请求无处不在。

<span id="5-原型与落地边界"></span>

## 5. 当前能看什么，下一步验证什么

| 层次 | 当前边界 |
| --- | --- |
| 设计基线 | 历史小艺 V3 `2026.11.11.7`；各系统入口共用短动作请求，完整可改稿按需展开 |
| 这组截图 | 小艺 V3 `2026.11.11.7`，同一 Luma 全景剧本的只读回放；展示短动作请求与按需展开 |
| 已有实现 | 模拟运行中的通知、提案、直接改稿、版本审批、简报和回执，以及原地输入与页面连续性 |
| 仍待完整验证 | 真实模型闭环、持久责任、完整跨事项协调、真实连接器、系统隐私、真机与长期体验 |

本次整合保留主线默认 Agent 提示、通话和 PAB；UI 选择不改变执行权限。飞书统一读取主线 `phoneApps.feishu`，两种 UI 不维护第二份事实。[截图来源与版本](../../../planning/2026-11-11/reference/product-ui/sources.json)可核对。[历史 Luma 总图](design-history.md)继续独立保留，不混作当前实现截图。

进一步阅读：[现行设计规范](../../design-system/MASTER.md) · [UI 实现契约](../../docs/design/optional-ui-contracts.md) · [长期架构提案](../../docs/design/optional-ui-contracts.md#6-scenarios-evidence-and-deferred-scope)。


本地新增的统一日历、DeepSeek 与回滚兼容状态见 [2026-11-12 同步记录](../../../planning/2026-11-12/同步主线UI与保留本地功能.md)。
