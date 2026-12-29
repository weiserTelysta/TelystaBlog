/**
 * 紧急展示开关（2026-12-18）
 *
 * 仅控制公开站点是否展示对应内容，不删除源文件或素材；随时可以恢复。
 * 恢复展示：把对应项改为 true，重新构建、提交并推送即可。
 * 处理记录：docs/emergency-2026-12-18-home-silhouettes-and-brand.md
 */
export const SITE_VISIBILITY = {
	/**
	 * 公开页面左上角的 Telysta 花体文字入口：桌面侧栏品牌链接、移动端抽屉品牌链接。
	 * 关闭时移动端左上角保留无品牌的导航按钮，以免影响菜单使用。
	 */
	brandEntry: true,
} as const;
