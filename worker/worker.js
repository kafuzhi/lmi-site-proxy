/**
 * LMI ROM 下载站 —— Cloudflare Worker 反代
 *
 * 固定入口: https://lmi-rom-site.<subdomain>.workers.dev/*
 * 源站默认: Codespace public 地址（站点 server.js 跑在 8080）
 * 源站可用 KV 的 origin 键覆盖；隧道/Codespace 地址变了只需改 KV，不用改代码。
 * 由 GitHub Actions 在 push 到 main 时自动部署。
 *
 * 说明：这是"照搬朋友那套"的站点反代 —— 给下载站一个免费、固定、走 CF 的入口。
 * 真正的大文件下载仍是页面里的 /fjp/ 302 → 小飞机网盘，与本 Worker 无关。
 */
const DEFAULT_ORIGIN = 'https://objectives-additions-timber-parish.trycloudflare.com';

// 站点是 HTML 页面，保留源站的 content-type / 缓存头即可，不注入 CORS。
export default {
  async fetch(request, env, ctx) {
    let origin = DEFAULT_ORIGIN;
    try {
      const kvOrigin = await env.CFG.get('origin');
      if (kvOrigin && kvOrigin.startsWith('https://')) origin = kvOrigin.trim();
    } catch (e) { /* KV 未绑定时用默认 */ }

    const url = new URL(request.url);
    const target = origin.replace(/\/$/, '') + url.pathname + url.search;

    const headers = new Headers(request.headers);
    headers.delete('host');
    // 让源站知道真实访客 IP（可选，便于统计/风控）
    headers.set('X-Forwarded-For', request.headers.get('CF-Connecting-IP') || '');

    const init = {
      method: request.method,
      headers,
      redirect: 'manual', // 302 原样透传给浏览器（/fjp/ 下载跳转必须这样）
    };
    if (!['GET', 'HEAD'].includes(request.method)) init.body = request.body;

    try {
      const resp = await fetch(target, init);
      const out = new Response(resp.body, {
        status: resp.status,
        statusText: resp.statusText,
        headers: resp.headers,
      });
      // 缓存静态资源 5 分钟；HTML/API 不缓存，保证 ROM 列表实时
      const p = url.pathname;
      if (/\.(css|js|png|jpg|jpeg|gif|ico|webp|svg)$/i.test(p)) {
        out.headers.set('Cache-Control', 'public, max-age=300');
      } else {
        out.headers.set('Cache-Control', 'no-cache');
      }
      return out;
    } catch (e) {
      return new Response(
        'upstream unreachable — 源站可能休眠，稍后重试。detail: ' + String(e),
        { status: 502, headers: { 'content-type': 'text/plain; charset=utf-8' } }
      );
    }
  },
};
