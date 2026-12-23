#!/usr/bin/env python3
"""Render a code-card source file to a PNG image.

Usage: render.py SOURCE.txt OUTPUT.png [--force]
  CHROME env var overrides the Chrome/Chromium binary path.
"""
import html, os, re, subprocess, sys, tempfile, unicodedata

WIDTH, HEAD, LINE, VPAD, GAP, PAD_X, PAD_Y = 1200, 47, 29, 16, 20, 40, 36
MAX_LINES, MAX_COLS = 18, 98

BADGE_CLASS = {'Before': 'before', 'After': 'after', '전': 'before', '후': 'after'}
VALID_BADGES = set(BADGE_CLASS) | {''}

CSS = (
    f'*{{box-sizing:border-box}}body{{margin:0;background:#fff;width:{WIDTH}px}}'
    f'main{{padding:{PAD_Y}px {PAD_X}px}}'
    f'.card{{border:1px solid #dfe3e8;border-radius:10px;overflow:hidden;margin-bottom:{GAP}px}}'
    f'.card:last-child{{margin-bottom:0}}'
    f'.head{{height:{HEAD}px;display:flex;align-items:center;padding:0 20px;'
    f'background:#f6f8fa;border-bottom:1px solid #dfe3e8;'
    f'font:600 18px "Apple SD Gothic Neo",system-ui,sans-serif;color:#1a1a1a}}'
    f'.head b{{margin-right:10px;padding:2px 10px;border-radius:5px;color:#fff;font-size:15px}}'
    f'.before b{{background:#d9534f}}.after b{{background:#2a9d5c}}'
    f'pre{{margin:0;padding:{VPAD}px 0;'
    f'font:18px/{LINE}px Menlo,Consolas,"Courier New",monospace;color:#24292f}}'
    f'pre div{{height:{LINE}px;padding:0 20px;white-space:pre}}'
    f'.del{{background:#ffebe9}}.add{{background:#e6ffec}}'
    f'.k{{color:#cf222e}}.s{{color:#0a3069}}.c{{color:#6e7781}}.f{{color:#8250df}}'
)

KEYWORDS = {
    'ts': ('as async await break case catch class const continue default else enum export '
           'extends finally for from function if import in interface let new of return static '
           'switch throw try type typeof var void while yield true false null undefined'),
    'py': ('and as assert async await break class continue def elif else except finally for '
           'from global if import in is lambda not or pass raise return try while with yield '
           'True False None'),
    'sh': 'if then else elif fi for in do done while case esac function return export local',
    'text': '',
}

COMMENT = {
    'ts': r'//.*|/\*.*?(?:\*/|$)|^\s*\*(?:\s.*|/)?$',
    'py': r'#.*',
    'sh': r'(?:(?<=\s)|^)#.*',
    'text': r'(?!)',
}


def highlight(line, lang):
    if lang == 'text':
        return html.escape(line)
    regex = (r'|(?<=[(=,:])\s*/(?![/*])(?:\\.|\[(?:\\.|[^\]])*\]|[^/\\\[])+/[gimsuy]*'
             if lang == 'ts' else '')
    words = '|'.join(KEYWORDS[lang].split())
    token = re.compile(
        rf'(?P<s>"(?:\\.|[^"\\])*"|\'(?:\\.|[^\'\\])*\'|`(?:\\.|[^`\\])*`{regex})'
        rf'|(?P<c>{COMMENT[lang]})'
        rf'|(?P<k>(?<![\w.$-])(?:{words})(?![\w$-]))'
        rf'|(?P<f>[A-Za-z_$][\w$]*(?=\())'
    )
    out, pos = [], 0
    for m in token.finditer(line):
        out += [html.escape(line[pos:m.start()]),
                f'<span class="{m.lastgroup}">{html.escape(m.group())}</span>']
        pos = m.end()
    return ''.join(out) + html.escape(line[pos:])


