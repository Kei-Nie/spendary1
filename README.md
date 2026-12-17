# Spendary

移动优先的消费日记：每一笔消费是一颗圆点，每一天组成一张消费地图。

公开网站：https://kei-nie.github.io/spendary1/

## 本地开发

需要 Node.js 24 与 npm。

```sh
npm ci
npm run dev
```

打开终端显示的地址（包含 `/spendary1/`）。

```sh
npm run lint
npm run build
npm run preview
```

## 部署

推送到 `main` 后，`.github/workflows/deploy.yml` 自动安装依赖、检查、构建并部署到 GitHub Pages。仓库 Pages 的 Source 使用 GitHub Actions。

消费记录保存在当前浏览器、当前站点的 localStorage 中，不会上传到 GitHub 或云端。清除站点数据会清除记录；本地开发站点与公开站点的数据互相独立。
