# 发布网页

GitHub 存放源代码。GitHub Pages 不运行 Python，因此此版本不能直接部署到 Pages；可用 Streamlit Community Cloud 或支持 Docker 的主机。

## Streamlit Community Cloud

1. 将本目录内容推送到 GitHub 仓库，勿上传任何影像或个人信息。
2. 在 https://share.streamlit.io/ 登录，创建 app，仓库选择 `HD9237/brain-ct-learning`，分支 `main`，入口选择 `public_app.py`，Python 选择 3.12。
3. `public_app.py` 自动启用公开演示限制，无需添加 Secrets。不要选择允许读取本机路径的 `app.py` 作为公开部署入口。
4. 发布后使用“合成测试体”体验。公开演示不提供服务器文件夹读取，也不接受患者影像上传。

## Docker

```sh
docker build -t brain-ct-learning .
docker run --rm -p 8501:8501 brain-ct-learning
```

打开 http://localhost:8501 。镜像默认开启公开演示限制。真实 DICOM 功能请使用 README 中的本机启动方式。

本地可用与已上线是不同状态：只有平台成功部署并取得可访问网址后，才算发布完成。
