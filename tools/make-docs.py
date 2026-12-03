#!/usr/bin/env python3
"""Generate the README illustrations under docs/.

Run from the package root:  python3 tools/make-docs.py

Each illustration is a cropped, hand-drawn mock of the sidebar (or composer) in
the state one switch produces, plus two or three annotations beside it. They are
plain self-contained SVG: no external fonts, images or scripts, so they render on
GitHub and inside the plugin market alike.
"""
from pathlib import Path

W, H = 760, 340
BG = '#f7f8fa'
CARD = '#ffffff'
LINE = '#e6e8ec'
INK = '#1f2328'
MID = '#5b6472'
DIM = '#8a929e'
BRAND = '#4d6bfe'

TINTS = [
    ('#4a7fd4', '#eef2fb'),
    ('#3aa6a0', '#eaf5f4'),
    ('#57a862', '#edf6ee'),
    ('#d99a2e', '#fbf2e4'),
]

FONT = "ui-sans-serif, -apple-system, 'Segoe UI', 'PingFang SC', 'Noto Sans SC', sans-serif"


def esc(text):
    return text.replace('&', '&amp;').replace('<', '&lt;').replace('>', '&gt;')


def text(x, y, size, fill, body, weight='400', anchor='start'):
    return (f'<text x="{x}" y="{y}" font-size="{size}" fill="{fill}" font-weight="{weight}" '
            f'text-anchor="{anchor}" font-family="{FONT}">{esc(body)}</text>')


def rect(x, y, w, h, rx, fill, stroke=None):
    s = f' stroke="{stroke}"' if stroke else ''
    return f'<rect x="{x}" y="{y}" width="{w}" height="{h}" rx="{rx}" fill="{fill}"{s}/>'


def pin(cx, cy, scale, color, filled=True, opacity=1):
    """A pushpin: rounded head + stem, legible down to ~10px."""
    head = ('M8 1.9c1.62 1.42 3.42 2.86 3.86 4.62.32 1.24-.62 2.3-1.9 2.3'
            'H6.04c-1.28 0-2.22-1.06-1.9-2.3C4.58 4.76 6.38 3.32 8 1.9Z')
    fill = color if filled else 'none'
    stroke = 'none' if filled else color
    return (f'<g transform="translate({cx - 8 * scale},{cy - 8 * scale}) scale({scale})" opacity="{opacity}">'
            f'<path d="{head}" fill="{fill}" stroke="{stroke}" stroke-width="1.05" stroke-linejoin="round"/>'
            f'<path d="M8 8.9v4.6" stroke="{color}" stroke-width="1.35" stroke-linecap="round"/></g>')


def folder(x, y, color=DIM):
    return (f'<path d="M{x} {y + 2.2}a1.8 1.8 0 0 1 1.8-1.8h3.1l1.6 2h4.5a1.8 1.8 0 0 1 1.8 1.8v5.4'
            f'a1.8 1.8 0 0 1-1.8 1.8h-9.2a1.8 1.8 0 0 1-1.8-1.8Z" fill="none" '
            f'stroke="{color}" stroke-width="1.35" stroke-linejoin="round"/>')


def wireless(x, y, color='#e07a3f'):
    return (f'<g transform="translate({x},{y})" stroke="{color}" stroke-linecap="round" fill="none">'
            f'<path d="M5.6 10.4a4.4 4.4 0 0 1 5.8 0" stroke-width="1.5"/>'
            f'<path d="M3.1 7.7a8.2 8.2 0 0 1 10.8 0" stroke-width="1.5"/>'
            f'<circle cx="8.5" cy="13" r="1.3" fill="{color}" stroke="none"/></g>')


def grid_dots(x, y, color='#c7ccd3'):
    """Six-dot 'drag handle', the shipped gesture for reordering."""
    out = []
    for dx in (0, 4):
        for dy in (0, 4, 8):
            out.append(f'<circle cx="{x + dx}" cy="{y + dy}" r="0.9" fill="{color}"/>')
    return ''.join(out)


