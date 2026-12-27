#!/usr/bin/env node
/**
 * @cinevec/engine CLI — Universal AI-Director Preview & Export Server (`cinevec-preview`)
 *
 * Run inside ANY show project directory:
 *   npx cinevec-preview [--entry src/director-entry.tsx] [--port 7879]
 */
import fs from "node:fs";
import path from "node:path";
import http from "node:http";
import { spawn } from "node:child_process";
import { pathToFileURL } from "node:url";
import { exportTurboMp4 } from "../src/turbo-mp4-exporter.mjs";

const args = process.argv.slice(2);
const getFlag = (name, fallback) => {
  const i = args.indexOf(name);
  return i >= 0 && args[i + 1] ? args[i + 1] : fallback;
};

const ENGINE_ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, "$1")), "..");
const CWD = process.cwd();
const ENTRY = path.resolve(CWD, getFlag("--entry", "src/director-entry.tsx"));
const PORT = Number(getFlag("--port", process.env.PORT || "7879"));
const PUBLIC_DIR = path.resolve(CWD, getFlag("--public", "public"));
const OUT_DIR = path.join(path.dirname(path.dirname(ENTRY)), "out");
const DIST_DIR = path.join(OUT_DIR, "_director_ui");
const VF_CLI = process.env.VECTORFILM_CLI || "C:\\Users\\imjzq\\Projects\\vectorfilm\\target\\release\\vectorfilm-cli.exe";

if (!fs.existsSync(ENTRY)) {
  console.error(`[cinevec-preview] Entry not found: ${ENTRY}`);
  process.exit(1);
}

fs.mkdirSync(DIST_DIR, { recursive: true });

// Resolve esbuild & unified node_modules from ENGINE_ROOT first (self-hosted monorepo!), fallback to CWD
const esbuildCandidates = [
  path.join(ENGINE_ROOT, "node_modules", "esbuild", "lib", "main.js"),
  path.join(CWD, "node_modules", "esbuild", "lib", "main.js"),
];
const esbuildPkg = esbuildCandidates.find((p) => fs.existsSync(p));
if (!esbuildPkg) {
  console.error("[cinevec-preview] esbuild not found. Run `npm install` in cinevec-engine first.");
  process.exit(1);
}

const { build } = await import(pathToFileURL(esbuildPkg).href);
const bundlePath = path.join(DIST_DIR, "director-app.js");

const t0 = Date.now();
const engineNm = path.join(ENGINE_ROOT, "node_modules");
const sharedNm = fs.existsSync(path.join(engineNm, "remotion")) ? engineNm : path.join(CWD, "node_modules");
const dedupeAlias = {};
for (const pkg of ["react", "react-dom", "remotion"]) {
  const candidate = path.join(sharedNm, pkg);
  if (fs.existsSync(candidate)) dedupeAlias[pkg] = candidate;
}
const enginePkgJson = JSON.parse(fs.readFileSync(path.join(ENGINE_ROOT, "package.json"), "utf8"));
const engineExportsPlugin = {
  name: "cinevec-engine-self-resolve",
  setup(b) {
    b.onResolve({ filter: /^@cinevec\/engine(\/.*)?$/ }, (args) => {
      const sub = args.path === "@cinevec/engine" ? "." : `.${args.path.slice("@cinevec/engine".length)}`;
      const mapped = enginePkgJson.exports?.[sub];
      if (mapped) return { path: path.resolve(ENGINE_ROOT, mapped) };
      return null;
    });
  },
};
await build({
  entryPoints: [ENTRY],
  bundle: true,
  format: "iife",
  platform: "browser",
  outfile: bundlePath,
  jsx: "automatic",
  alias: dedupeAlias,
  plugins: [engineExportsPlugin],
  nodePaths: [sharedNm],
  define: { "process.env.NODE_ENV": '"production"' },
  minify: true,
});
console.log(`[cinevec-preview] Built show UI bundle in ${Date.now() - t0}ms`);

const BUILD_ID = Date.now().toString(36);

const INDEX_HTML = (standalone = false, inlineScript = "", inlineAudioJson = "", defaultEp = "", inlineVectorBankJson = "", hasExternalBank = false) => `<!doctype html>
<html lang="zh-CN">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width,initial-scale=1" />
  <title>CineVec · AI 导演审片台</title>
  <style>html,body{margin:0;padding:0;background:#07070d;}</style>
  ${
    standalone
      ? `<script>
