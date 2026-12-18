/**
 * 紧急展示开关（2026-12-18）
 *
 * 仅控制公开站点是否展示对应内容，不删除源文件或素材；随时可以恢复。
 * 恢复展示：把对应项改为 true，重新构建、提交并推送即可。
 * 处理记录：docs/emergency-2026-12-18-home-silhouettes-and-brand.md
 */
export const SITE_VISIBILITY = {
	/**
	 * 首页六幕舞台上的人物剪影（六份人物剪影与该精灵表内的小鸟）。
	 * 关闭后六幕舞台、文字、星阵与导航仍正常展示，只是不再渲染人物入口。
	 */
	homepageSilhouettes: false,
	/**
	 * 公开页面左上角的 Telysta 标志入口：桌面侧栏品牌链接、移动端抽屉品牌链接。
	 * 移动端左上角保留无品牌的导航按钮，以免影响菜单使用。
	 */
	brandEntry: false,
} as const;
