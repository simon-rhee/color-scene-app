# ColorScene (阶段一 MVP) - 软件需求与技术架构规格书

## 1. 项目概述
**ColorScene** 是一个基于视觉识别与多模态大模型的场景色卡提取与灵感匹配应用。
用户通过手机拍照或上传本地图片，系统自动提取主色卡，调用多模态大模型解析色彩美学与情绪氛围，并跨领域联网检索匹配的**时尚穿搭**、**自然风光**与**空间/平面设计**高清视频。

---

## 2. 技术栈选型
- **前端 (Frontend)**: Vite + React + Tailwind CSS (Mobile-First 移动端优先响应式设计)
- **后端 (Backend)**: Python 3.10+ + FastAPI + Uvicorn
- **图像提色 (Color Extraction)**: Pillow + NumPy + Scikit-learn (K-Means 聚类)
- **多模态大模型 (AI Engine)**: Google Gemini API (`google-genai` SDK, 模型选用 `gemini-2.5-flash`)
- **视频检索 (Video Search)**: Pexels Videos API (`https://api.pexels.com/videos/search`)

---

## 3. 工程目录结构
请严格按照以下结构创建项目文件：

```text
color-scene-app/
├── SPEC.md                   # 本需求规格文档
├── backend/                  # FastAPI 后端服务
│   ├── main.py               # API 路由入口与 CORS 配置
│   ├── color_extractor.py    # 图像色卡提取模块
│   ├── ai_analyzer.py        # Gemini 多模态分析与结构化输出模块
│   ├── video_searcher.py     # Pexels 多领域视频并发检索模块
│   ├── schemas.py            # Pydantic 数据模型与前后端接口契约
│   ├── requirements.txt      # Python 依赖列表
│   └── .env.example          # 环境变量模板 (GEMINI_API_KEY, PEXELS_API_KEY)
└── frontend/                 # React 前端应用
    ├── index.html
    ├── package.json
    └── src/
        ├── App.jsx           # 主页面逻辑与状态管理
        ├── components/
        │   ├── ImageUploader.jsx  # 支持调起手机相机拍照与相册选图
        │   ├── PaletteCard.jsx    # 交互式色卡条（点击复制 HEX）
        │   ├── AiInsight.jsx      # AI 色彩美学解读卡片
        │   └── VideoFeed.jsx      # 时尚/风光/设计三栏切换视频流
        └── index.css
```