window.__STANDALONE_HTML5__=true;
window.__DEFAULT_EP__=${JSON.stringify(defaultEp)};
window.__INLINE_AUDIO__=${inlineAudioJson || "{}"};
${inlineVectorBankJson ? `window.__INLINE_VECTOR_BANK__=${inlineVectorBankJson};` : ""}
(function(){
  const map=window.__INLINE_AUDIO__;
  const resolve=(u)=>{if(typeof u!=="string")return u;const k=u.replace(/^(\\.?\\/|public\\/)+/,"");return map[k]||u;};
  const desc=Object.getOwnPropertyDescriptor(HTMLMediaElement.prototype,"src");
  if(desc&&desc.set){
    Object.defineProperty(HTMLMediaElement.prototype,"src",{
      get:function(){return desc.get.call(this);},
      set:function(v){return desc.set.call(this,resolve(v));}
    });
  }
  const origSetAttr=Element.prototype.setAttribute;
  Element.prototype.setAttribute=function(n,v){
    if(this instanceof HTMLMediaElement&&n==="src")v=resolve(v);
    return origSetAttr.call(this,n,v);
  };
})();
</script>`
      : ""
  }
</head>
<body>
  <div id="root"></div>
  ${standalone ? `<script>${inlineScript}</script>` : `${hasExternalBank ? `<script src="./vector-asset-bank.js?v=${BUILD_ID}"></script>\n  ` : ""}<script src="./director-app.js?v=${BUILD_ID}"></script>`}
</body>
</html>`;

const MIME = {
  ".html": "text/html; charset=utf-8",
  ".js": "application/javascript; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".mp3": "audio/mpeg",
  ".wav": "audio/wav",
  ".mp4": "video/mp4",
  ".webm": "video/webm",
  ".gif": "image/gif",
  ".png": "image/png",
  ".webp": "image/webp",
  ".svg": "image/svg+xml",
  ".vf": "application/octet-stream",
  ".swf": "application/x-shockwave-flash",
};

function killProcessTree(child) {
  if (!child || !child.pid) return;
  try {
    if (process.platform === "win32") {
      spawn("taskkill", ["/PID", String(child.pid), "/T", "/F"], { stdio: "ignore" });
    } else {
      child.kill("SIGTERM");
    }
  } catch {}
}

function cleanupPaths(paths = []) {
  for (const p of paths) {
    if (!p) continue;
    try {
      if (fs.existsSync(p)) fs.rmSync(p, { recursive: true, force: true });
    } catch {}
  }
}

function spawnTracked(cmd, cmdArgs, onLine, meta) {
  return new Promise((resolve, reject) => {
    const child = spawn(cmd, cmdArgs, { cwd: ENGINE_ROOT, shell: true, stdio: ["ignore", "pipe", "pipe"] });
    if (meta) meta.child = child;
    let errBuf = "";
    const onBuf = (b) => {
      const txt = b.toString();
      errBuf += txt;
      for (const ln of txt.split(/[\r\n]+/)) if (ln.trim()) onLine(ln.trim());
    };
    child.stdout.on("data", onBuf);
    child.stderr.on("data", onBuf);
    child.on("close", (code) => {
      if (meta) meta.child = null;
      if (meta?.cancelled) return reject(new Error("CANCELLED"));
      return code === 0 ? resolve() : reject(new Error(errBuf.slice(-400) || `exit ${code}`));
    });
  });
}

const jobs = new Map();
const jobMeta = new Map();

