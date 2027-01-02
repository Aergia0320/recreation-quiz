#!/usr/bin/env python3
"""QUIZ ATELIER 콘텐츠 통합 & 아침 검토용 주제 후보 리포트 생성기.

1) data/remaster/out_1..3.json + data/remaster/short_killers.json + data/exp_images.json
   -> data/random_questions.json
2) data/topic_candidates/*.json (selected=true 6문항 × 20주제 = 120문항)
   -> data/topic_questions.json
3) 20개 주제 전체 240후보 마크다운 리포트 생성
   -> docs/TOPIC_CANDIDATES_REPORT.md
"""
import glob
import json
import os

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
DATA = os.path.join(ROOT, 'data')


def merge_random():
    parts = []
    for i in (1, 2, 3):
        p = os.path.join(DATA, 'remaster', f'out_{i}.json')
        if os.path.exists(p):
            parts.extend(json.load(open(p, encoding='utf-8')))
    for extra_fn in ('short_killers.json', 'extra_expansion.json'):
        ep = os.path.join(DATA, 'remaster', extra_fn)
        if os.path.exists(ep):
            parts.extend(json.load(open(ep, encoding='utf-8')))
    exp_meta_path = os.path.join(DATA, 'exp_images.json')
    exp_meta = json.load(open(exp_meta_path, encoding='utf-8')) if os.path.exists(exp_meta_path) else {}

    linked = 0
    for q in parts:
        txt = str(q.get('q', '')).strip()
        q['qLen'] = len(txt)
        q['lenCat'] = '단문' if len(txt) <= 50 else ('중문' if len(txt) <= 85 else '장문')
        meta = exp_meta.get(q.get('id'))
        if meta and meta.get('src') and os.path.exists(os.path.join(ROOT, meta['src'])):
            # Do not attach old concept SVG if question was replaced with a different subject
            if not q.get('replaced'):
                q['expImg'] = meta['src']
                linked += 1
            else:
                q['expImg'] = ''
        else:
            q['expImg'] = q.get('expImg') or ''

    out_path = os.path.join(DATA, 'random_questions.json')
    json.dump(parts, open(out_path, 'w', encoding='utf-8'), ensure_ascii=False, indent=1)
    print(f'[MERGE RANDOM] {len(parts)} questions saved ({linked} expImg linked)')


def merge_topics():
    files = sorted(glob.glob(os.path.join(DATA, 'topic_candidates', '*.json')))
    selected_all = []
    n_topics = len(files)
    n_cands_total = sum(len(json.load(open(f, encoding='utf-8'))) for f in files)
    n_active_total = sum(sum(1 for q in json.load(open(f, encoding='utf-8')) if q.get('selected')) for f in files)
    report_lines = [
        f'# QUIZ ATELIER v27 — {n_topics}개 주제 퀴즈 전체 리포트 ({n_cands_total}문항 / 전 문항 탑재 {n_active_total}문항)',
        '',
        '> 각 주제별 **탑재 14문항(쉬움 4 · 보통 6 · 어려움 4)** 중 매 세션 **균형 8문항 풀(쉬움 2 · 보통 4 · 어려움 2)**을 무작위 추출하고, **라운드당 2장 중 1장을 출전 대표 3인이 투표**해 총 **4라운드**를 진행합니다.',
        '> 모든 문항은 순수 4지선다(ㄱ·ㄴ·ㄷ·표 금지), 웹 2출처 이상 교차 검증을 거쳤습니다. (주제 퀴즈 전 문항 힌트 없음)',
        '',
        '## 요약 목차',
        '',
        '| No | 주제 | 문항 수 | 탑재 14문항 (쉬움 4 · 보통 6 · 어려움 4) | 세부 영역 분산 |',
        '| :-: | :--- | :-: | :--- | :--- |',
    ]

    topic_sections = []
    for f in files:
        cands = json.load(open(f, encoding='utf-8'))
        if not cands:
            continue
        tid = cands[0].get('topicId')
        tname = cands[0].get('topic')
        sel = [q for q in cands if q.get('selected')]
        selected_all.extend(sel)
        sel_ids = ', '.join(f"`{q['id']}`({q.get('diff', '')[0]})" for q in sel)
        subs = ' · '.join(q.get('sub', '') for q in sel)
        report_lines.append(f'| {tid} | **{tname}** | {len(cands)} | {sel_ids} | {subs} |')

        sec = [f'---', f'## {tid}. {tname} (`{os.path.basename(f)}`)', '']
        for q in cands:
            mark = '⭐ **[탑재]**' if q.get('selected') else '▫️ 예비'
            diff_kr = q.get('diff') or ('쉬움' if q.get('tier') == 'warm' else '보통')
            circles = ['①', '②', '③', '④']
            opts_str = ' / '.join(f"{'**' if i == q['ansIdx'] else ''}{circles[i]} {o}{'**' if i == q['ansIdx'] else ''}" for i, o in enumerate(q['opts']))
            srcs = ', '.join(q.get('sources') or [])
            sec.append(f"### `{q['id']}` {mark} · `{diff_kr}` · `{q.get('sub', '')}`")
            sec.append(f"- **문제**: {q['q']}")
            sec.append(f"- **선지**: {opts_str}")
            if str(q.get('hint', '')).strip():
                sec.append(f"- **힌트**: {q['hint']}")
            sec.append(f"- **해설**: {q['exp']}")
            if q.get('note'):
                sec.append(f"- **검증 메모**: {q['note']}")
            if srcs:
                sec.append(f"- **출처**: {srcs}")
            sec.append('')
        topic_sections.append('\n'.join(sec))

    out_topic = os.path.join(DATA, 'topic_questions.json')
    json.dump(selected_all, open(out_topic, 'w', encoding='utf-8'), ensure_ascii=False, indent=1)

    report_path = os.path.join(ROOT, 'docs', 'TOPIC_CANDIDATES_REPORT.md')
    with open(report_path, 'w', encoding='utf-8') as rf:
        rf.write('\n'.join(report_lines) + '\n\n' + '\n'.join(topic_sections))

    print(f'[MERGE TOPICS] {len(files)} topics | {len(selected_all)} active questions -> data/topic_questions.json | report -> docs/TOPIC_CANDIDATES_REPORT.md')


if __name__ == '__main__':
    merge_random()
    merge_topics()
