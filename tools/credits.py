"""Generate redistributable human-readable credits from the shipped source and dependency tree."""
from pathlib import Path
from html import escape
import json,re
ROOT=Path(__file__).resolve().parents[1]
P=ROOT/'public'
base='https://openstax.org/books/anatomy-and-physiology-2e/pages/'
source=''.join((ROOT/'src'/f).read_text(encoding='utf-8') for f in ['extraArticles.ts','data.ts','exhibits.ts'])
chapters=sorted(set(re.findall(r"""['"](\d+-[a-z0-9-]+)['"]""",source)),key=lambda s:tuple(map(int,s.split('-')[:2])))
revision='2c83c698788cff57f6317bddcf712e7acfbea7d8'
repo='https://github.com/Kevin-Mattheus-Moerman/BodyParts3D/tree/'+revision
v3=json.loads((ROOT/'docs/v3-surfaces.json').read_text())
links=''.join(f'<li><a href="{base}{s}">{escape(s.replace("-"," "))}</a></li>' for s in chapters)
rows=''.join(f'<tr><td>{k}</td><td>{escape(v)}</td><td><a href="{repo}/assets/BodyParts3D_data/stl/{k}.stl">STL</a></td></tr>' for k,v in sorted(v3.items()))
(P/'CREDITS.html').write_text(f"""<!doctype html><html lang="zh-CN"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>生命之躯 · 来源与授权</title><style>html{{color-scheme:dark;background:#182223;color:#d6e4dc;font:16px/1.7 system-ui}}body{{max-width:860px;margin:40px auto;padding:16px}}a{{color:#a4d8be}}h1,h2{{font-family:Georgia,SimSun,serif}}td,th{{padding:3px 10px;text-align:left}}li{{margin:3px 0}}</style><body><a href="./">← 返回生命之躯</a><h1>模型与医学资料来源</h1><h2>BodyParts3D 4.0</h2><p>BodyParts3D, © The Database Center for Life Science licensed under CC Attribution 4.0 International.</p><p>来源为成年男性参考模型。网格经统一坐标转换、重合顶点合并、减面、法线重算、依表面凹凸度添加明暗、分组、Meshopt 压缩及教学配色。心肺教学包复用系统网格，展板图由同源网格渲染。<a href="https://dbarchive.biosciencedbc.jp/data/bodyparts3d/LATEST/README_e.html">官方说明及再分发条款</a> · <a href="https://creativecommons.org/licenses/by/4.0/">CC BY 4.0</a> · <a href="./models/catalog.json">逐网格来源清单</a></p><h2>BodyParts3D 3.0 补充表面</h2><p>BodyParts3D, © The Database Center for Life Science licensed under CC Attribution-ShareAlike 2.1 Japan. STL 转换来自 Kevin-Mattheus-Moerman/BodyParts3D，提交 {revision}。本版再次减面、压缩、转换为 GLB 并渲染展板。以下表面及其派生内容保留相同许可。<a href="https://creativecommons.org/licenses/by-sa/2.1/jp/">CC BY-SA 2.1 Japan</a> · <a href="{repo}">固定版本仓库</a></p><details><summary>查看 26 个补充表面</summary><table><tr><th>FMA</th><th>源名称</th><th>原件</th></tr>{rows}</table></details><h2>医学章节</h2><p>OpenStax, <em>Anatomy and Physiology 2e</em>。馆内说明为原创教学概述，插图和示意动画在本地生成。<a href="https://openstax.org/details/books/anatomy-and-physiology-2e">教材作者与出版信息</a></p><ul>{links}</ul><h2>软件</h2><a href="./third-party.txt">运行时依赖与许可原文</a></body></html>""",encoding='utf-8')
lock=json.loads((ROOT/'package-lock.json').read_text(encoding='utf-8'))
notices=[]
for name,meta in sorted(lock['packages'].items()):
    if not name or meta.get('dev'):continue
    folder=ROOT/name
    if not folder.is_dir():continue
    pkg=json.loads((folder/'package.json').read_text(encoding='utf-8'))
    notices.append('\n'+pkg['name']+' '+pkg['version']+' | '+str(pkg.get('license','see upstream'))+'\n')
    for f in sorted(folder.iterdir()):
        if f.is_file() and f.name.lower().startswith(('license','licence','notice','copying')):
            notices.append(f.read_text(encoding='utf-8',errors='replace'))
(P/'third-party.txt').write_text('\n'.join(notices),encoding='utf-8')
print(len(chapters),'medical source chapters indexed')