def parse(text):
    lang, cards = 'ts', []
    for no, line in enumerate(text.rstrip('\n').split('\n'), 1):
        if line.startswith('@@'):
            badge, sep, title = line[2:].partition('|')
            badge, title = badge.strip(), title.strip()
            if not sep or badge not in VALID_BADGES or not title:
                sys.exit(
                    f'line {no}: card header must be one of '
                    '"@@ Before | title", "@@ After | title", "@@ | title", '
                    '"@@ 전 | title", "@@ 후 | title"'
                )
            cards.append((badge, title, []))
        elif not cards:
            if line.startswith('lang:'):
                lang = line[5:].strip()
                if lang not in KEYWORDS:
                    sys.exit(f'lang must be one of: {", ".join(KEYWORDS)}')
            elif line.strip():
                sys.exit(f'line {no}: only "lang:" is allowed before the first card header (@@)')
        else:
            if '\t' in line:
                sys.exit(f'line {no}: use spaces, not tabs')
            if line and line[0] not in ' +-':
                sys.exit(f'line {no}: code lines must start with a space, +, or -')
            cols = sum(1.66 if unicodedata.east_asian_width(c) in 'WF' else 1 for c in line[1:])
            if cols > MAX_COLS:
                sys.exit(
                    f'line {no}: line too long ({cols:.0f} cols, max {MAX_COLS}). Split it.'
                )
            cards[-1][2].append(line)
    if not cards:
        sys.exit('no cards found')
    for _, title, lines in cards:
        while lines and not lines[-1].strip():
            lines.pop()
        if not lines:
            sys.exit(f'card "{title}" has no code lines')
        if len(lines) > MAX_LINES:
            sys.exit(
                f'card "{title}" has {len(lines)} lines (max {MAX_LINES}). '
                'Keep only the essential lines.'
            )
    return lang, cards


def chrome_binary():
    env = os.environ.get('CHROME')
    if env:
        return env
    candidates = [
        '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
        '/Applications/Chromium.app/Contents/MacOS/Chromium',
        '/usr/bin/google-chrome',
        '/usr/bin/chromium-browser',
        '/usr/bin/chromium',
    ]
    for c in candidates:
        if os.path.exists(c):
            return c
    sys.exit(
        'Chrome not found. Install Google Chrome or Chromium, '
        'or set the CHROME environment variable to the binary path.'
    )


def render(source_path, output_path, force=False):
    output = os.path.abspath(output_path)
    if os.path.exists(output) and not force:
        sys.exit(f'Output already exists: {output}  (use --force to overwrite)')
    with open(source_path, encoding='utf-8') as f:
        lang, cards = parse(f.read())
    body, height = '', PAD_Y * 2 + GAP * (len(cards) - 1)
    for badge, title, lines in cards:
        rows = ''.join(
            f'<div class="{({"-": "del", "+": "add"}.get(l[:1], ""))}">'
            f'{highlight(l[1:], lang)}</div>'
            for l in lines
        )
        kind = BADGE_CLASS.get(badge, '')
        label = f'<b>{html.escape(badge)}</b>' if badge else ''
        body += (
            f'<section class="card {kind}">'
            f'<div class="head">{label}{html.escape(title)}</div>'
            f'<pre>{rows}</pre></section>'
        )
        height += 2 + HEAD + VPAD * 2 + LINE * len(lines)
    chrome = chrome_binary()
    with tempfile.TemporaryDirectory() as tmp:
        page = os.path.join(tmp, 'card.html')
        shot = os.path.join(tmp, 'card.png')
        with open(page, 'w', encoding='utf-8') as f:
            f.write(f'<!doctype html><meta charset="utf-8"><style>{CSS}</style><main>{body}</main>')
        subprocess.run(
            [chrome, '--headless=new', f'--user-data-dir={tmp}/profile',
             '--hide-scrollbars', '--force-device-scale-factor=2',
             f'--window-size={WIDTH},{height}', f'--screenshot={shot}', f'file://{page}'],
            check=True, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL, timeout=60
        )
        with open(shot, 'rb') as src, open(output, 'wb') as dst:
            dst.write(src.read())
    print(f'{output} ({WIDTH * 2}x{height * 2})')


def main():
    argv = sys.argv[1:]
    force = '--force' in argv
    args = [a for a in argv if a != '--force']
    if len(args) != 2 or not args[1].endswith('.png'):
        sys.exit('Usage: render.py SOURCE.txt OUTPUT.png [--force]')
    render(args[0], args[1], force=force)


if __name__ == '__main__':
    main()
