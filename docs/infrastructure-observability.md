# Telysta 流量与成本观测

以[2026-11-30 审计](infrastructure-audit-2026-11-30.md)为第一份基线。本流程只读取统计，现有 Cloudflare Web Analytics、GraphQL 和 Worker Logs 足以起步。监控脚本不要求独立服务器或数据库。

## 维护快照

对限定的 Telysta zone 申请 Zone Analytics Read，对对应账户申请 Account Analytics Read。若控制台把 R2 指标归入 Workers/R2 资源权限，先验证已有 token 能力，再单独增加只读权限。保持凭据在系统密钥管理器或环境变量中。不要把 token 插入命令历史、Git、截图、浏览器脚本和公开产物。批准前不新建长期凭据或自动化任务。

```sh
# 在已载入 TELYSTA_CF_ZONE_ID、TELYSTA_CF_ACCOUNT_ID 和
# TELYSTA_CF_ANALYTICS_TOKEN 的私有终端执行。
umask 077
mkdir -p .tmp/infrastructure
node scripts/infrastructure-snapshot.mjs > .tmp/infrastructure/latest.json
node scripts/infrastructure-snapshot.mjs --days=14 --end=2026-11-30T15:00:00+08:00 \
  > .tmp/infrastructure/2026-11-30-14d.json
```

默认取完整的上一北京时间日。对照组固定同一 `start` 与 `stop`，建议按周留一份 7 日或 14 日快照。文件包含聚合和错误状态，部分数据集失败时脚本保留其他结果并返回非零。使用 `--print-plan` 可在没有令牌的情况下检查查询。字段失败先核对 token、套餐、保留期和账号，不用 0 填充未知值。样本太小或聚合重复变化时，把窗口拆成自然日并保留查询版本、样本字段和上限信息。百分位不跨天直接平均。

[GraphQL 最小权限](https://developers.cloudflare.com/analytics/graphql-api/getting-started/authentication/api-token/) · [GraphQL 限制](https://developers.cloudflare.com/analytics/graphql-api/limits/) · [ABR 采样的解释](https://developers.cloudflare.com/analytics/faq/graphql-api-inconsistent-results/)

| 指标 | 数据集及口径 |
| --- | --- |
| 访问响应、流量、缓存 | Zone `httpRequestsAdaptiveGroups`，筛 `requestSource=eyeball`。按主机、status、cacheStatus 分组，分别呈现严格 HIT 与 HIT+REVALIDATED。保持 HTTP 响应数量、带宽、缓存和源站请求四个口径。 |
| 404 和 5xx | 给主站、文件域、素材域与独立子站分别做小表。排除内部 `earlyHintsCache` 与 Worker 子请求，保留真实用户侧 503/522。记录 499 但单独看客户端取消。 |
| 机器人 | `verifiedBotCategory` 可读。结合 host、文件路径、HTTP 方法、status、UA、每地址或时段的聚合读量。空类别记未分类。Bot Score、Bot Management Decision、Referer Host 和 ASN 字段在部分测试中被拒，需按实际权限记录，不能用国家或笼统关键词填补。 |
| PV / Visits 与体验 | 主域 `rumPerformanceEventsAdaptiveGroups` 与 `rumWebVitalsEventsAdaptiveGroups`。记录屏幕设备、事件数、LCP/INP/CLS P75。PV、Visits、真人、活跃设备各自是不同指标。Edge Visits 只用于网络流量背景。 |
| 范围请求和 PDF 带宽 | Zone 按文件域、`/books/` 与 `.pdf` 后缀，200、206、416、429分开。URL 查询参数不写进日常快照。区分返回的边缘字节、R2 下载和对象尺寸。 |
| R2 读写和存储 | Account `r2OperationsAdaptiveGroups` 按桶、actionType、status，GET/HEAD 分开。 `r2StorageAdaptiveGroups` 为窗口峰值样本，账单用日峰值的月均。R2 网关下载和本地下载的口径不同，小于 100 KiB 的 R2 bandwidth 传输不纳入该数据集。 |
| P50 / P95 / P99 | Origin 通常只评估主域、文件域另看 Worker 和分布式 R2。Origin 统计筛 `originResponseStatus>0`。与 RUM TTFB、TLS、CPU 和实际端到端时间分开。 |
| Workers、D1 与 DO | 两个 Worker 分开监测 CPU、wall time、调用、错误。D1 记录行数与查询数，DO 分开看请求、错误与 wall time。按实际账号费用页校正资源与预算。 |

## 线上异常排查

1. 记下北京时间、路径模板、实际主机、响应状态、Ray ID 和是浏览器还是已知服务。私有查询串、Cookie、Authorization、会话值及完整标识不粘贴。
2. 查 Zone **Analytics → HTTP Traffic** 或 GraphQL。在 15 分钟至一小时窗口过滤 `requestSource=eyeball`、`clientRequestHTTPHost`、`clientRequestPath`、`edgeResponseStatus`。加入方法、Cache Status、`securitySource` 和 category，核对发生在哪一层。
3. 查 **Security → Events**。已验证 Free 上的单条样本 `firewallEventsAdaptive` 可读，`firewallEventsAdaptiveGroups` 不可用。需按固定时段拉小样本，至少保留 `action, source, sampleInterval`。根据调试需要在受控权限下按 `rayName`、host、path 找对应事件。事件数可能多于独立请求，分页未完成时标记样本。
4. 查 **Workers & Pages → Worker → Observability**。用 Worker、版本、窄时间窗口和脱敏关联 ID。文件域探针、配额拒绝和通用错误已有结构化事件。书库调用日志目前按 10%，trace 按 1% 采样。单条记录缺失不足以反证。查看 request source / edge status，再判托管 WAF、CORS、应用额度或源站响应。
5. 找到素材域 404 后区分真实 HTML/CSS 引用与扫描。核对 `dist/`、公开清单、对象实际键、编码一次后的结果以及资产发布和失效顺序。书库使用 HEAD 或几十字节 Range 样本，避免重复拉整本。对历史搜索记录按原文件、下载变体和书目页分别检查。
6. 任何配置修复都先记录值、作用域、影响与回滚点。误伤真实访问时先用旧版本或撤销该条规则恢复，再在隔离环境复放。未经批准不提高日志采样率、不新增付费管道。

当前 Telysta 实测 HTTP Adaptive 最大查询窗 30 天、保留 31 天。Worker、DO、RUM、R2 的限制独立。实际跨地区探测、真实 R2 子请求耗时、定向 WAF 规则命中细节和外部服务当前索引数量仍没有连续基线。若连续 3 天文件域搜索类别的 200 / 206 字节异常偏高，留存聚合后检查其是否遵守最新 robots，先澄清规则和误伤再评估限速。告警可等运行两周确定基线后再申请配置。

[Cloudflare Analytics API](https://developers.cloudflare.com/analytics/graphql-api/) · [R2 各统计口径](https://developers.cloudflare.com/r2/platform/metrics-analytics/) · [Workers 日志留存与计价](https://developers.cloudflare.com/workers/observability/logs/workers-logs/) · [12 月 1 日起的 Observability 定价](https://developers.cloudflare.com/observability/pricing/)
