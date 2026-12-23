# 书室维护

正式书室入口为 `/library/`，支持中图分类、细类书单、按书名／作者／出版社搜索、数字分页与跳页。书架不预取书籍正文。Cloudflare Pages 将旧书架入口 `/ebooks/` 永久重定向到 `/library/`，原分类、书单、详情、阅读器和索引的独立链接继续提供服务。

## JSON与中图法

正式书目在 `src/content/ebooks/catalog/<大类>.json`，大类导航名称由 `src/config/library-classes.json` 提供。`imported/` 已完成迁移，原稿备份只留本地 `.tmp/`，暂缓发布的书目仍采用 JSON 草稿。

```json
{
  "category": "K",
  "booklists": [{
    "clcCode": "K27",
    "clcName": "中华人民共和国史",
    "books": [{
      "id": "WEISER012345abcdef",
      "title": "书名示例",
      "authors": ["作者"],
      "access": "public",
      "description": "简短介绍。",
      "files": [],
      "draft": true
    }]
  }]
}
```

示例是草稿，文件地址需核验后填写。书籍继承分组的细类号和类名，“二级Booklist”表示导航层级，实际类号可有不同深度。固定ID首次保存后不变，改标题、分类或文件名不改变网址与既有R2对象key。

`/ebooks/clc/K/`是大类入口，`/ebooks/booklists/K27/`是细类入口。包含斜杠的类号只在URL转为连字符，数据保留原码。分类依据见[CLC参考](../.agents/skills/telysta-library-ingest/references/clc.md)，字段与继承规则见[JSON维护](../.agents/skills/telysta-library-ingest/references/catalog-json.md)。

类号、规范名称、历史别名和依据集中在 [`data/library/clc-mappings.json`](../data/library/clc-mappings.json)。新增分类先核实书内题名／版权页、目录与可信馆藏，再更新登记和对应分类JSON；不能仅按文件夹、作者国籍或格式归类。`reference-checked`与`legacy-label`分别表示已对照的分类与仍待复查的历史标签。中图法细类深度不必一致，不能为了导航齐整而抹掉已有细类。

## 访问与阅览

`draft`默认true，控制是否发布；`access: public|protected`控制权限；`categoryOnly`仅控制发现位置。三者独立。匿名索引和静态HTML不含受保护完整资料，只有通用占位；完整资料在忽略于Git的 `.library-private/catalog/`。访问状态使用：

```sh
npm run library:access -- --id WEISERxxxxxxxxxxxx --access protected
```

超级管理员有权展示、下载和阅览全部书目。电子书原文件（`/books/*`，含在线阅读与 `?download=1` 下载）按账户分级严格拦截：未登录访客返回 `401`，自行注册的普通用户（`viewer`）返回 `403`，必须由站主在 `/telysta-console/` 授予**正式用户（`member`）**或**超级用户（`superuser`）**权限后才可在线阅读与下载公开书室电子书。公开书室（`/library/`）与公开书页（`/ebooks/<ID>/`）仍保持封面、书目信息、简介与讨论公开可浏览，未授权访问者在详情页和阅读器看到清晰的权限引导及站主邮箱 `weiser@telysta.com` 申请入口。受保护书目（`access: protected`）继续采用独立的 `restricted_access` 开关隔离，提升为正式用户或超级用户不会自动取得受保护私密书目的访问权限。首页头像进入 `/console/`，原公共密码锁由[账户系统](console.md)替代。受保护条目在获得独立授权后可参与全部藏书、分类、Booklist与搜索。

受保护书目通过 `/library/invited/` 在网关确认授权后加载，支持搜索、分页、打开详情并阅读或下载。该入口不在公开书室列示，并声明 `noindex`。永久书页 `/ebooks/<ID>/` 使用新版书室布局，公开书页与未授权的占位页链接到 `/library/`，受保护详情在获得授权后链接到 `/library/invited/`。由受保护详情打开的在线阅读器也可返回受邀书室。

