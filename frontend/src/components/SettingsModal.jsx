import { useState } from 'react';
import { Eye, EyeOff, KeyRound, Server, Smartphone, X } from 'lucide-react';

export default function SettingsModal({ isOpen, settings, onClose, onSave }) {
  const [mode, setMode] = useState(settings.mode || 'direct');
  const [arkApiKey, setArkApiKey] = useState(settings.arkApiKey || '');
  const [arkModel, setArkModel] = useState(settings.arkModel || 'doubao-seed-evolving');
  const [arkBaseUrl, setArkBaseUrl] = useState(
    settings.arkBaseUrl || 'https://ark.cn-beijing.volces.com/api/v3'
  );
  const [backendUrl, setBackendUrl] = useState(settings.backendUrl || '');
  const [showKey, setShowKey] = useState(false);

  if (!isOpen) return null;

  const handleSubmit = (e) => {
    e.preventDefault();
    onSave({
      mode,
      arkApiKey,
      arkModel,
      arkBaseUrl,
      backendUrl,
    });
    onClose();
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="接口与密钥设置"
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-ink/45 p-0 sm:p-4 backdrop-blur-xs"
    >
      <div className="w-full max-w-lg rounded-t-2xl sm:rounded-2xl border border-stone-line bg-ivory p-5 sm:p-6 shadow-xl">
        <div className="flex items-center justify-between border-b border-stone-line pb-3.5">
          <div>
            <h2 className="font-serif text-lg font-semibold text-ink">接口与运行模式设置</h2>
            <p className="mt-0.5 text-xs text-muted">密钥仅保存在本机浏览器/手机本地存储中</p>
          </div>
          <button
            id="btn-close-settings"
            type="button"
            onClick={onClose}
            aria-label="关闭设置"
            className="flex h-8 w-8 items-center justify-center rounded-lg border border-stone-line bg-paper text-graphite hover:text-ink cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="mt-4 space-y-4">
          <div className="grid grid-cols-2 gap-2 rounded-xl border border-stone-line bg-paper p-1">
            <button
              type="button"
              onClick={() => setMode('direct')}
              className={`flex items-center justify-center gap-1.5 rounded-lg px-3 py-2 text-xs font-medium transition cursor-pointer ${
                mode === 'direct'
                  ? 'bg-ink text-ivory'
                  : 'text-graphite hover:bg-ivory hover:text-ink'
              }`}
            >
              <Smartphone className="h-3.5 w-3.5" />
              <span>手机直连火山方舟</span>
            </button>
            <button
              type="button"
              onClick={() => setMode('backend')}
              className={`flex items-center justify-center gap-1.5 rounded-lg px-3 py-2 text-xs font-medium transition cursor-pointer ${
                mode === 'backend'
                  ? 'bg-ink text-ivory'
                  : 'text-graphite hover:bg-ivory hover:text-ink'
              }`}
            >
              <Server className="h-3.5 w-3.5" />
              <span>连接 FastAPI 后端</span>
            </button>
          </div>

          {mode === 'direct' ? (
            <div className="space-y-3.5">
              <div>
                <label
                  htmlFor="input-ark-api-key"
                  className="flex items-center gap-1.5 text-xs font-medium text-ink"
                >
                  <KeyRound className="h-3.5 w-3.5 text-terracotta" />
                  <span>火山方舟 ARK_API_KEY</span>
                </label>
                <div className="relative mt-1.5">
                  <input
                    id="input-ark-api-key"
                    type={showKey ? 'text' : 'password'}
                    value={arkApiKey}
                    onChange={(e) => setArkApiKey(e.target.value)}
                    placeholder="填入你的 ark-xxxx 密钥"
                    className="w-full rounded-xl border border-stone-line bg-paper px-3.5 py-2.5 pr-10 font-mono text-xs text-ink outline-none focus:border-ink"
                  />
                  <button
                    type="button"
                    onClick={() => setShowKey((v) => !v)}
                    aria-label={showKey ? '隐藏密钥' : '显示密钥'}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 text-muted hover:text-ink cursor-pointer"
                  >
                    {showKey ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </button>
                </div>
                <p className="mt-1 text-[11px] text-muted">
                  手机端直连无需电脑后端；未填写时自动使用本地离线 RGB 提色引擎。
                </p>
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label htmlFor="input-ark-model" className="block text-xs font-medium text-ink">
                    模型名称 / 接入点
                  </label>
                  <input
                    id="input-ark-model"
                    type="text"
                    value={arkModel}
                    onChange={(e) => setArkModel(e.target.value)}
                    className="mt-1.5 w-full rounded-xl border border-stone-line bg-paper px-3 py-2 font-mono text-xs text-ink outline-none focus:border-ink"
                  />
                </div>
                <div>
                  <label htmlFor="input-ark-base" className="block text-xs font-medium text-ink">
                    API Base URL
                  </label>
                  <input
                    id="input-ark-base"
                    type="url"
                    value={arkBaseUrl}
                    onChange={(e) => setArkBaseUrl(e.target.value)}
                    className="mt-1.5 w-full rounded-xl border border-stone-line bg-paper px-3 py-2 font-mono text-xs text-ink outline-none focus:border-ink"
                  />
                </div>
              </div>
            </div>
          ) : (
            <div>
              <label htmlFor="input-backend-url" className="block text-xs font-medium text-ink">
                FastAPI 后端地址（网页本地开发可留空）
              </label>
              <input
                id="input-backend-url"
                type="url"
                value={backendUrl}
                onChange={(e) => setBackendUrl(e.target.value)}
                placeholder="例如 http://192.168.1.10:8000"
                className="mt-1.5 w-full rounded-xl border border-stone-line bg-paper px-3.5 py-2.5 font-mono text-xs text-ink outline-none focus:border-ink"
              />
              <p className="mt-1.5 text-[11px] text-muted">
                适合在电脑或云服务器已部署 backend/.env 的场景。
              </p>
            </div>
          )}

          <div className="flex items-center justify-end gap-2 border-t border-stone-line pt-4">
            <button
              type="button"
              onClick={onClose}
              className="rounded-xl border border-stone-line bg-paper px-4 py-2 text-xs font-medium text-ink hover:border-ink/40 cursor-pointer"
            >
              取消
            </button>
            <button
              id="btn-save-settings"
              type="submit"
              className="rounded-xl bg-ink px-5 py-2 text-xs font-medium text-ivory hover:bg-ink/90 cursor-pointer"
            >
              保存设置
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
