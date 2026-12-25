import React, { useState } from "react";
import { createRoot } from "react-dom/client";
import { Player } from "@remotion/player";

export interface EpisodeConfig {
  id: string;
  label: string;
  subtitle: string;
  frames: number;
  fps?: number;
  width?: number;
  height?: number;
  component: React.ComponentType;
}

export interface DirectorShellProps {
  projectTitle: string;
  episodes: EpisodeConfig[];
  accentColor?: string;
}

type ExportFmt = "html" | "mp4" | "vf" | "webm" | "gif" | "swf";

export const DirectorShell: React.FC<DirectorShellProps> = ({
  projectTitle,
  episodes,
  accentColor = "#f4c96b",
}) => {
  const isStandalone = Boolean((window as any).__STANDALONE_HTML5__);
  const defaultId = ((window as any).__DEFAULT_EP__ as string) || episodes[0]?.id || "";
  const [epId, setEpId] = useState<string>(defaultId);
  const [modalOpen, setModalOpen] = useState(false);
  const [fmt, setFmt] = useState<ExportFmt>("html");
  const [preset, setPreset] = useState<"fast" | "balanced" | "ultra">("balanced");
  const [resOpt, setResOpt] = useState<string>("orig");
  const [fps, setFps] = useState<string>("24");
  const [exporting, setExporting] = useState(false);
  const [currentJobId, setCurrentJobId] = useState<string>("");
  const pollTimerRef = React.useRef<number | null>(null);
  const [progress, setProgress] = useState(0);
  const [modalMsg, setModalMsg] = useState("");
  const [lastDownload, setLastDownload] = useState<{ url: string; name: string } | null>(null);

  const cur = episodes.find((e) => e.id === epId) || episodes[0];
  if (!cur) return null;

  const curFps = cur.fps ?? 24;
  const curW = cur.width ?? 1280;
  const curH = cur.height ?? 720;

  const triggerDownload = (url: string, name: string) => {
    const a = document.createElement("a");
    a.href = url;
    a.download = name;
    document.body.appendChild(a);
    a.click();
    a.remove();
  };

  const handleStartExport = async () => {
    setExporting(true);
    setLastDownload(null);
    setProgress(4);
    setModalMsg("正在启动导出任务...");

    try {
      const qs = new URLSearchParams({ id: cur.id, fmt, res: resOpt, fps, preset }).toString();
      const res = await fetch(`/api/export?${qs}`, { method: "POST" });
      const init = await res.json();
      if (!res.ok || !init.ok || !init.jobId) throw new Error(init.error || "启动失败");
      setCurrentJobId(init.jobId);

      const poll = async () => {
        const sr = await fetch(`/api/export-status?jobId=${encodeURIComponent(init.jobId)}`);
        const st = await sr.json();
        setProgress(st.percent || 0);
        setModalMsg(st.stageText || "处理中...");
        if (st.status === "done") {
          setExporting(false);
          setCurrentJobId("");
          if (st.downloadUrl) {
            setLastDownload({ url: st.downloadUrl, name: st.fileName || "" });
            triggerDownload(st.downloadUrl, st.fileName || "");
          }
          return;
        }
        if (st.status === "cancelled") {
          setExporting(false);
          setCurrentJobId("");
          setProgress(0);
          setModalMsg(st.stageText || "已取消导出，临时文件已清理。");
          return;
        }
        if (st.status === "error") {
          setExporting(false);
          setCurrentJobId("");
          setModalMsg(`❌ 导出失败：${st.error || "未知错误"}`);
          return;
        }
        pollTimerRef.current = window.setTimeout(poll, 600);
      };
      pollTimerRef.current = window.setTimeout(poll, 500);
    } catch (e: any) {
      setProgress(0);
      setModalMsg(`❌ 导出失败：${e?.message || e}`);
      setExporting(false);
      setCurrentJobId("");
    }
  };

  const handleCancelExport = async () => {
    if (pollTimerRef.current !== null) {
      window.clearTimeout(pollTimerRef.current);
      pollTimerRef.current = null;
    }
    const jid = currentJobId;
    setModalMsg("正在取消并清理临时文件...");
    try {
      if (jid) await fetch(`/api/export-cancel?jobId=${encodeURIComponent(jid)}`, { method: "POST" });
    } catch {}
    setExporting(false);
    setCurrentJobId("");
    setProgress(0);
    setModalMsg("已取消导出，临时文件已清理。");
  };

  return (
    <div
      style={{
        minHeight: "100vh",
        background: "radial-gradient(circle at 50% 0%, #151426 0%, #07070d 70%)",
        color: "#f4f1ea",
        fontFamily: '"Microsoft YaHei", "PingFang SC", system-ui, sans-serif',
        display: "flex",
        flexDirection: "column",
        alignItems: "center",
        padding: "20px 24px 32px",
        boxSizing: "border-box",
      }}
    >
      <div
        style={{
          width: "100%",
          maxWidth: 1120,
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
          marginBottom: 16,
          flexWrap: "wrap",
          gap: 12,
        }}
      >
        <div>
          <div style={{ fontSize: 20, fontWeight: 700, letterSpacing: 1, color: accentColor }}>
            {projectTitle}
          </div>
          <div style={{ fontSize: 12, color: "#9da3b8", marginTop: 3 }}>
            {cur.subtitle} · 时长 {(cur.frames / curFps).toFixed(1)}s
          </div>
        </div>

        <div style={{ display: "flex", gap: 8, flexWrap: "wrap", alignItems: "center" }}>
          {episodes.map((ep) => {
            const active = ep.id === cur.id;
            return (
              <button
                key={ep.id}
                onClick={() => setEpId(ep.id)}
                style={{
                  padding: "7px 14px",
                  borderRadius: 999,
                  border: active ? `1px solid ${accentColor}` : "1px solid rgba(255,255,255,0.14)",
                  background: active ? "rgba(244, 201, 107, 0.18)" : "rgba(255,255,255,0.04)",
                  color: active ? "#ffe8a3" : "#c6cad8",
                  fontSize: 13,
                  cursor: "pointer",
                  fontWeight: active ? 600 : 400,
                }}
              >
                {ep.label}
              </button>
            );
          })}
          {!isStandalone && (
            <button
              onClick={() => {
                setModalMsg("");
                setProgress(0);
                setModalOpen(true);
              }}
              style={{
                marginLeft: 6,
                padding: "8px 18px",
                borderRadius: 8,
                border: "none",
                background: "linear-gradient(135deg, #e5b858, #c98b2c)",
                color: "#0c0a06",
                fontWeight: 700,
                fontSize: 13,
                cursor: "pointer",
              }}
            >
              导出 / 下载
            </button>
          )}
        </div>
      </div>

      <div
        style={{
          width: "100%",
          maxWidth: 1120,
          aspectRatio: `${curW} / ${curH}`,
          borderRadius: 14,
          overflow: "hidden",
          border: "1px solid rgba(244, 201, 107, 0.25)",
          boxShadow: "0 24px 70px rgba(0, 0, 0, 0.72)",
          background: "#040408",
        }}
      >
        <Player
          key={cur.id}
          component={cur.component}
          durationInFrames={cur.frames}
          compositionWidth={curW}
          compositionHeight={curH}
          fps={curFps}
          controls
          spaceKeyToPlayOrPause
          doubleClickToFullscreen
          style={{ width: "100%", height: "100%" }}
        />
      </div>

      {modalOpen && (
        <div
          onClick={() => !exporting && setModalOpen(false)}
          style={{
            position: "fixed",
            inset: 0,
            background: "rgba(4, 4, 10, 0.76)",
            backdropFilter: "blur(6px)",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            zIndex: 999,
          }}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            style={{
              width: "100%",
              maxWidth: 460,
              background: "#131320",
              border: "1px solid rgba(244, 201, 107, 0.3)",
              borderRadius: 14,
              padding: "22px 24px",
              boxShadow: "0 24px 64px rgba(0,0,0,0.8)",
            }}
          >
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 16 }}>
              <div style={{ fontSize: 17, fontWeight: 700, color: accentColor }}>导出成片 · {cur.label}</div>
              <button
                disabled={exporting}
                onClick={() => setModalOpen(false)}
                style={{ background: "transparent", border: "none", color: "#8f96ad", fontSize: 20, cursor: exporting ? "not-allowed" : "pointer" }}
              >
                ×
              </button>
            </div>

            <div style={{ display: "flex", flexDirection: "column", gap: 14 }}>
              <label style={{ display: "flex", flexDirection: "column", gap: 6, fontSize: 13, color: "#cfd5e4" }}>
                导出格式
                <select
                  disabled={exporting}
                  value={fmt}
                  onChange={(e) => {
                    const nextFmt = e.target.value as ExportFmt;
                    setFmt(nextFmt);
                    if (nextFmt === "mp4" && resOpt === "orig") {
                      setResOpt(preset === "fast" ? "1280x720" : "1920x1080");
                    }
                  }}
                  style={{ background: "#0b0b14", color: "#f4f1ea", border: "1px solid rgba(255,255,255,0.16)", borderRadius: 8, padding: "9px 12px", fontSize: 13 }}
                >
                  <option value="html">HTML5 离线单文件（与预览 100% 像素级一致）</option>
                  <option value="mp4">MP4 高清视频（BT.709 鲜亮原色）</option>
                  <option value="vf">VF02 纯矢量成片（.vf · 8 重质检）</option>
                  <option value="webm">WebM 视频</option>
                  <option value="gif">GIF 动图</option>
                  <option value="swf">SWF 矢量动画</option>
                </select>
              </label>

              {fmt === "mp4" && (
                <label style={{ display: "flex", flexDirection: "column", gap: 6, fontSize: 13, color: "#cfd5e4" }}>
                  画质与速度预设（全档锁定 BT.709 不发灰）
                  <select
                    disabled={exporting}
                    value={preset}
                    onChange={(e) => {
                      const nextPreset = e.target.value as "fast" | "balanced" | "ultra";
                      setPreset(nextPreset);
                      setResOpt(nextPreset === "fast" ? "1280x720" : "1920x1080");
                    }}
                    style={{ background: "#0b0b14", color: "#f4f1ea", border: "1px solid rgba(255,255,255,0.16)", borderRadius: 8, padding: "9px 12px", fontSize: 13 }}
                  >
                    <option value="fast">⚡ 极速轻量（JPEG 90 · CRF 23 · 最快最小）</option>
                    <option value="balanced">🎬 均衡高清（JPEG 94 · CRF 20 · 推荐）</option>
                    <option value="ultra">💎 超清母带（无损 PNG 帧 · CRF 17 · 存档级）</option>
                  </select>
                </label>
              )}

              <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12 }}>
                <label style={{ display: "flex", flexDirection: "column", gap: 6, fontSize: 13, color: "#cfd5e4" }}>
                  输出分辨率
                  <select
                    disabled={exporting}
                    value={resOpt}
                    onChange={(e) => setResOpt(e.target.value)}
                    style={{ background: "#0b0b14", color: "#f4f1ea", border: "1px solid rgba(255,255,255,0.16)", borderRadius: 8, padding: "9px 12px", fontSize: 13 }}
                  >
                    <option value="orig">工程原始分辨率 ({curW}×{curH})</option>
                    <option value="1920x1080">1080p (1920×1080)</option>
                    <option value="1280x720">720p (1280×720)</option>
                    <option value="854x480">480p (854×480)</option>
                  </select>
                </label>
                <label style={{ display: "flex", flexDirection: "column", gap: 6, fontSize: 13, color: "#cfd5e4" }}>
                  帧率 (FPS)
                  <select
                    disabled={exporting}
                    value={fps}
                    onChange={(e) => setFps(e.target.value)}
                    style={{ background: "#0b0b14", color: "#f4f1ea", border: "1px solid rgba(255,255,255,0.16)", borderRadius: 8, padding: "9px 12px", fontSize: 13 }}
                  >
                    <option value="12">12 fps（轻量/GIF）</option>
                    <option value="24">24 fps（电影标准）</option>
                    <option value="30">30 fps（流畅视频）</option>
                    <option value="60">60 fps（高帧率）</option>
                  </select>
                </label>
              </div>

              {(exporting || progress > 0 || modalMsg) && (
                <div style={{ marginTop: 4 }}>
                  <div style={{ height: 8, borderRadius: 99, background: "rgba(255,255,255,0.08)", overflow: "hidden", marginBottom: 8 }}>
                    <div style={{ width: `${progress}%`, height: "100%", background: "linear-gradient(90deg, #e5b858, #48d1ff)", transition: "width 0.35s ease" }} />
                  </div>
                  <div style={{ fontSize: 12.5, color: "#d7dceb", lineHeight: 1.5 }}>{modalMsg}</div>
                </div>
              )}

              <div style={{ display: "flex", justifyContent: "flex-end", gap: 10, marginTop: 8 }}>
                {exporting && (
                  <button
                    onClick={handleCancelExport}
                    style={{
                      padding: "9px 16px",
                      borderRadius: 8,
                      border: "1px solid rgba(255, 107, 129, 0.55)",
                      background: "rgba(255, 107, 129, 0.14)",
                      color: "#ffb3be",
                      fontWeight: 600,
                      fontSize: 13,
                      cursor: "pointer",
                    }}
                  >
                    取消导出
                  </button>
                )}
                {lastDownload && !exporting && (
                  <button
                    onClick={() => triggerDownload(lastDownload.url, lastDownload.name)}
                    style={{ padding: "9px 16px", borderRadius: 8, border: "1px solid rgba(244, 201, 107, 0.5)", background: "rgba(244, 201, 107, 0.14)", color: "#ffe8a3", fontWeight: 600, fontSize: 13, cursor: "pointer" }}
                  >
                    重新下载
                  </button>
                )}
                <button
                  disabled={exporting}
                  onClick={handleStartExport}
                  style={{
                    padding: "9px 20px",
                    borderRadius: 8,
                    border: "none",
                    background: exporting ? "#4a4d5c" : "linear-gradient(135deg, #e5b858, #c98b2c)",
                    color: exporting ? "#b7bccd" : "#0c0a06",
                    fontWeight: 700,
                    fontSize: 13,
                    cursor: exporting ? "wait" : "pointer",
                  }}
                >
                  {exporting ? "导出中..." : "开始导出并下载"}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export function mountDirectorShell(props: DirectorShellProps) {
  const el = document.getElementById("root");
  if (el) createRoot(el).render(<DirectorShell {...props} />);
}
