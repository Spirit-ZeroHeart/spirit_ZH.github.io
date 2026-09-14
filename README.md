# spirit_ZH.github.io

Jinhuan Song 的个人主页与博客。右上角可以在两种模式之间切换：主页是介绍，博客是文章。内容都在 `content/` 里，平时用 Studio 维护，不必打开 GitHub 改文件。

## 日常维护

打开站点上的 [`studio.html`](./studio.html)（不会出现在公开导航里）：

1. 用 GitHub Fine-grained token 连接仓库，只给 `spirit_ZH.github.io` 的 Contents 读写权限。
2. **主页资料**：改介绍、正在做、工具、作品和链接。
3. **博客文章**：写 Markdown，可存草稿；公开文章会出现在「博客」模式。
4. 点发布后，GitHub Pages 大约半分钟到一分钟更新。

Token 只存在你这台电脑的浏览器里。没有 token 的人只能看，不能改。快捷键：`Cmd/Ctrl + Enter` 发布当前面板。

## 本地预览

```bash
cd spirit_ZH.github.io
python3 -m http.server 4173
```

浏览器打开 `http://127.0.0.1:4173`。Studio 的发布仍然写入 GitHub，本地文件需要 `git pull` 才会同步。