class Sidebar:
    """Stacks rows inside the mock sidebar and sizes the card to fit."""

    def __init__(self, x=24, w=296, top=82, label='工作区'):
        self.x, self.w, self.top = x, w, top
        self.y = top + 26
        self.back, self.front = [], []
        if label:
            self.front.append(text(x + 20, top + 24, 11.5, DIM, label, weight='600'))

    def tint(self, start, end, tint, strong=None, indent=0, radius=10):
        x0, y0 = self.x + 4 + indent, start - 2
        w, h = self.w - 8 - indent, end - start + 4
        self.back.append(rect(x0, y0, w, h, radius, tint))
        if strong:
            # the coloured left edge the real wash carries
            self.back.append(rect(x0, y0, 2.5, h, 1.2, strong))
        return self

    def head(self, title, remote=False, pinned=False, hover=False, indent=0, pad=0):
        if hover:
            self.back.append(rect(self.x + 4 + indent, self.y - 3, self.w - 8 - indent, 26, 8, '#f1f2f4'))
        tx, tw = self.x + 30 + indent + pad + (7 if remote else 0), self.w - 60 - indent
        self.front.append(text(tx, self.y + 16, 12.5, INK, title, weight='500'))
        self.front.append(folder(self.x + 10 + indent + pad, self.y + 4))
        if remote:
            self.front.append(wireless(self.x + 18 + indent + pad, self.y - 6))
        if pinned:
            self.front.append(pin(tx + tw, self.y + 12, 0.62, MID, filled=True))
        self.y += 34
        return self

    def row(self, title, stamp, pins=None, indent=0, pad=0):
        tx = self.x + 32 + indent + pad
        self.front.append(text(tx, self.y + 17, 12, INK, title))
        if pins:
            # Hovering swaps the age for the action, so the mock shows one or the other.
            self.front.append(pin(self.x + self.w - 22 - indent, self.y + 13, 0.62,
                                  MID if pins == 'filled' else '#9aa2ad', filled=pins == 'filled'))
        else:
            self.front.append(text(self.x + self.w - 16 - indent, self.y + 17, 10.5, DIM, stamp, anchor='end'))
        self.y += 28
        return self

    def rule(self):
        self.front.append(f'<line x1="{self.x + 10}" y1="{self.y + 2}" x2="{self.x + self.w - 10}" '
                          f'y2="{self.y + 2}" stroke="{LINE}"/>')
        self.y += 16
        return self

    def render(self):
        height = self.y - self.top + 12
        return (rect(self.x, self.top, self.w, height, 14, CARD, LINE)
                + ''.join(self.back) + ''.join(self.front))


def notes(x, y0, rows):
    out, y = [], y0
    for kind, body in rows:
        if kind == 'h':
            out.append(text(x, y, 12.5, INK, body, weight='600'))
            y += 23
        elif kind == 'b':
            out.append(f'<circle cx="{x + 3}" cy="{y - 4}" r="2.2" fill="{BRAND}"/>')
            out.append(text(x + 14, y, 12, MID, body))
            y += 22
        else:
            y += 8
    return ''.join(out)


def frame(title, subtitle, body, annotation):
    return (f'<svg xmlns="http://www.w3.org/2000/svg" width="{W}" height="{H}" viewBox="0 0 {W} {H}" '
            f'role="img" aria-label="{esc(title)}">'
            + rect(0, 0, W, H, 0, BG)
            + text(28, 42, 19, INK, title, weight='600')
            + text(28, 64, 12.5, MID, subtitle)
            + body + annotation + '</svg>')


def sidebar(*steps):
    s = Sidebar()
    for step in steps:
        getattr(s, step[0])(*step[1:])
    return s.render(), s


def doc_ordering():
    card, s = sidebar(
        ('head', '学习系统', True),
        ('row', '第一视角视频混合渲染', '2 小时'),
        ('row', '强化学习双足机器人', '昨天'),
        ('head', '面试系统', True),
        ('row', '工作台搭建', '5 小时'),
        ('head', 'MyOS'),
        ('row', '对比两条 RTC 启动命令', '8 天'),
    )
    marks = ''
    for index, y in zip((1, 2, 3), (132, 210, 268)):
        marks += f'<circle cx="14" cy="{y}" r="9" fill="{BRAND}"/>'
        marks += text(14, y + 4, 11, '#fff', str(index), weight='600', anchor='middle')
    ann = notes(344, 116, [
        ('h', '起点：项目一多就记不住'),
        ('b', '手上十几个项目，正在进行的对话散在不同工作区'),
        ('b', '按工作区/树分组时，只有组内对话能按最近更新排'),
        ('b', '工作区本身没有顺序，得自己记住谁最近动过'),
        ('gap', ''),
        ('h', '这个开关'),
        ('b', '工作区按最近活动排：新会话、新提交都算'),
        ('b', '只重排，不改你的分组方式，也不动视图设置'),
    ])
    return frame('按最近活动排序工作区',
                 'The gap the plugin started from, and the switch that closes it.',
                 card + marks, ann)


