# 番剧日历

本地动漫更新日历：按每周更新日查看追番进度，支持增删改查、PWA 离线，并可部署到 GitHub Pages。

## 功能

- 按周一至周日浏览更新表
- 记录动漫名称、每周更新日、当前集数 / 总集数、状态（更新中 / 已完结 / 暂停更新）
- 数据保存在浏览器 `localStorage`
- 可安装为 PWA，支持离线查看

## 本地预览

任意静态服务器均可，例如：

```bash
python3 -m http.server 4173
```

浏览器打开 <http://127.0.0.1:4173>。

> Service Worker 需要通过 `http://` / `https://` 访问；不要直接用 `file://` 打开。

## 部署到 GitHub Pages

1. 将仓库推送到 GitHub
2. 打开仓库 **Settings → Pages**
3. **Source** 选择 **GitHub Actions**
4. 推送到 `main` / `master` 后，工作流 `.github/workflows/deploy-pages.yml` 会自动发布

站点地址形如：`https://<用户名>.github.io/<仓库名>/`

## 数据说明

数据仅存于当前浏览器本地，清除站点数据会丢失记录。换设备或浏览器不会自动同步。
