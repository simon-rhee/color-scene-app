# ColorScene (阶段一 MVP)

**ColorScene** 是一款移动端优先的场景色卡提取与跨领域视频灵感应用。拍照或上传本地图片即可秒级预览色卡、通过火山方舟多模态大模型提取精准 RGB/HEX 核心色值与美学解读、用软件按 RGB 渲染并下载高清色卡图，同时异步匹配 **时尚穿搭 / 自然风光 / 空间与平面设计** 高清视频流。

---

## 核心特性

- **三阶段渐进式异步加载**：
  1. **秒级预览 (`POST /api/palette`)**：上传图片后 `<200ms` 呈现初版 RGB 色卡预览，避免长时间空白等待。
  2. **多模态精修与美学解析 (`POST /api/insight`)**：调用火山方舟 `doubao-seed-evolving` 识别场景最具视觉代表性的核心色值（含中文色名、精确 RGB、HEX、视觉占比）及色彩美学点评，无缝升级色卡。
  3. **跨领域高清视频匹配 (`POST /api/videos/search`)**：根据 AI 生成的英文检索词，并发请求 Pexels API 加载时尚穿搭、自然风光、空间/平面设计三栏高清视频。
- **软件 RGB 渲染与高清色卡图导出**：页面与 HTML5 Canvas 均按精确 `rgb(R, G, B)` 渲染色块，支持点击复制单个/整组色值，以及一键生成并下载含原图与 RGB 标注的高清 PNG 色卡。
- **离线容错降级**：未配置 `ARK_API_KEY` 时自动降级至本地 K-Means + HSV 色彩学引擎；未配置 `PEXELS_API_KEY` 时页面正常展示色卡与美学解读。

---

## 技术栈

| 层级 | 技术选型 |
| :--- | :--- |
| 前端 | Vite 8 + React 19 + Tailwind CSS v4 + Lucide Icons + HTML5 Canvas |
| 后端 | Python 3.10+ + FastAPI + Uvicorn + HTTPX + Pydantic v2 |
| 多模态 AI | 火山引擎方舟 Volcengine Ark Responses API (`doubao-seed-evolving`) |
| 图像预处理与降级 | Pillow + NumPy + Scikit-learn (K-Means) |
| 视频检索 | Pexels Videos API (`https://api.pexels.com/videos/search`) |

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

# 复制环境变量模板并填入真实密钥
cp .env.example .env
```

编辑 `backend/.env`：

```dotenv
ARK_API_KEY=你的火山方舟API_Key
ARK_MODEL=doubao-seed-evolving
ARK_BASE_URL=https://ark.cn-beijing.volces.com/api/v3
PEXELS_API_KEY=你的Pexels_API_Key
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
| `/api/health` | `GET` | 查看服务健康状态、当前模型及 `ARK_API_KEY` / `PEXELS_API_KEY` 配置状态 |
| `/api/palette` | `POST` | 上传图片（`multipart/form-data`），毫秒级返回本地快速预览色卡 |
| `/api/insight` | `POST` | 上传图片，调用火山方舟提取精准 RGB 色卡（含中文色名）与美学解读 |
| `/api/videos/search` | `POST` | 传入 `{fashion, nature, design}` 关键词 JSON，并发检索 Pexels 三领域高清视频 |
| `/api/analyze` | `POST` | 一站式聚合接口（依次执行多模态提色解析与 Pexels 视频并发检索） |

详细架构与目录规划见 [SPEC.md](SPEC.md)。
