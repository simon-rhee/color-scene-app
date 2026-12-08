# ColorScene (阶段一 MVP) - 软件需求与技术架构规格书

## 1. 项目概述
**ColorScene** 是一个基于视觉识别与多模态大模型的场景色卡提取与灵感匹配应用。
用户通过手机拍照或上传本地图片，系统先通过本地算法秒级呈现初版 RGB 色卡预览，再异步调用火山方舟多模态大模型直接精准识别场景核心 RGB/HEX 色值、中文色名与色彩美学情绪氛围，前端按 RGB 数值渲染交互式色卡（支持一键导出 PNG 色卡图），并异步并发检索匹配的**时尚穿搭**、**自然风光**与**空间/平面设计**高清视频。

---

## 2. 技术栈选型
- **前端 (Frontend)**: Vite + React + Tailwind CSS v4 + HTML5 Canvas（Mobile-First 移动端优先响应式设计，支持 RGB 渲染与色卡 PNG 导出）
- **后端 (Backend)**: Python 3.10+ + FastAPI + Uvicorn + HTTPX
- **多模态提色与美学引擎 (AI Engine)**: 火山引擎方舟 Volcengine Ark Responses API (`https://ark.cn-beijing.volces.com/api/v3/responses`，默认模型 `doubao-seed-evolving`)
- **快速预览与离线降级 (Fast Preview & Fallback)**: Pillow + NumPy + Scikit-learn (K-Means 聚类 + RGB 归一化构建)
- **视频检索 (Video Search)**: Pexels Videos API (`https://api.pexels.com/videos/search`)

---

## 3. 工程目录结构

```text
color-scene-app/
├── README.md                 # 项目使用与部署说明文档
├── SPEC.md                   # 本需求规格文档
├── .gitignore                # Git 忽略规则（忽略 .venv、node_modules、.env 等）
├── backend/                  # FastAPI 后端服务
│   ├── main.py               # API 路由入口（/api/health, /api/palette, /api/insight, /api/videos/search, /api/analyze）与 CORS 配置
│   ├── color_extractor.py    # 图像预处理、AI RGB 色卡归一化构建与本地 K-Means 快速预览/降级模块
│   ├── ai_analyzer.py        # 火山方舟多模态提色与美学分析模块（含本地降级）
│   ├── video_searcher.py     # Pexels 多领域视频并发检索模块
│   ├── schemas.py            # Pydantic 数据模型与前后端接口契约
│   ├── requirements.txt      # Python 依赖列表
│   └── .env.example          # 环境变量模板 (ARK_API_KEY, ARK_MODEL, ARK_BASE_URL, PEXELS_API_KEY)
└── frontend/                 # React 前端应用
    ├── index.html
    ├── package.json
    ├── vite.config.js        # Vite + Tailwind v4 插件及 /api 长超时代理配置
    ├── public/
    │   └── sample-scene.jpg  # 内置实景体验样图
    └── src/
        ├── main.jsx
        ├── App.jsx           # 主页面逻辑与三阶段渐进式异步加载状态管理
        ├── components/
        │   ├── ImageUploader.jsx  # 支持调起手机相机拍照、相册选图、拖拽上传与样图体验
        │   ├── PaletteCard.jsx    # 交互式 RGB 色卡条（点击复制 HEX/RGB、Canvas 导出高清色卡 PNG）
        │   ├── AiInsight.jsx      # AI 色彩美学解读卡片（含异步加载骨架屏）
        │   └── VideoFeed.jsx      # 时尚/风光/设计三栏切换视频流（含异步加载骨架屏）
        └── index.css
```
