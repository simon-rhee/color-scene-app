import { useState } from 'react';
import {
  Check,
  Edit3,
  Eye,
  EyeOff,
  KeyRound,
  Paintbrush,
  Plus,
  RotateCcw,
  Server,
  Smartphone,
  Trash2,
} from 'lucide-react';
import { createDefaultArkProfile } from '../services/colorSceneApi.js';

function maskKey(key) {
  if (!key) return '未填写密钥';
  if (key.length <= 12) return '••••••••';
  return `${key.slice(0, 8)}••••${key.slice(-5)}`;
}

export default function SettingsPanel({
  settings,
  activeTheme,
  palette,
  onSaveSettings,
  onResetTheme,
}) {
  const [editingId, setEditingId] = useState(null);
  const [isAdding, setIsAdding] = useState(false);
  const [showKey, setShowKey] = useState(false);
  const [savedTip, setSavedTip] = useState('');

  // Form state for adding or editing a profile
  const [formName, setFormName] = useState('');
  const [formKey, setFormKey] = useState('');
  const [formModel, setFormModel] = useState('doubao-seed-evolving');
  const [formBaseUrl, setFormBaseUrl] = useState('https://ark.cn-beijing.volces.com/api/v3');

  const [backendUrlInput, setBackendUrlInput] = useState(settings.backendUrl || '');

  const flashSaved = (msg) => {
    setSavedTip(msg);
    window.setTimeout(() => setSavedTip(''), 2000);
  };

  const handleSwitchMode = (mode) => {
    onSaveSettings({ ...settings, mode });
    flashSaved(mode === 'direct' ? '已切换为直连火山方舟模式' : '已切换为连接 FastAPI 后端模式');
  };

  const handleSelectProfile = (profileId) => {
    onSaveSettings({ ...settings, mode: 'direct', activeProfileId: profileId });
    flashSaved('已切换当前使用的 API');
  };

  const startAddProfile = () => {
    setEditingId(null);
    setIsAdding(true);
    setShowKey(false);
    setFormName('');
    setFormKey('');
    setFormModel('doubao-seed-evolving');
    setFormBaseUrl('https://ark.cn-beijing.volces.com/api/v3');
  };

  const startEditProfile = (profile) => {
    setIsAdding(false);
    setEditingId(profile.id);
    setShowKey(false);
    setFormName(profile.name || '');
    setFormKey(profile.apiKey || '');
    setFormModel(profile.model || 'doubao-seed-evolving');
    setFormBaseUrl(profile.baseUrl || 'https://ark.cn-beijing.volces.com/api/v3');
  };

  const cancelForm = () => {
    setIsAdding(false);
    setEditingId(null);
  };

  const handleSubmitProfile = (e) => {
    e.preventDefault();
    const trimmedName = formName.trim() || '我的自定义 API';
    const trimmedKey = formKey.trim();
    const trimmedModel = formModel.trim() || 'doubao-seed-evolving';
    const trimmedBase =
      formBaseUrl.trim().replace(/\/+$/, '') || 'https://ark.cn-beijing.volces.com/api/v3';

    if (isAdding) {
      const newProfile = {
        id: `custom-${Date.now()}`,
        name: trimmedName,
        apiKey: trimmedKey,
        model: trimmedModel,
        baseUrl: trimmedBase,
        isBuiltIn: false,
      };
      onSaveSettings({
        ...settings,
        mode: 'direct',
        activeProfileId: newProfile.id,
        profiles: [...settings.profiles, newProfile],
      });
      setIsAdding(false);
      flashSaved(`已添加并启用「${trimmedName}」`);
      return;
    }

    if (editingId) {
      const updated = settings.profiles.map((p) =>
        p.id === editingId
          ? {
              ...p,
              name: trimmedName,
              apiKey: trimmedKey,
              model: trimmedModel,
              baseUrl: trimmedBase,
            }
          : p
      );
      onSaveSettings({ ...settings, profiles: updated });
      setEditingId(null);
      flashSaved(`已更新「${trimmedName}」`);
    }
  };

  const handleDeleteProfile = (profileId) => {
    const remaining = settings.profiles.filter((p) => p.id !== profileId);
    if (remaining.length === 0) return;
    const nextActive =
      settings.activeProfileId === profileId ? remaining[0].id : settings.activeProfileId;
    onSaveSettings({
      ...settings,
      activeProfileId: nextActive,
      profiles: remaining,
    });
    if (editingId === profileId) setEditingId(null);
    flashSaved('已删除该自定义 API');
  };

  const handleResetBuiltIn = () => {
    const builtIn = createDefaultArkProfile();
    const others = settings.profiles.filter((p) => p.id !== builtIn.id);
    onSaveSettings({
      ...settings,
      activeProfileId: builtIn.id,
      profiles: [builtIn, ...others],
    });
    setEditingId(null);
    setIsAdding(false);
    flashSaved('已恢复默认火山方舟 API 配置');
  };

  const handleSaveBackendUrl = (e) => {
    e.preventDefault();
    onSaveSettings({
      ...settings,
      mode: 'backend',
      backendUrl: backendUrlInput.trim().replace(/\/+$/, ''),
    });
    flashSaved('后端地址已保存');
  };

  return (
    <section aria-label="接口与主题设置" className="animate-fade-up space-y-5">
      {/* Run Mode & API Profile Management */}
      <div className="rounded-2xl border border-stone-line bg-ivory p-4 sm:p-6 shadow-[0_1px_3px_rgba(25,24,22,0.04)] theme-surface-transition">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-stone-line pb-4">
          <div>
            <span className="text-[11px] font-medium uppercase tracking-[0.14em] text-muted">
              API & ENGINE SETTINGS
            </span>
            <h2 className="mt-0.5 font-serif text-lg sm:text-xl font-semibold text-ink">
              API 管理与运行模式
            </h2>
          </div>

          {savedTip && (
            <span
              role="status"
              className="inline-flex items-center gap-1 rounded-full px-3 py-1 text-xs font-medium btn-theme-primary"
            >
              <Check className="h-3.5 w-3.5" />
              <span>{savedTip}</span>
            </span>
          )}
        </div>

        {/* Mode switch */}
        <div className="mt-4 grid grid-cols-2 gap-2 rounded-xl border border-stone-line bg-paper p-1">
          <button
            id="btn-mode-direct"
            type="button"
            onClick={() => handleSwitchMode('direct')}
            className={`flex min-h-[40px] items-center justify-center gap-1.5 rounded-lg px-3 py-2 text-xs font-medium transition cursor-pointer ${
              settings.mode === 'direct'
                ? 'btn-theme-primary shadow-xs'
                : 'text-graphite hover:bg-ivory hover:text-ink'
            }`}
          >
            <Smartphone className="h-3.5 w-3.5" />
            <span>直连火山方舟 API</span>
          </button>
          <button
            id="btn-mode-backend"
            type="button"
            onClick={() => handleSwitchMode('backend')}
            className={`flex min-h-[40px] items-center justify-center gap-1.5 rounded-lg px-3 py-2 text-xs font-medium transition cursor-pointer ${
              settings.mode === 'backend'
                ? 'btn-theme-primary shadow-xs'
                : 'text-graphite hover:bg-ivory hover:text-ink'
            }`}
          >
            <Server className="h-3.5 w-3.5" />
            <span>连接 FastAPI 后端</span>
          </button>
        </div>

        {settings.mode === 'direct' ? (
          <div className="mt-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="text-xs text-graphite">
                默认已内置你的火山方舟 API，可随时修改或添加多组自己的 API 密钥自由切换。
              </p>
              <div className="flex items-center gap-2">
                <button
                  id="btn-reset-default-api"
                  type="button"
                  onClick={handleResetBuiltIn}
                  className="inline-flex items-center gap-1 rounded-lg border border-stone-line bg-paper px-2.5 py-1.5 text-[11px] font-medium text-graphite hover:text-ink cursor-pointer"
                >
                  <RotateCcw className="h-3 w-3" />
                  <span>恢复默认</span>
                </button>
                <button
                  id="btn-add-api-profile"
                  type="button"
                  onClick={startAddProfile}
                  className="inline-flex items-center gap-1 rounded-lg px-3 py-1.5 text-xs font-medium btn-theme-primary cursor-pointer"
                >
                  <Plus className="h-3.5 w-3.5" />
                  <span>添加自己的 API</span>
                </button>
              </div>
            </div>

            {/* Profile list */}
            <div className="space-y-2.5">
              {settings.profiles.map((profile) => {
                const isActive = profile.id === settings.activeProfileId;
                return (
                  <div
                    key={profile.id}
                    className={`rounded-xl border p-3.5 transition ${
                      isActive
                        ? 'border-terracotta bg-paper/90 shadow-2xs'
                        : 'border-stone-line bg-paper/45 hover:border-ink/30'
                    }`}
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <button
                        type="button"
                        onClick={() => handleSelectProfile(profile.id)}
                        className="flex items-center gap-2.5 text-left cursor-pointer"
                      >
                        <span
                          className={`flex h-5 w-5 items-center justify-center rounded-full border ${
                            isActive
                              ? 'border-transparent btn-theme-primary'
                              : 'border-stone-line bg-ivory'
                          }`}
                        >
                          {isActive && <Check className="h-3 w-3" />}
                        </span>
                        <div>
                          <div className="flex items-center gap-1.5">
                            <span className="text-sm font-semibold text-ink">
                              {profile.name}
                            </span>
                            {profile.isBuiltIn && (
                              <span className="rounded bg-ivory px-1.5 py-0.5 text-[10px] font-medium text-terracotta border border-stone-line">
                                默认内置
                              </span>
                            )}
                            {isActive && (
                              <span className="rounded px-1.5 py-0.5 text-[10px] font-medium btn-theme-primary">
                                使用中
                              </span>
                            )}
                          </div>
                          <p className="mt-0.5 font-mono text-[11px] text-muted">
                            {profile.model} · {maskKey(profile.apiKey)}
                          </p>
                        </div>
                      </button>

                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => startEditProfile(profile)}
                          className="inline-flex items-center gap-1 rounded-lg border border-stone-line bg-ivory px-2.5 py-1 text-[11px] font-medium text-ink hover:border-ink/40 cursor-pointer"
                        >
                          <Edit3 className="h-3 w-3" />
                          <span>修改</span>
                        </button>
                        {!profile.isBuiltIn && (
                          <button
                            type="button"
                            onClick={() => handleDeleteProfile(profile.id)}
                            aria-label={`删除 ${profile.name}`}
                            className="inline-flex items-center gap-1 rounded-lg border border-stone-line bg-ivory px-2 py-1 text-[11px] font-medium text-red-700 hover:border-red-300 cursor-pointer"
                          >
                            <Trash2 className="h-3 w-3" />
                          </button>
                        )}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Add / Edit Form */}
            {(isAdding || editingId) && (
              <form
                onSubmit={handleSubmitProfile}
                className="rounded-xl border border-terracotta/50 bg-paper p-4 space-y-3"
              >
                <h3 className="text-xs font-semibold text-ink">
                  {isAdding ? '新增自定义火山方舟 API' : '修改当前 API 配置'}
                </h3>

                <div>
                  <label className="block text-[11px] font-medium text-graphite">
                    配置名称
                  </label>
                  <input
                    id="input-profile-name"
                    type="text"
                    value={formName}
                    onChange={(e) => setFormName(e.target.value)}
                    placeholder="例如：我的豆包 API"
                    className="mt-1 w-full rounded-xl border border-stone-line bg-ivory px-3 py-2 text-xs text-ink outline-none focus:border-terracotta"
                  />
                </div>

                <div>
                  <label className="flex items-center gap-1 text-[11px] font-medium text-graphite">
                    <KeyRound className="h-3 w-3 text-terracotta" />
                    <span>ARK_API_KEY</span>
                  </label>
                  <div className="relative mt-1">
                    <input
                      id="input-ark-api-key"
                      type={showKey ? 'text' : 'password'}
                      value={formKey}
                      onChange={(e) => setFormKey(e.target.value)}
                      placeholder="填入 ark-xxxx 密钥"
                      className="w-full rounded-xl border border-stone-line bg-ivory px-3 py-2 pr-9 font-mono text-xs text-ink outline-none focus:border-terracotta"
                    />
                    <button
                      type="button"
                      onClick={() => setShowKey((v) => !v)}
                      className="absolute right-2.5 top-1/2 -translate-y-1/2 text-muted hover:text-ink cursor-pointer"
                    >
                      {showKey ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                    </button>
                  </div>
                </div>

                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <div>
                    <label className="block text-[11px] font-medium text-graphite">
                      模型名称 / 接入点 ID
                    </label>
                    <input
                      id="input-ark-model"
                      type="text"
                      value={formModel}
                      onChange={(e) => setFormModel(e.target.value)}
                      className="mt-1 w-full rounded-xl border border-stone-line bg-ivory px-3 py-2 font-mono text-xs text-ink outline-none focus:border-terracotta"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-medium text-graphite">
                      API Base URL
                    </label>
                    <input
                      id="input-ark-base"
                      type="url"
                      value={formBaseUrl}
                      onChange={(e) => setFormBaseUrl(e.target.value)}
                      className="mt-1 w-full rounded-xl border border-stone-line bg-ivory px-3 py-2 font-mono text-xs text-ink outline-none focus:border-terracotta"
                    />
                  </div>
                </div>

                <div className="flex justify-end gap-2 pt-2">
                  <button
                    type="button"
                    onClick={cancelForm}
                    className="rounded-lg border border-stone-line bg-ivory px-3.5 py-1.5 text-xs font-medium text-ink cursor-pointer"
                  >
                    取消
                  </button>
                  <button
                    id="btn-save-api-profile"
                    type="submit"
                    className="rounded-lg px-4 py-1.5 text-xs font-medium btn-theme-primary cursor-pointer"
                  >
                    保存配置
                  </button>
                </div>
              </form>
            )}
          </div>
        ) : (
          <form onSubmit={handleSaveBackendUrl} className="mt-5 space-y-3">
            <div>
              <label htmlFor="input-backend-url" className="block text-xs font-medium text-ink">
                FastAPI 后端服务地址（网页本地开发留空即可走代理）
              </label>
              <input
                id="input-backend-url"
                type="url"
                value={backendUrlInput}
                onChange={(e) => setBackendUrlInput(e.target.value)}
                placeholder="例如 http://192.168.1.10:8000"
                className="mt-1.5 w-full rounded-xl border border-stone-line bg-paper px-3.5 py-2.5 font-mono text-xs text-ink outline-none focus:border-terracotta"
              />
            </div>
            <button
              type="submit"
              className="rounded-xl px-4 py-2 text-xs font-medium btn-theme-primary cursor-pointer"
            >
              保存后端地址
            </button>
          </form>
        )}
      </div>

      {/* Dynamic UI Background Theme Status Card */}
      <div className="rounded-2xl border border-stone-line glass-card p-4 sm:p-6 shadow-[0_4px_20px_rgba(25,24,22,0.08)] theme-surface-transition">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <span
              className="flex h-10 w-10 items-center justify-center rounded-xl border border-stone-line shadow-2xs transition-colors duration-500"
              style={{
                backgroundColor: 'var(--theme-canvas)',
                color: 'var(--theme-bg-ink)',
              }}
            >
              <Paintbrush className="h-4 w-4" />
            </span>
            <div>
              <h3 className="font-serif text-base font-semibold text-ink">
                当前动态背景色：{activeTheme?.accentName || '默认纸感主题'}
              </h3>
              <p className="mt-0.5 font-mono text-[11px] text-muted">
                {activeTheme?.isDynamic
                  ? `背景 ${activeTheme.accentHex} · 已同步光晕动效与高对比度字体`
                  : '未提取色卡前保持默认纸感主题，提色后自动切为色卡背景'}
              </p>
            </div>
          </div>

          <button
            id="btn-reset-theme"
            type="button"
            onClick={() => {
              onResetTheme();
              flashSaved('已恢复默认纸感主题');
            }}
            className="inline-flex items-center gap-1.5 rounded-lg border border-stone-line bg-paper px-3 py-1.5 text-xs font-medium text-ink hover:border-ink/40 cursor-pointer"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            <span>恢复默认主题</span>
          </button>
        </div>

        {palette?.length > 0 && (
          <div className="mt-4 flex h-3 w-full overflow-hidden rounded-full border border-stone-line">
            {palette.map((sw, idx) => (
              <div
                key={sw.hex + idx}
                style={{
                  backgroundColor: `rgb(${sw.rgb.join(', ')})`,
                  flexGrow: Math.max(sw.percentage, 8),
                }}
              />
            ))}
          </div>
        )}
      </div>
    </section>
  );
}
