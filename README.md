# 吕畅爱文献 Lyuchang loves papers

在浏览器里读论文：选中文字、公式或图表，讲解就出现在原文旁边。这是纯静态网页，没有服务器。

## 放到 GitHub Pages

1. 在 GitHub 新建一个仓库，例如 `lyuchang-loves-papers`，选 **Public**（免费账户的 Pages 需要公开仓库）。
2. 点 **uploading an existing file**，把这个文件夹**里面**的所有文件和 `lib` 文件夹一起拖进去，点 **Commit changes**。`index.html` 必须在仓库最外层。
3. 打开 **Settings → Pages**，Source 选 **Deploy from a branch**，Branch 选 **main** 和 **/ (root)**，点 **Save**。
4. 几分钟后打开 `https://你的用户名.github.io/lyuchang-loves-papers/`。

## 第一次使用

点右上角“设置”，填入 AI 服务的 API key。不填 key 也能阅读、标注、查找和记笔记，只是没有讲解、翻译和问答。

“设置”里每家服务都有自己的入口：Claude、OpenAI、Gemini、DeepSeek、通义千问、智谱 GLM（国际版 z.ai）、Kimi、硅基流动、OpenRouter、Grok、Mistral。选一家，填上 key，点“检查 key”可以读取它的全部模型。各家的 key 分开保存，随时可以切换。

- API 和聊天会员（Claude、ChatGPT 等）分开计费。
- 其他兼容 OpenAI 格式的服务选“其他”，填接口地址和模型名称。有些服务不允许网页直接访问，会显示“连不上 AI 接口”。

## 还能做什么

- **引用卡**：点正文里的引用，看摘要、被引次数和免费全文，也可以加入“想读”清单。
- **引用格式**：APA、GB/T 7714、MLA、Chicago 和 BibTeX，一键复制。
- **用链接打开**：粘贴 arXiv 链接、DOI 或 PDF 网址。
- **对比表**：让 AI 把多篇论文填进同一张表，每格标出页码，可导出 CSV。
- **图表解读**：自动找出论文里的图和表，点一下就解读，也可以框选。
- **笔记**：选中文字点“写笔记”，或随时加一条自己的笔记。首页可以搜索全部论文的笔记。
- **术语、朗读、护眼、快捷键**：在阅读页面的“术语”和“更多”里。
- **离线**：打开过一次以后，没有网络也能看已保存的论文。

文献信息来自 Crossref、doi.org 和 OpenAlex。查询时只会发出论文题目、DOI 或那一条参考文献，可以在“设置”里关闭自动补全。

## 安全

- **不要把 key 写进任何文件或提交到仓库。** key 只应填在网页的“设置”里，它保存在你自己的浏览器中。
- 知道网址的人都能打开这个网页，但看不到你的论文、笔记和 key。
- 同一个 `用户名.github.io` 下的其他网页共用浏览器存储，理论上能读到这里保存的 key。不要在同一账户下放不信任的网页代码。
- 建议给 key 设置每月消费上限。

## 数据

论文、标注和问答默认只存在当前浏览器里。“设置”里可以导出和导入备份，可以选择是否包含 PDF。

首页的“同步”可以把它们存到你自己的**私有** GitHub 仓库，多台设备共用。密钥只给这一个仓库的 Contents 读写权限，只保存在浏览器里。不要用这个公开的网页仓库存笔记。

`lib` 里是开源组件：pdf.js、marked、DOMPurify、KaTeX，许可证见 `lib/LICENSES.txt`。
