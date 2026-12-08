# ColorScene (阶段一 MVP)

**ColorScene** 是一款移动端优先的场景色卡提取与跨领域视觉灵感应用。全链路仅需一个 **火山引擎方舟 `ARK_API_KEY`** —— 拍照或上传本地图片即可秒级预览色卡、通过火山方舟多模态大模型提取精准 RGB/HEX 核心色值与美学解读、用软件按 RGB 渲染并导出高清 PNG 色卡图，同时异步推荐 **时尚穿搭 / 自然风光 / 空间与平面设计** 抖音同色系灵感内容。

---

## 核心特性

- **单一密钥，三阶段渐进式异步加载**：
  1. **秒级预览 (`POST /api/palette`)**：上传图片后 `<1s` 呈现初版 RGB 色卡预览，避免长时间空白等待。
  2. **火山方舟多模态提色与美学解析 (`POST /api/insight`)**：调用 `doubao-seed-evolving` 精准识别场景核心色值（中文色名、精确 RGB、HEX、视觉占比）及美学情绪点评，无缝升级色卡。
  3. **火山方舟抖音内容推荐 (`POST /api/videos/search`)**：结合提取出的 RGB 色卡与美学氛围，生成时尚穿搭、自然风光、空间/平面设计三栏抖音灵感推荐卡片（含爆款主题、色彩匹配解读、视觉看点、可一键复制的 `#话题标签` 与搜索词，以及直达抖音对应搜索页的链接；如账号已开通火山方舟联网内容插件，可设置 `ARK_ENABLE_WEB_SEARCH=true` 开启实时联网检索）。
- **软件 RGB 渲染与高清色卡图导出**：页面与 HTML5 Canvas 均按精确 `rgb(R, G, B)` 渲染色块，支持一键复制单个/整组色值，以及生成下载含原图与 RGB 标注的高清 PNG 色卡。
- **离线容错降级**：未配置 `ARK_API_KEY` 时自动降级至本地 K-Means + HSV 色彩学引擎与本地抖音灵感模板。

---

## 技术栈

| 层级 | 技术选型 |
| :--- | :--- |
| 前端 | Vite 8 + React 19 + Tailwind CSS v4 + Lucide Icons + HTML5 Canvas |
| 后端 | Python 3.10+ + FastAPI + Uvicorn + HTTPX + Pydantic v2 |
| 多模态提色 & 抖音推荐 | 火山引擎方舟 Volcengine Ark Responses API (`doubao-seed-evolving`) |
| 快速预览与离线降级 | Pillow + NumPy + Scikit-learn (K-Means) |

---

## 快速开始

### 1. 配置并启动后端

```bash
cd backend

# 创建并激活虚拟环境
python3 -m venv .venv
source .venv/bin/activate  # Windows: .venv\Scripts\activate

# 安装依赖
pip install -r requirements.txt

# 复制环境变量模板并填入密钥
cp .env.example .env
```

编辑 `backend/.env`：

```dotenv
ARK_API_KEY=你的火山方舟API_Key
ARK_MODEL=doubao-seed-evolving
ARK_BASE_URL=https://ark.cn-beijing.volces.com/api/v3
ARK_ENABLE_WEB_SEARCH=false
```

启动 FastAPI 服务（默认监听 `8000` 端口）：

```bash
uvicorn main:app --host 0.0.0.0 --port 8000 --reload
```

### 2. 启动前端

```bash
cd frontend
npm install
npm run dev
```

前端默认运行在 `http://localhost:5173`，已通过 [vite.config.js](frontend/vite.config.js) 将 `/api` 自动代理至 `http://127.0.0.1:8000`。

---

## 后端 API 接口一览

| 接口 | 方法 | 说明 |
| :--- | :--- | :--- |
| `/api/health` | `GET` | 查看服务健康状态、当前模型及火山方舟配置状态 |
| `/api/palette` | `POST` | 上传图片（`multipart/form-data`），毫秒级返回本地快速预览色卡 |
| `/api/insight` | `POST` | 上传图片，调用火山方舟提取精准 RGB 色卡（含中文色名）与美学解读 |
| `/api/videos/search` | `POST` | 传入色卡与检索方向，由火山方舟返回三领域抖音推荐内容 |
| `/api/analyze` | `POST` | 一站式聚合接口（依次执行火山方舟提色解析与抖音推荐生成） |

详细架构与目录规划见 [SPEC.md](SPEC.md)。