def doc_colors():
    s = Sidebar()
    start = s.y
    s.head('学习系统').row('第一视角视频混合渲染', '2 小时').row('强化学习双足机器人', '昨天')
    s.tint(start, s.y, TINTS[0][1], TINTS[0][0])
    start = s.y
    s.head('面试系统').row('工作台搭建', '5 小时')
    s.tint(start, s.y, TINTS[1][1], TINTS[1][0])
    start = s.y
    s.head('fold_23-e2e-manipulation', remote=True, indent=16)
    s.row('对比两条 RTC 启动命令', '8 天', indent=16)
    s.tint(start, s.y, TINTS[2][1], TINTS[2][0], indent=16)
    ann = notes(344, 116, [
        ('h', '为什么整组上色'),
        ('b', '逐行浅底像斑马纹，组的边界反而更糊'),
        ('b', '整块上色后，一眼看出这些对话属于同一个项目'),
        ('gap', ''),
        ('h', '两个细节'),
        ('b', '相邻工作区永远不同色，远的可以复用（8 色够用）'),
        ('b', '子工作区用不透明底色盖住父级，缩进看得出来'),
        ('b', '深浅主题切换会重新取底色，不会越叠越深'),
    ])
    return frame('工作区配色', 'One wash per workspace, so a project reads as one block.',
                 s.render(), ann)


def doc_marks():
    s = Sidebar()
    s.head('学习系统').row('第一视角视频混合渲染', '2 小时')
    s.head('work_station_74-LindenUMiHmi', remote=True).row('录制多出 unknown 轨道', '1 天')
    s.head('work_station_5080-HaWoR-main', remote=True).row('修改 task_name 后转换数据', '7 天')
    ann = notes(344, 116, [
        ('h', '远程工作区的问题'),
        ('b', '远程和本地混在一起，文件夹图标长一样'),
        ('b', '只有会话行左侧有个小色点，扫一眼分不出来'),
        ('gap', ''),
        ('h', '这个开关'),
        ('b', '远程工作区的文件夹右上角挂一个无线标记'),
        ('b', '先看宿主登记的远程镜像，取不到再按路径兜底'),
        ('b', '底色和本地一致，只靠标记区分，不额外加重'),
    ])
    return frame('远程工作区标记',
                 'Remote workspaces carry a badge, so the folder says where it lives.',
                 s.render(), ann)


def doc_shelf():
    s = Sidebar(label='置顶区')
    s.front.append(text(s.x + s.w - 20, s.top + 24, 10.5, MID, '展开 +2', weight='600', anchor='end'))
    s.row('优化会话列表的排序', '2 小时', pins='filled')
    s.row('复盘：任务编排的边界', '昨天', pins='filled')
    s.row('Quest 卡在连接网络页', '3 天', pins='filled')
    s.rule()
    s.front.append(text(s.x + 20, s.y + 12, 11.5, DIM, '工作区', weight='600'))
    s.y += 24
    s.head('学习系统').row('第一视角视频混合渲染', '2 小时')
    s.head('面试系统')
    ann = notes(344, 116, [
        ('h', '收在一处'),
        ('b', '置顶的对话既留在工作区里，也集中到列表最上方'),
        ('b', '最多显示五行，多的折进「展开 +N」，不挤压工作区'),
        ('gap', ''),
        ('h', '交互'),
        ('b', '拖动调整置顶顺序，落点有横线指示（和会话拖拽同款）'),
        ('b', '点一下不只打开会话，还会展开所属工作区并高亮那一行'),
        ('b', '悬停出现 ✕ 取消置顶；归档、多选留在工作区里，不重复做'),
    ])
    return frame('置顶区', 'Pinned conversations, where you will look for them.', s.render(), ann)


def doc_pins():
    s = Sidebar(label='')
    s.front.append(text(s.x + 20, s.top + 24, 11.5, DIM, '置顶区', weight='600'))
    s.y = s.top + 30
    s.head('学习系统', pinned=True, indent=8)
    s.head('工作台', pinned=True, indent=8)
    s.front.append(text(s.x + 20, s.y + 8, 11, DIM, '其余工作区', weight='600'))
    s.y += 22
    s.head('面试系统', hover=True)
    s.front.append(pin(s.x + s.w - 24, s.y - 20, 0.7, MID, filled=False, opacity=0.75))
    s.row('工作台搭建', '5 小时')
    s.head('MyOS').row('对比两条 RTC 启动命令', '8 天')
    ann = notes(344, 116, [
        ('h', '工作区也能置顶'),
        ('b', '悬停工作区行，行尾出现图钉，点一下即置顶'),
        ('b', '右键菜单里也有「置顶工作区 / 取消置顶工作区」'),
        ('gap', ''),
        ('h', '和对话置顶一致'),
        ('b', '同样的空心/实心图钉，同样靠右、悬停描黑'),
        ('b', '置顶的始终浮在最前，不受排序方式影响'),
        ('b', '拖动置顶的工作区可以自己排顺序'),
    ])
    return frame('工作区置顶', 'The same pin vocabulary the session rows already use.', s.render(), ann)


