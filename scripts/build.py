#!/usr/bin/env python3
"""QUIZ ATELIER v27 단일 HTML 번들 빌더.

src/template.html + src/css/styles.css + src/js/*.js + data/random_questions.json
+ data/topic_questions.json + data/exp_images.json + assets/exp/*.svg 를 합쳐
GitHub Pages용 루트 index.html 및 dist/recreation_quiz_app.html을 자동 빌드하고
node --check 문법 검증을 수행한다.
"""
import base64
import glob
import json
import os
import subprocess
import sys
import tempfile

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))


def load_json_or_default(rel_path, default):
    p = os.path.join(ROOT, rel_path)
    if os.path.exists(p):
        with open(p, 'r', encoding='utf-8') as f:
            return json.load(f)
    return default


def embed_exp_svgs(exp_meta):
    """assets/exp/*.svg 를 data:image/svg+xml;base64 URI 맵으로 번들링해 file:// 및 오프라인에서도 100% 표시."""
    svgs = {}
    exp_dir = os.path.join(ROOT, 'assets', 'exp')
    if os.path.isdir(exp_dir):
        for p in sorted(glob.glob(os.path.join(exp_dir, '*.svg'))):
            rel = 'assets/exp/' + os.path.basename(p)
            raw = open(p, 'rb').read()
            b64 = base64.b64encode(raw).decode('ascii')
            svgs[rel] = 'data:image/svg+xml;base64,' + b64
    return svgs


def safe_json_script(obj):
    # Prevent accidental </script> termination inside inline JS
    return json.dumps(obj, ensure_ascii=False).replace('</', '<\\/')


def main():
    tpl_path = os.path.join(ROOT, 'src', 'template.html')
    css_path = os.path.join(ROOT, 'src', 'css', 'styles.css')
    js_files = sorted(glob.glob(os.path.join(ROOT, 'src', 'js', '*.js')))

    tpl = open(tpl_path, 'r', encoding='utf-8').read()
    css = open(css_path, 'r', encoding='utf-8').read()

    random_qs = load_json_or_default('data/random_questions.json', [])
    topic_qs = load_json_or_default('data/topic_questions.json', [])
    exp_meta = load_json_or_default('data/exp_images.json', {})

    # Recompute qLen/lenCat and link expImg from exp_images.json when present
    for q in random_qs:
        txt = str(q.get('q', '')).strip()
        q['qLen'] = len(txt)
        q['lenCat'] = '단문' if len(txt) <= 50 else ('중문' if len(txt) <= 85 else '장문')
        if q.get('id') in exp_meta and exp_meta[q['id']].get('src'):
            q['expImg'] = exp_meta[q['id']]['src']

    embedded_svgs = embed_exp_svgs(exp_meta)

    inline_data = '\n'.join([
        'const DEFAULT_QUESTIONS = ' + safe_json_script(random_qs) + ';',
        'const DEFAULT_TOPIC_QUESTIONS = ' + safe_json_script(topic_qs) + ';',
        'const EXP_IMAGE_META = ' + safe_json_script(exp_meta) + ';',
        'const EMBEDDED_EXP_SVGS = ' + safe_json_script(embedded_svgs) + ';',
    ])

    js_parts = []
    for jf in js_files:
        js_parts.append(f'// ----- {os.path.basename(jf)} -----\n' + open(jf, 'r', encoding='utf-8').read())
    inline_js = '\n\n'.join(js_parts)

    # Syntax-check the bundled JS with `node --check` BEFORE emitting HTML!
    with tempfile.NamedTemporaryFile('w', suffix='.js', encoding='utf-8', delete=False) as tf:
        tf.write(inline_data + '\n' + inline_js)
        tmp_js = tf.name
    try:
        r = subprocess.run(['node', '--check', tmp_js], capture_output=True, text=True)
        if r.returncode != 0:
            print('[BUILD ERROR] node --check failed:\n', r.stderr, file=sys.stderr)
            sys.exit(1)
    finally:
        if os.path.exists(tmp_js):
            os.remove(tmp_js)

    html = tpl.replace('/* __INLINE_CSS__ */', css)
    html = html.replace('/* __INLINE_DATA__ */', inline_data)
    html = html.replace('/* __INLINE_JS__ */', inline_js)

    out_root = os.path.join(ROOT, 'index.html')
    out_dist_dir = os.path.join(ROOT, 'dist')
    os.makedirs(out_dist_dir, exist_ok=True)
    out_dist = os.path.join(out_dist_dir, 'recreation_quiz_app.html')

    with open(out_root, 'w', encoding='utf-8') as f:
        f.write(html)
    with open(out_dist, 'w', encoding='utf-8') as f:
        f.write(html)

    print(f'[BUILD OK] index.html ({len(html):,} bytes) | random={len(random_qs)} | topic={len(topic_qs)} | svgs={len(embedded_svgs)} | node --check PASS')


if __name__ == '__main__':
    main()