PDF在新标签页使用浏览器查看器并保留Range。EPUB／MOBI／AZW3按需载入整窗阅读器，宽屏双页、窄屏单页，支持键盘和工具栏翻页。Kindle 在书页两侧提供可聚焦的翻页按键，Chromium 也保留正文内点击和滚轮操作。目录停靠侧边，关闭头固定；手机外部点击及Escape关闭。书内HTML清理、CSP及无脚本iframe同时启用，正文不在书架预加载。退出登录会清除页面中的受保护内容并停止阅览，服务器仍独立检查每次文件请求。

### 书库文件使用规则

| 访问方式 | 书籍原文件（在线阅读与下载） | 每日传输额度 |
| --- | --- | --- |
| 未登录访客 | 拒绝（`401`），仅可浏览封面与书目页 | — |
| 普通用户 `viewer` | 拒绝（`403`），可评论与互动，需致信站主申请升级 | — |
| 正式用户 `member` / 超级用户 `superuser` | 允许访问公开书目（不含受保护私密藏书） | 4 GiB / 账户 |
| 受邀授权（`restricted_access`） / 站主 `admin` | 允许访问公开及受保护全部书目 | 4 GiB / 账户 |

每天北京时间零点重置。每次请求返回的文件内容都计入传输额度，Range 只按该次分段的长度计入。网关在发送前预留相应额度，连接中断后的重试也可能扣减额度。封面、书目、HEAD、304 和无效 Range 不扣额度。超限时返回 429，并通过 `Retry-After` 指明何时可重试。

搜索与发现走网站允许抓取的公开页面。文件域通过 `robots.txt` 声明抓取范围，自动抓取应避开书籍原文件和 API。传输限制按请求行为执行，对浏览器和爬虫使用相同规则。被动探针返回 404，只记录访问作为排查信号。受保护书目仍需获得原有权限。

公开书室（`/library/`、`/ebooks/`）页脚及所有公开书籍详情页（`/ebooks/<ID>/`）通过 `src/components/ebooks/LibraryCopyrightNotice.astro` 明确声明电子书仅用于个人阅读整理与学习备查、非营利使用，并提供站主版权下架联系邮箱 `weiser@telysta.com`（承诺收到版权通知并核实后 24–48 小时内下架移除；具体书籍页邮件主题自动附带书名与固定编号，受保护书目占位页不暴露具体书目信息）。

## R2与发布

文件仍存 `telysta-library`：`books/<已核验实际key>`、`covers/<完整封面SHA256>.webp`。域名 `library-files.telysta.com`需由Worker网关接管，R2直连公开域和r2.dev不能绕过权限。S3 API端点只用于认证运维，不能作网页链接。分类修订不移动原文件或对象。

运行 `npm run library:stats`查看当前源数据统计；本地待处理草稿、Git已发布源和网关部署范围可能不同，不能用混合目录总数宣称线上数量。网关准备必须使用 `npm run library:gateway:prepare -- --scope <ID数组JSON>`固定全量已核验名单，包含继续提供访问的既有书和获准新增的书；随后分别部署网关和网站，不能把未经审查的本地新增条目顺带上线，也不能用新增批次名单替换整个库。

普通加书只改JSON；文件与封面上传R2，不提交Git。操作步骤、作者证据、Windows路径和校验方法见[入库Skill](../.agents/skills/telysta-library-ingest/SKILL.md)与[书库指南](library.md)。离线准备脚本输出临时分组JSON，合并前审查，不能覆盖正式整类书单。

## 检查

`npm run content:check`检查书目schema、重复ID、日期、格式、路径以及分类登记／类号与名称一致性；已核对分类必须提供来源，缺少登记表会停止书室构建。`npm run check`完成类型、单元和生产构建。构建不扫描远端桶。真实链接、权限和Range需另验。运行时测试位于 `workers/library-gateway/tests/`；桌面／手机和账户阅览回归位于 `tests/browser/`。
