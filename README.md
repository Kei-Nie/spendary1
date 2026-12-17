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

消费记录保存在 Supabase expenses 表中，通过登录会话与 RLS 限制为当前用户。首次登录后迁移旧的 spendary.entries.v1 本地记录；全部写入并核对成功后才清除该副本，失败可重试。迁移绑定首次迁移账号，避免切换账号误导入。前端仅使用 publishable key，不使用 secret 或 service-role key。

## Supabase 环境变量

本地将 `.env.example` 复制为 `.env.local`，填写 `VITE_SUPABASE_URL` 与 `VITE_SUPABASE_PUBLISHABLE_KEY`。
GitHub Pages 构建从仓库 Actions Variables 中读取同名变量。Vite 会把 `VITE_` 变量编译进前端，因此这里只能配置公开的 project URL 和 publishable key，绝不可放入 secret 或 service-role key。
