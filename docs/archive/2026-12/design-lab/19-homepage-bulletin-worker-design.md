# 19 · 首页重要更新消息队列（Log + Worker 聚合方案）

> 历史记录 · 2026-12 档案。原有方案与验收范围见正文。当前路由和工作流程以 [架构说明](../../../architecture.md) 为准。

> **设计目标**：取消首页独立的 Gallery 双图预览，在首页中部恢复左右均衡的双栏布局——**左侧固定呈现最新单篇随笔，右侧以极简细线名录（5 行定长队列）呈现全站「重要更新动态」**；动用审计日志与 Console Worker 实现自动聚合与静默刷新，**严禁事无巨细刷屏**。

---

## 一、什么才算「重要更新」（拒绝事无巨细的白名单与聚合规则）

原始的 `audit_events` 与 Git 提交包含大量日常维护噪音（登录会话、草稿保存、错别字修订、单册书目连续入库等）。消息队列必须经过**里程碑过滤 + 时间窗合并（Coalescing）**：

| 更新类别 | 触发源（Log / Worker） | 过滤与合并规则（拒绝碎屑化） | 呈现文案范式 | 跳转目标 |
| :--- | :--- | :--- | :--- | :--- |
| **随笔首发 (`essay`)** | `post_publications`（首次公开快照）与正式非草稿文章 | 仅记录首次公开发表；忽略后续勘误修订；自动排除已在左侧高亮展示的第 1 篇最新随笔（避免左右重复）。 | `HojaさんへのSkebリクエスト：Weiserの魔女姿` | `/essays/[slug]` |
| **书室入库 (`library`)** | `data/library/ingest-YYYY-MM-DD.json` 批次日志 + `uploads (kind='ebook', review_state='approved')` | **72 小时滑动窗口合并**：连续数日的多批入库自动累加为单条消息（如 11-21 入库 284 册 + 11-22 入库 95 册 → 合并为 1 条 `379 册`），且单次零星微调（`< 10 册`）不单独刷屏。 | `书室新增收录 379 册藏书` | `/library` |
| **画廊上新 (`gallery`)** | `documents (kind='gallery', access='public', state='published')` + 资源目录日志 | **48 小时滑动窗口合并**：单幅上新直接点名作品；同批次上新多幅则合并计数。 | 单幅：`画廊新增《Telysta · 中亚风格服饰》`<br>多幅：`画廊新增《Mirelle · 礼魂插画》等 3 幅作品` | 单幅：`/gallery#[id]`<br>多幅：`/gallery` |
| **资源归档 (`resource`)** | `archives` / `resources` 目录新增公开条目 | 仅在新归档整套文献或工具集时入列，单卷内部微调不入列。 | `资源库归档《元素法典》` | `/resources/[slug]/` |
| **手动置顶公告 (`pin`)** | Console 站长手动发布的重要站点里程碑（可选） | 仅超级管理员显式勾选“同步至首页动态”时写入。 | `新增电子书模块` | 指定路径 |

### 多栏目防挤压配额（Anti-Monopoly Quota）
在 5 条定长队列中，若近 90 天内存在书室批次入库、画廊上新或资源库归档记录，则普通单篇随笔最多占据 **3 席**，自动为跨栏目里程碑保留 **2 席**，随后整体按日期倒序排列——确保高产写作周也不会把「新增 379 册藏书」或「新增插画」挤出首页视野。

---

## 二、双层架构：SSR 静态首帧基线 + Console Worker 边缘缓存队列

1. **构建期静态基线（已在 `design-lab` 完整实现）**
   - [bulletin.ts](file:///Users/weiser/Code/TelystaBlog/design-lab/src/data/loaders/bulletin.ts) 直接只读聚合仓库内的 `data/library/ingest-*.json`、公开随笔、画廊条目与资源目录，在 HTML 首帧直接输出 5 条定长消息队列（**零骨架屏闪烁、零 CLS 布局偏移、无 JS 亦可完整浏览**）。
2. **运行期 Worker 接口契约（已在 [site-bulletin.json.ts](file:///Users/weiser/Code/TelystaBlog/design-lab/src/pages/api/site-bulletin.json.ts) 验证，生产环境对接 `workers/console`）**
   - 接口路径：`GET /api/bulletin?limit=5`（公开只读，无需 Cookie 鉴权，严格过滤 `access = 'public'` 且 `state = 'published'`）。
   - 边缘缓存头：`Cache-Control: public, max-age=60, s-maxage=300, stale-while-revalidate=3600`——由 Cloudflare 边缘节点缓存 5 分钟，首页高并发访问几乎**零 D1 读取消耗**；当站长在 Console 审批通过新画作或新一批电子书时，无需等待全站静态重构建，5 分钟内首页右侧消息队列即可静默完成增量更新。
   - 生产合并时的 D1 视图 / 查询逻辑（待合入主站阶段再写入 `workers/console`）：
     - 在 `workers/console` 新增轻量表 `site_bulletins (id TEXT PRIMARY KEY, kind TEXT, title TEXT, href TEXT, event_date TEXT, weight INTEGER DEFAULT 1, created_at INTEGER)`，仅在 `preparePostPublication`（首次发布）、`uploads` 批量审批通过、或站长手动登记里程碑时按 48h/72h 窗口 `UPSERT` 聚合计数。