const server = http.createServer((req, res) => {
  const url = new URL(req.url || "/", `http://127.0.0.1:${PORT}`);
  const pathname = decodeURIComponent(url.pathname);

  if (pathname === "/api/export-status" && req.method === "GET") {
    const job = jobs.get(url.searchParams.get("jobId") || "");
    if (!job) { res.writeHead(404); res.end(JSON.stringify({ ok: false, error: "Job not found" })); return; }
    res.writeHead(200, { "Content-Type": "application/json; charset=utf-8" });
    res.end(JSON.stringify(job));
    return;
  }

  if (pathname === "/api/export-cancel" && req.method === "POST") {
    const jobId = url.searchParams.get("jobId") || "";
    const job = jobs.get(jobId);
    const meta = jobMeta.get(jobId);
    if (!job) { res.writeHead(404); res.end(JSON.stringify({ ok: false, error: "Job not found" })); return; }
    if (meta) {
      meta.cancelled = true;
      if (meta.child) killProcessTree(meta.child);
      if (meta.cancelHandle) {
        meta.cancelHandle.cancelled = true;
        for (const p of meta.cancelHandle.procs || []) killProcessTree(p);
      }
      setTimeout(() => cleanupPaths([...(meta.tempDirs || []), ...(meta.partialFiles || [])]), 350);
    }
    Object.assign(job, { status: "cancelled", percent: 0, error: "", stageText: "已取消导出，临时文件已清理。" });
    res.writeHead(200, { "Content-Type": "application/json; charset=utf-8" });
    res.end(JSON.stringify({ ok: true, job }));
    return;
  }

  if (pathname === "/api/export" && req.method === "POST") {
    const epId = url.searchParams.get("id") || "Main";
    const fmt = url.searchParams.get("fmt") || "html";
    const resOpt = url.searchParams.get("res") || "orig";
    const fps = url.searchParams.get("fps") || "24";
    const preset = url.searchParams.get("preset") || "balanced";
    const jobId = `job_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
    const job = { ok: true, jobId, status: "running", percent: 5, stageText: "正在初始化导出...", fileName: "", sizeLabel: "", downloadUrl: "", error: "" };
    const meta = { cancelled: false, child: null, tempDirs: [], partialFiles: [] };
    jobs.set(jobId, job);
    jobMeta.set(jobId, meta);
    res.writeHead(200, { "Content-Type": "application/json; charset=utf-8" });
    res.end(JSON.stringify({ ok: true, jobId }));

    (async () => {
      try {
        if (fmt === "html") {
          job.percent = 35;
          job.stageText = "正在打包与预览 100% 一致的离线单文件 HTML5...";
          const fileName = `${epId}-player.html`;
          const outHtml = path.join(OUT_DIR, fileName);
          const jsCode = fs.readFileSync(bundlePath, "utf8").replace(/<\/script>/gi, "<\\/script>");
          const audioMap = {};
          const collect = (dir) => {
            if (!fs.existsSync(dir)) return;
            for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
              const full = path.join(dir, e.name);
              if (e.isDirectory()) collect(full);
              else if (e.name.endsWith(".mp3")) {
                audioMap[path.relative(PUBLIC_DIR, full).replace(/\\/g, "/")] = `data:audio/mpeg;base64,${fs.readFileSync(full).toString("base64")}`;
              }
            }
          };
          collect(path.join(PUBLIC_DIR, "audio"));
          const bankFile = path.join(PUBLIC_DIR, "vector-asset-bank.json");
          const inlineBank = fs.existsSync(bankFile) ? fs.readFileSync(bankFile, "utf8").replace(/<\/script>/gi, "<\\/script>") : "";
          fs.writeFileSync(outHtml, INDEX_HTML(true, jsCode, JSON.stringify(audioMap), epId, inlineBank), "utf8");
          const sz = fs.statSync(outHtml).size;
          Object.assign(job, {
            status: "done", percent: 100, fileName,
            sizeLabel: `${(sz / 1024 / 1024).toFixed(2)} MB`,
            downloadUrl: `/download/${encodeURIComponent(fileName)}`,
            stageText: `✅ 导出完成：${fileName}（${(sz / 1024 / 1024).toFixed(2)} MB）`,
          });
          return;
        }

        if (fmt === "mp4") {
          const MP4_PRESETS = {
            fast:     { defaultScale: "1",   args: ["--image-format=jpeg", "--jpeg-quality=90", "--crf=23", "--x264-preset=veryfast", "--audio-bitrate=128k"] },
            balanced: { defaultScale: "1.5", args: ["--image-format=jpeg", "--jpeg-quality=94", "--crf=20", "--x264-preset=fast",     "--audio-bitrate=160k"] },
            ultra:    { defaultScale: "1.5", args: ["--image-format=png",                       "--crf=17", "--x264-preset=medium",   "--audio-bitrate=192k"] },
          };
          const pCfg = MP4_PRESETS[preset] || MP4_PRESETS.balanced;
          const scale = resOpt === "1920x1080" ? "1.5" : resOpt === "1280x720" ? "1" : resOpt === "854x480" ? "0.667" : pCfg.defaultScale;
          const resLabel = scale === "1.5" ? "1080p" : scale === "0.667" ? "480p" : "720p";
          const fileName = `${epId}-${resLabel}-${preset}.mp4`;
          const outMp4 = path.join(OUT_DIR, fileName);
          meta.partialFiles.push(outMp4);

          // v38.1 Zero-Browser 28-Core Rust resvg + NVIDIA GTX NVENC Turbo MP4 Exporter (6x-12x faster than Chromium!)
          const prodRoot = path.dirname(path.dirname(ENTRY));
          const planJsonPath = path.join(prodRoot, "04-director-plan.json");
          if (fs.existsSync(planJsonPath) && fs.existsSync(VF_CLI)) {
            const targetW = scale === "1.5" ? 1920 : scale === "0.667" ? 854 : 1280;
            const targetH = scale === "1.5" ? 1080 : scale === "0.667" ? 480 : 720;
            const cancelHandle = { cancelled: false, procs: [] };
            meta.cancelHandle = cancelHandle;
            const res = await exportTurboMp4(prodRoot, outMp4, {
              width: targetW,
              height: targetH,
              fps: Number(fps || 24),
              preset,
              vfCliPath: VF_CLI,
              cancelHandle,
              onProgress: ({ percent, stageText }) => {
                if (meta.cancelled) return;
                job.percent = percent;
                job.stageText = stageText;
              },
            });
            if (meta.cancelled) return;
            meta.partialFiles = [];
            Object.assign(job, {
              status: "done",
              percent: 100,
              fileName,
              sizeLabel: `${res.sizeMB.toFixed(2)} MB`,
              downloadUrl: `/download/${encodeURIComponent(fileName)}`,
              stageText: `✅ 极速导出完成：${fileName}（${res.sizeMB.toFixed(2)} MB · ${res.elapsedSec}s · ${res.fpsThroughput} fps · ${res.encoder}）`,
            });
            return;
          }

          let renderEntry = "src/index.ts";
          let renderExtra = [];
          const entrySrc = fs.existsSync(ENTRY) ? fs.readFileSync(ENTRY, "utf8") : "";
          if (entrySrc.includes("mountDirectorShell(")) {
            const entryDir = path.dirname(ENTRY);
            const tmpDir = path.join(entryDir, "_remotion_export");
            fs.mkdirSync(tmpDir, { recursive: true });
            meta.tempDirs.push(tmpDir);
            const rewriteEngineImports = (code) =>
              code.replace(/from\s+["'](@cinevec\/engine(?:\/[^"']+)?)["']/g, (m, spec) => {
                const sub = spec === "@cinevec/engine" ? "." : `.${spec.slice("@cinevec/engine".length)}`;
                const mapped = enginePkgJson.exports?.[sub];
                if (!mapped) return m;
                const absTarget = path.resolve(ENGINE_ROOT, mapped).replace(/\\/g, "/");
                return `from "${absTarget}"`;
              });
            const rewriteMedia = (code) =>
              rewriteEngineImports(code)
                .replaceAll('"/media/', `"http://127.0.0.1:${PORT}/media/`)
                .replaceAll("'/media/", `'http://127.0.0.1:${PORT}/media/`)
                .replaceAll('"/vector-asset-bank.json"', `"http://127.0.0.1:${PORT}/vector-asset-bank.json"`)
                .replaceAll("'/vector-asset-bank.json'", `'http://127.0.0.1:${PORT}/vector-asset-bank.json'`);
            let patchedEntry = rewriteMedia(entrySrc);
            // Copy/rewrite local relative imports (./Act1Film etc.) so <Audio src="http://127.0.0.1:PORT/media/..."> resolves cleanly in headless Chromium
            for (const m of entrySrc.matchAll(/from\s+["'](\.\/[^"']+)["']/g)) {
              const rel = m[1];
              const candidates = [rel, `${rel}.tsx`, `${rel}.ts`, `${rel}.jsx`, `${rel}.js`].map((c) => path.resolve(entryDir, c));
              const found = candidates.find((p) => fs.existsSync(p) && fs.statSync(p).isFile());
              if (found) {
                const dstFile = path.join(tmpDir, path.basename(found));
                fs.writeFileSync(dstFile, rewriteMedia(fs.readFileSync(found, "utf8")), "utf8");
              }
            }
            const tmpEntry = path.join(tmpDir, "root.tsx");
            const patched = patchedEntry
              .replace(
                /import\s+\{\s*mountDirectorShell\s*\}\s+from\s+["'][^"']*director-shell[^"']*["'];?/,
                `import { Composition, registerRoot } from "remotion";`
              )
              .replace(
                /mountDirectorShell\(([\s\S]*?)\);\s*$/,
                `const __SHELL_CFG__ = ($1);\nregisterRoot(() => (<>{(__SHELL_CFG__.episodes || []).map((ep: any) => (<Composition key={ep.id} id={String(ep.id).replace(/[^a-zA-Z0-9-]/g, "-")} component={ep.component} durationInFrames={ep.frames} fps={ep.fps ?? 24} width={ep.width ?? 1280} height={ep.height ?? 720} />))}</>));`
              );
            fs.writeFileSync(tmpEntry, patched, "utf8");
            renderEntry = tmpEntry;
            // Media already streams via http://127.0.0.1:PORT/media/ — skip redundant 80MB --public-dir copy!
            renderExtra = [];
          }
          const safeCompId = String(epId).replace(/[^a-zA-Z0-9-]/g, "-");
          await spawnTracked("npx", [
            "remotion", "render", `"${renderEntry}"`, safeCompId, `"${outMp4}"`,
            "--scale", scale,
            "--concurrency=75%",
            "--gl=angle",
            "--color-space=bt709",
            "--pixel-format=yuv420p",
            ...pCfg.args,
            ...renderExtra,
          ], (ln) => {
            if (meta.cancelled) return;
            const mBund = ln.match(/Bundling\s+(\d+)%/i);
            const mRend = ln.match(/Rendered\s+(\d+)\/(\d+)/i);
            const mEnc = ln.match(/Encoded\s+(\d+)\/(\d+)/i);
            if (mBund) { job.percent = Math.max(job.percent, Math.round(Number(mBund[1]) * 0.12)); job.stageText = `打包工程 (${mBund[1]}%)...`; }
            else if (mRend) { const c = Number(mRend[1]), t = Math.max(1, Number(mRend[2])); job.percent = Math.min(82, 12 + Math.round((c / t) * 70)); job.stageText = `渲染帧：${c} / ${t} (${Math.round((c / t) * 100)}%)`; }
            else if (mEnc) { const c = Number(mEnc[1]), t = Math.max(1, Number(mEnc[2])); job.percent = Math.min(97, 82 + Math.round((c / t) * 15)); job.stageText = `FFmpeg 编码：${c} / ${t}`; }
          }, meta);
          if (meta.cancelled) return;
          cleanupPaths(meta.tempDirs);
          meta.partialFiles = [];
          const sz = fs.statSync(outMp4).size;
          Object.assign(job, {
            status: "done", percent: 100, fileName,
            sizeLabel: `${(sz / 1024 / 1024).toFixed(2)} MB`,
            downloadUrl: `/download/${encodeURIComponent(fileName)}`,
            stageText: `✅ 导出完成：${fileName}（${(sz / 1024 / 1024).toFixed(2)} MB）`,
          });
          return;
        }

        // Optional Rust vectorfilm-cli encoder for vf / webm / gif / swf
        const sceneJson = path.join(OUT_DIR, `${epId}.json`);
        if (!fs.existsSync(sceneJson)) throw new Error(`未找到矢量场景 ${sceneJson}（请先执行本项目的 VF 导出脚本）`);
        const fileName = `${epId}.${fmt}`;
        const outPath = path.join(OUT_DIR, fileName);
        meta.partialFiles.push(outPath);
        await spawnTracked(`"${VF_CLI}"`, ["export", `"${sceneJson}"`, "--fps", fps, "--out", `"${outPath}"`], () => {}, meta);
        if (meta.cancelled) return;
        meta.partialFiles = [];
        const sz = fs.statSync(outPath).size;
        Object.assign(job, {
          status: "done", percent: 100, fileName,
          sizeLabel: `${(sz / 1024 / 1024).toFixed(2)} MB`,
          downloadUrl: `/download/${encodeURIComponent(fileName)}`,
          stageText: `✅ 导出完成：${fileName}`,
        });
      } catch (e) {
        cleanupPaths(meta.tempDirs);
        if (meta.cancelled || String(e?.message) === "CANCELLED") {
          cleanupPaths(meta.partialFiles);
          Object.assign(job, { status: "cancelled", percent: 0, error: "", stageText: "已取消导出，临时文件已清理。" });
        } else {
          Object.assign(job, { status: "error", percent: 0, error: String(e.message || e), stageText: `❌ 导出失败：${e.message || e}` });
        }
      }
    })();
    return;
  }

  if (pathname.startsWith("/download/")) {
    const rel = pathname.slice("/download/".length).replace(/\.\./g, "");
    const target = path.join(OUT_DIR, rel);
    if (fs.existsSync(target) && fs.statSync(target).isFile()) {
      const ext = path.extname(target).toLowerCase();
      res.writeHead(200, {
        "Content-Type": MIME[ext] || "application/octet-stream",
        "Content-Disposition": `attachment; filename="${path.basename(target)}"`,
        "Content-Length": fs.statSync(target).size,
      });
      fs.createReadStream(target).pipe(res);
      return;
    }
    res.writeHead(404); res.end("Not found"); return;
  }

  if (pathname === "/" || pathname === "/index.html") {
    const hasBank = fs.existsSync(path.join(PUBLIC_DIR, "vector-asset-bank.json"));
    res.writeHead(200, {
      "Content-Type": "text/html; charset=utf-8",
      "Cache-Control": "no-store, no-cache, must-revalidate",
    });
    res.end(INDEX_HTML(false, "", "", "", "", hasBank));
    return;
  }
  if (pathname === "/director-app.js") {
    res.writeHead(200, {
      "Content-Type": "application/javascript; charset=utf-8",
      "Cache-Control": "no-store, no-cache, must-revalidate",
    });
    fs.createReadStream(bundlePath).pipe(res);
    return;
  }
  if (pathname === "/vector-asset-bank.js") {
    const bankFp = path.join(PUBLIC_DIR, "vector-asset-bank.json");
    res.writeHead(200, {
      "Content-Type": "application/javascript; charset=utf-8",
      "Cache-Control": "no-store, no-cache, must-revalidate",
      "Access-Control-Allow-Origin": "*",
    });
    if (fs.existsSync(bankFp)) {
      res.write("window.__INLINE_VECTOR_BANK__ = ");
      const s = fs.createReadStream(bankFp);
      s.on("end", () => res.end(";\n"));
      s.pipe(res, { end: false });
    } else {
      res.end("window.__INLINE_VECTOR_BANK__ = null;\n");
    }
    return;
  }

  const filePath = pathname.startsWith("/public/")
    ? path.join(PUBLIC_DIR, pathname.slice(8))
    : path.join(PUBLIC_DIR, pathname.replace(/^\/+/, ""));
  if (fs.existsSync(filePath) && fs.statSync(filePath).isFile()) {
    const ext = path.extname(filePath).toLowerCase();
    const stat = fs.statSync(filePath);
    const contentType = MIME[ext] || "application/octet-stream";
    const range = req.headers.range;
    if (range) {
      const m = /bytes=(\d*)-(\d*)/.exec(range);
      const start = m && m[1] ? Number(m[1]) : 0;
      const end = m && m[2] ? Math.min(stat.size - 1, Number(m[2])) : stat.size - 1;
      if (start <= end && start < stat.size) {
        res.writeHead(206, {
          "Content-Type": contentType,
          "Access-Control-Allow-Origin": "*",
          "Accept-Ranges": "bytes",
          "Content-Range": `bytes ${start}-${end}/${stat.size}`,
          "Content-Length": end - start + 1,
        });
        fs.createReadStream(filePath, { start, end }).pipe(res);
        return;
      }
    }
    res.writeHead(200, {
      "Content-Type": contentType,
      "Access-Control-Allow-Origin": "*",
      "Cache-Control": ext === ".json" ? "no-store, no-cache, must-revalidate" : "public, max-age=60",
      "Accept-Ranges": "bytes",
      "Content-Length": stat.size,
    });
    fs.createReadStream(filePath).pipe(res);
    return;
  }

  res.writeHead(404);
  res.end("Not found");
});

server.listen(PORT, "127.0.0.1", () => {
  console.log(`[cinevec-preview] Listening at http://127.0.0.1:${PORT} (project: ${path.basename(CWD)})`);
});