def doc_composer():
    body = rect(24, 82, 296, 210, 14, CARD, LINE)
    body += rect(44, 102, 256, 32, 8, '#f4f5f7')
    body += rect(44, 142, 180, 32, 8, '#f4f5f7')
    body += rect(36, 216, 272, 62, 14, CARD, LINE)
    body += text(52, 242, 12, '#aab1bb', '输入消息…')
    body += (f'<circle cx="54" cy="264" r="8" fill="none" stroke="{DIM}" stroke-width="1.4"/>'
             f'<path d="M54 260v8M50 264h8" stroke="{DIM}" stroke-width="1.4" stroke-linecap="round"/>')
    body += rect(68, 256, 44, 18, 6, '#f1f2f4')
    body += text(90, 269, 11, MID, '询问', anchor='middle')
    body += rect(118, 256, 100, 18, 6, '#f1f2f4')
    body += folder(124, 258)
    body += text(142, 269, 11, MID, '学习系统')
    ann = notes(344, 116, [
        ('h', '上下文就在输入框旁边'),
        ('b', '发送前确认这句话会落在哪个工作区'),
        ('b', '位置在权限选择器右侧，同为 28px 控件样式'),
        ('gap', ''),
        ('h', '交互'),
        ('b', '点击复制工作区路径（提示「已复制路径」）'),
        ('b', '悬停显示完整名称和路径，卡片在右侧，不挡输入框'),
        ('b', '模式没有搬过来：标题栏已有，多一处只是噪音'),
    ])
    return frame('输入框下方显示工作区',
                 'Which workspace this message lands in, without leaving the composer.',
                 body, ann)


def doc_details():
    """The market card image.

    The plugin contract forbids text in this one (labels collide with the card's
    own chrome and it is rendered at several sizes), so every word is replaced by
    a silhouette bar and the shapes have to carry the meaning: a shelf block on
    top, tinted groups below, toggles on the right, a composer underneath.
    """
    w, h = 640, 300
    out = [f'<svg xmlns="http://www.w3.org/2000/svg" width="{w}" height="{h}" viewBox="0 0 {w} {h}" '
           f'role="img" aria-label="Workspace groups tinted per workspace, a pinned shelf above the list, and switches">',
           rect(0, 0, w, h, 0, BG)]

    def bar(x, y, width, height=7, fill='#dfe3e8', rx=3):
        return rect(x, y, width, height, rx, fill)

    # sidebar
    out.append(rect(24, 18, 250, 264, 14, CARD, LINE))
    out.append(bar(44, 34, 44, 6, '#c9cfd6'))
    for i, y in enumerate((48, 76, 104)):
        out.append(bar(44, y, 150, 7))
        out.append(pin(244, y + 3, 0.55, MID, filled=True))
    out.append(f'<line x1="44" y1="126" x2="262" y2="126" stroke="{LINE}"/>')
    out.append(bar(44, 142, 44, 6, '#c9cfd6'))
    # group A
    out.append(rect(40, 158, 218, 54, 10, TINTS[0][1]))
    out.append(rect(40, 158, 2.5, 54, 1.2, TINTS[0][0]))
    out.append(folder(50, 166))
    out.append(bar(72, 170, 96, 6, '#c9cfd6'))
    out.append(bar(58, 190, 150, 7))
    # group B
    out.append(rect(40, 220, 218, 46, 10, TINTS[1][1]))
    out.append(rect(40, 220, 2.5, 46, 1.2, TINTS[1][0]))
    out.append(folder(50, 232))
    out.append(wireless(58, 226))
    out.append(bar(78, 236, 110, 6, '#c9cfd6'))

    # settings toggles
    out.append(rect(316, 18, 296, 124, 14, CARD, LINE))
    for i, y in enumerate((44, 68, 92, 116)):
        out.append(bar(334, y - 5, 120, 7))
        out.append(rect(556, y - 9, 30, 16, 8, BRAND))
        out.append(f'<circle cx="578" cy="{y - 1}" r="6" fill="#fff"/>')

    # composer
    out.append(rect(316, 168, 296, 114, 14, CARD, LINE))
    out.append(rect(332, 184, 264, 22, 8, '#f4f5f7'))
    out.append(rect(332, 214, 210, 22, 8, '#f4f5f7'))
    out.append(rect(332, 250, 40, 16, 6, '#f1f2f4'))
    out.append(rect(380, 250, 26, 16, 6, '#f1f2f4'))
    out.append(rect(414, 250, 96, 16, 6, '#eaecf0'))
    out.append('</svg>')
    return ''.join(out)


DOCS = {
    'feature-ordering.svg': doc_ordering(),
    'feature-colors.svg': doc_colors(),
    'feature-marks.svg': doc_marks(),
    'feature-shelf.svg': doc_shelf(),
    'feature-pins.svg': doc_pins(),
    'feature-composer.svg': doc_composer(),
    'preview.svg': doc_details(),
}

root = Path(__file__).resolve().parent.parent
for name, body in DOCS.items():
    (root / 'docs' / name).write_text(body + '\n', encoding='utf-8')
    print(f'{name}: {len(body)} bytes')
