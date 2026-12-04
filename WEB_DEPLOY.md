# GitHub Pages 纯网页部署

本项目现在提供无需后端的 `docs/` 网页。Python / Streamlit 文件是早期本机 DICOM 原型，不影响纯网页运行。

1. 打开仓库 Settings → Pages。
2. 推荐在 Build and deployment → Source 选择 **Deploy from a branch**。
3. Branch 选择 **main**，文件夹选择 **/docs**，点击 Save。
4. 等待 GitHub 自动构建，完成后访问 https://hd9237.github.io/brain-ct-learning/ 。只有构建成功并可访问后才算部署完成。

仓库也提供 `.github/workflows/pages.yml`：若 Source 选 **GitHub Actions**，可在 Actions 的 “Publish learning webpage” 中运行工作流。两种方式任选一种。

本机预览：直接打开 `docs/index.html`，或在项目目录运行 `python -m http.server 8765 --directory docs`，打开 http://localhost:8765 。

检查：`node tests/test_web.cjs`。
