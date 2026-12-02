# LMI ROM 下载站 — Cloudflare 反代

照搬朋友那套免费方案：**Cloudflare Worker 反代 + GitHub Actions 自动部署 + hypersu 自定义域**，全程不花钱。

## 原理

```
访客 → https://lmi-rom-site.<subdomain>.workers.dev  (CF 边缘, 固定不变)
     → 源站 Codespace 8080 (server.js)
     → /fjp/ 下载仍 302 跳小飞机网盘
```

- **固定地址**：源站是 trycloudflare 临时隧道（每次重启会变），地址写死在 `worker.js` 的 `DEFAULT_ORIGIN`；Worker 地址永久不变，源站变了只需改 KV 的 `origin` 键或改代码重新部署。
- **加速**：页面走 CF 边缘节点；静态资源缓存 5 分钟。
- **注意**：ROM 大文件下载走小飞机网盘，不受本 Worker 影响。

## 部署（一次性，需要你朋友配合）

### 1. Cloudflare 凭据
在一个 CF 账号里创建 API Token（权限：`Workers Script:Edit` + `Account:Read`），记下 Account ID。

### 2. GitHub Secrets
本仓库 Settings → Secrets and variables → Actions，添加：

| Secret | 值 |
|---|---|
| `CLOUDFLARE_API_TOKEN` | 上一步的 Token |
| `CLOUDFLARE_ACCOUNT_ID` | CF Account ID |
| `CLOUDFLARE_SUBDOMAIN` | workers.dev 子域名（仅用于回显，可留空） |

### 3. 自动部署
push 到 `main` 即自动部署。也可在 Actions 页手动 `workflow_dispatch`。

部署后得到固定地址：`https://lmi-rom-site.<subdomain>.workers.dev`

### 4. 绑定 hypersu 自定义域（可选）
群友赞助的 hypersu 域名由你朋友在 CF 面板操作：
- Worker → Settings → Triggers → Custom Domains → Add Custom Domain
- 填 `rom.xxx.hypersu.cc`，按提示在域名 DNS 加 CNAME 到 `<worker>.workers.dev`
- 或在 `wrangler.toml` 里加 `[[routes]]`（需 zone_id）

### 5. 切换源站（地址变了不用改代码）
绑定 KV 命名空间，写入 `origin` 键：

```bash
# wrangler.toml 里取消注释 kv_namespaces 并填 id
wrangler kv key put --binding=CFG origin "https://新的源站地址"
```

## 文件

- `worker/worker.js` — 反代逻辑（HTML/API 透传，302 原样转发，静态资源缓存）
- `worker/wrangler.toml` — Worker 配置（含 KV / 自定义域示例）
- `.github/workflows/deploy-worker.yml` — 自动部署
