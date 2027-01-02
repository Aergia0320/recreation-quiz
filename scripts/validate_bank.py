#!/usr/bin/env python3
"""QUIZ ATELIER 문제은행 검증기.

사용법
  python3 scripts/validate_bank.py                 # data/ 전체(랜덤 + 주제) 검증
  python3 scripts/validate_bank.py --file X.json   # 임의 파일 1개(랜덤 스키마 또는 주제 스키마 자동 판별)
  python3 scripts/validate_bank.py --candidates    # data/topic_candidates/*.json (12후보 구조) 검증
  python3 scripts/validate_bank.py --strict        # 경고도 오류로 취급

종료 코드: 오류가 1건이라도 있으면 1.
"""
import argparse
import glob
import json
import os
import re
import sys
from collections import Counter

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
DATA = os.path.join(ROOT, 'data')

FORBIDDEN_TEXT = ['반전', '(이미지 추천)', '이미지 추천', '<보기>', '〈보기〉']
JAMO_COMBO = re.compile(r'(^|[\s,(\[])ㄱ[\s,.)\]]+.*ㄴ[\s,.)\]]+')
STOP_TOKENS = {
    '하는', '있는', '없는', '되는', '이다', '한다', '있다', '없다', '것이', '그리고', '하지만', '때문',
    '가장', '어떤', '무엇', '모두', '같은', '다른', '이상', '이하', '정도', '통해', '위해', '대한',
    'the', 'and', 'for', 'with', 'of', 'in', 'to',
}

errors = []
warnings = []


def err(qid, msg):
    errors.append('[오류] %s: %s' % (qid, msg))


def warn(qid, msg):
    warnings.append('[경고] %s: %s' % (qid, msg))


def norm(s):
    return re.sub(r'[\s\-_·.,!?\'"“”‘’()\[\]{}:;/~]+', '', str(s)).lower()


def tokens(s):
    out = []
    for t in re.findall(r'[가-힣]+|[A-Za-z]+|\d+', str(s)):
        if re.match(r'[가-힣]+$', t):
            if len(t) >= 2:
                out.append(t)
        elif re.match(r'[A-Za-z]+$', t):
            if len(t) >= 3:
                out.append(t.lower())
        else:
            if len(t) >= 3:
                out.append(t)
    return [t for t in out if t not in STOP_TOKENS]


def check_text_common(q, is_topic=False):
    qid = q.get('id', '?')
    blob = ' '.join(str(q.get(k, '')) for k in ('q', 'hint', 'exp', 'teaser')) + ' ' + ' '.join(map(str, q.get('opts', [])))
    for f in FORBIDDEN_TEXT:
        if f in blob:
            err(qid, '금지 표기 포함: %s' % f)
    if JAMO_COMBO.search(blob):
        err(qid, 'ㄱ·ㄴ·ㄷ 조합형 보기 금지')
    if '\n' in str(q.get('q', '')) and is_topic:
        warn(qid, '주제 퀴즈 발문에 줄바꿈 (1~2줄 규칙 확인)')
    opts = q.get('opts')
    if not isinstance(opts, list) or len(opts) != 4:
        err(qid, 'opts는 정확히 4개여야 함')
        return False
    if len(set(norm(o) for o in opts)) != 4:
        err(qid, '중복되는 선지 존재')
    for o in opts:
        if not str(o).strip():
            err(qid, '빈 선지')
    a = q.get('ansIdx')
    if not isinstance(a, int) or not (0 <= a <= 3):
        err(qid, 'ansIdx는 0~3 정수')
        return False
    return True


def check_leaks(q):
    """힌트/티저가 정답·선지 단어를 노출하는지 검사."""
    qid = q.get('id', '?')
    opts = q['opts']
    ans = str(opts[q['ansIdx']])
    for field in ('hint', 'teaser'):
        text = str(q.get(field, ''))
        if not text:
            continue
        nt = norm(text)
        na = norm(re.sub(r'\(.*?\)', '', ans))
        if len(na) >= 2 and na in nt:
            err(qid, '%s에 정답 문구 노출: %s' % (field, ans))
            continue
        # 정답 토큰
        hits = [t for t in tokens(ans) if t in text]
        # 질문에 이미 등장하는 토큰은 힌트에서 써도 무방
        hits = [t for t in hits if t not in str(q.get('q', ''))]
        if hits:
            warn(qid, '%s에 정답 토큰 노출 의심: %s (정답=%s)' % (field, ','.join(hits), ans))
        # 오답 선지 전체문구 노출
        for i, o in enumerate(opts):
            if i == q['ansIdx']:
                continue
            no = norm(re.sub(r'\(.*?\)', '', str(o)))
            if len(no) >= 3 and no in nt and str(o) not in str(q.get('q', '')):
                warn(qid, '%s에 오답 선지 문구 노출 의심: %s' % (field, o))


def check_hint_style(q):
    qid = q.get('id', '?')
    h = str(q.get('hint', '')).strip()
    if not h:
        err(qid, '힌트 없음')
        return
    if not re.search(r'(다|라|요|죠)[.!?…]*[\s)\]"”’]*$', h) and not re.search(r'[.!?…]$', h):
        warn(qid, '힌트가 평서문(~다.)으로 끝나지 않음')
    if re.search(r'(입니다|습니다|세요|해요)[.!?]*$', h):
        warn(qid, '힌트 어조가 합니다체/해요체 (평서체 ~다. 통일)')


def check_random(questions, label='random'):
    ids = Counter(q.get('id') for q in questions)
    for i, c in ids.items():
        if c > 1:
            err(i, 'id 중복')
    qs = Counter(norm(q.get('q', '')) for q in questions)
    for t, c in qs.items():
        if c > 1:
            err('?', '동일 발문 중복: %s' % t[:30])
    longest = uniq_short = 0
    ratio_bad = 0
    n = 0
    idx_counter = Counter()
    for q in questions:
        qid = q.get('id', '?')
        for k in ('id', 'q', 'opts', 'ansIdx', 'hint', 'exp', 'diff', 'domain', 'teaser'):
            if k not in q or q[k] in ('', None):
                err(qid, '필수 필드 누락: %s' % k)
        if q.get('diff') not in ('하', '중', '상'):
            err(qid, 'diff는 하/중/상')
        if not check_text_common(q):
            continue
        n += 1
        idx_counter[q['ansIdx']] += 1
        check_leaks(q)
        check_hint_style(q)
        lens = [len(str(o)) for o in q['opts']]
        la = lens[q['ansIdx']]
        others = [l for i, l in enumerate(lens) if i != q['ansIdx']]
        if la > max(others):
            longest += 1
        if la < min(others):
            uniq_short += 1
        if max(others) and la / max(1, (sum(others) / 3.0)) >= 1.4:
            ratio_bad += 1
        if str(q.get('exp', '')).strip() == '':
            err(qid, '해설 없음')
    if n:
        print('[%s] %d문항 | 정답=유일 최장 %d (%.1f%%) | 정답=유일 최단 %d (%.1f%%) | 정답/오답평균≥1.4 %d | ansIdx %s' % (
            label, n, longest, 100.0 * longest / n, uniq_short, 100.0 * uniq_short / n, ratio_bad, dict(sorted(idx_counter.items()))))
        if 100.0 * longest / n > 30:
            err(label, '정답이 유일 최장 선지인 비율 %.1f%% > 30%%' % (100.0 * longest / n))
        elif 100.0 * longest / n > 27:
            warn(label, '정답이 유일 최장 선지인 비율 %.1f%% (목표 25%%대)' % (100.0 * longest / n))
        mx = max(idx_counter.values()); mn = min(idx_counter.get(i, 0) for i in range(4))
        if n >= 40 and (mx - mn) > n * 0.08:
            warn(label, 'ansIdx 분포가 고르지 않음 %s' % dict(idx_counter))


def check_topic(questions, label='topic', expect_per_topic=14):
    ids = Counter(q.get('id') for q in questions)
    for i, c in ids.items():
        if c > 1:
            err(i, 'id 중복')
    by_topic = {}
    for q in questions:
        qid = q.get('id', '?')
        for k in ('id', 'topicId', 'topic', 'tier', 'diff', 'sub', 'q', 'opts', 'ansIdx', 'exp'):
            if k not in q or q[k] in ('', None):
                err(qid, '필수 필드 누락: %s' % k)
        if q.get('tier') not in ('warm', 'main'):
            err(qid, "tier는 'warm' 또는 'main'")
        if q.get('diff') not in ('쉬움', '보통', '어려움'):
            err(qid, "diff는 '쉬움'/'보통'/'어려움'")
        if not check_text_common(q, True):
            continue
        check_leaks(q)
        if str(q.get('hint', '')).strip():
            check_hint_style(q)
        if len(str(q.get('q', ''))) > 150:
            warn(qid, '발문이 너무 김(%d자) — 1~2줄 규칙' % len(q['q']))
        for o in q['opts']:
            if len(str(o)) > 40:
                warn(qid, '선지가 너무 김(%d자) — 1줄 규칙: %s' % (len(o), o[:20]))
        if not q.get('sources') or len(q.get('sources')) < 2:
            warn(qid, 'sources(출처 URL) 2개 미만 — 교차검증 기록 필요')
        by_topic.setdefault(q.get('topicId'), []).append(q)
    for tid, qs in sorted(by_topic.items(), key=lambda x: str(x[0])):
        name = qs[0].get('topic')
        tag = 'T%s %s' % (tid, name)
        if len(qs) != expect_per_topic:
            err(tag, '문항 수 %d (기대 %d)' % (len(qs), expect_per_topic))
        if expect_per_topic == 14:
            dc = Counter(q.get('diff') for q in qs)
            if (dc.get('쉬움', 0), dc.get('보통', 0), dc.get('어려움', 0)) != (4, 6, 4):
                err(tag, '난이도 구성 쉬움%d/보통%d/어려움%d (기대 4/6/4)' % (dc.get('쉬움', 0), dc.get('보통', 0), dc.get('어려움', 0)))
        elif expect_per_topic == 8:
            dc = Counter(q.get('diff') for q in qs)
            if (dc.get('쉬움', 0), dc.get('보통', 0), dc.get('어려움', 0)) != (2, 4, 2):
                err(tag, '난이도 구성 쉬움%d/보통%d/어려움%d (기대 2/4/2)' % (dc.get('쉬움', 0), dc.get('보통', 0), dc.get('어려움', 0)))
        subs = [q.get('sub') for q in qs]
        if len(set(subs)) != len(subs):
            err(tag, '세부 영역(sub) 중복: %s' % subs)
        idc = Counter(q.get('ansIdx') for q in qs)
        max_allowed = 4 if expect_per_topic >= 12 else 3
        if idc and max(idc.values()) > max_allowed:
            err(tag, 'ansIdx 쏠림 %s' % dict(idc))
        if len(qs) >= 6 and len(idc) < 4:
            warn(tag, 'ansIdx가 4가지 모두 나오지 않음 %s' % dict(idc))
    tot = sum(len(v) for v in by_topic.values())
    print('[%s] %d주제 / %d문항' % (label, len(by_topic), tot))


def check_candidates(files):
    allsel = []
    for f in files:
        data = json.load(open(f, encoding='utf-8'))
        name = os.path.basename(f)
        if len(data) != 14:
            err(name, '후보 수 %d (기대 14)' % len(data))
        sel = [q for q in data if q.get('selected')]
        if len(sel) != 14:
            err(name, 'selected 수 %d (기대 14)' % len(sel))
        # 후보 전체 기본 검사 (선택분만 엄격한 구조 검사)
        for q in data:
            qid = q.get('id', '?')
            for k in ('id', 'topicId', 'topic', 'tier', 'diff', 'sub', 'q', 'opts', 'ansIdx', 'exp'):
                if k not in q or q[k] in ('', None):
                    err(qid, '필수 필드 누락: %s' % k)
            if 'hint' not in q or q['hint'] is None:
                err(qid, '필수 필드 누락: hint')
            if q.get('diff') not in ('쉬움', '보통', '어려움'):
                err(qid, "diff는 '쉬움'/'보통'/'어려움'")
            if check_text_common(q, True):
                check_leaks(q)
                if str(q.get('hint', '')).strip():
                    check_hint_style(q)
                if not q.get('sources') or len(q.get('sources')) < 2:
                    warn(qid, 'sources(출처 URL) 2개 미만')
        allsel.extend(sel)
    if allsel:
        check_topic(allsel, 'candidates-selected', expect_per_topic=14)


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--file')
    ap.add_argument('--candidates', action='store_true')
    ap.add_argument('--strict', action='store_true')
    a = ap.parse_args()

    if a.file:
        data = json.load(open(a.file, encoding='utf-8'))
        if data and 'topicId' in data[0]:
            check_topic(data, os.path.basename(a.file), expect_per_topic=len(data))
        else:
            check_random(data, os.path.basename(a.file))
    elif a.candidates:
        files = sorted(glob.glob(os.path.join(DATA, 'topic_candidates', '*.json')))
        if not files:
            err('candidates', '후보 파일 없음')
        check_candidates(files)
    else:
        rp = os.path.join(DATA, 'random_questions.json')
        if os.path.exists(rp):
            check_random(json.load(open(rp, encoding='utf-8')), 'random')
        else:
            err('random', 'data/random_questions.json 없음')
        tp = os.path.join(DATA, 'topic_questions.json')
        if os.path.exists(tp):
            check_topic(json.load(open(tp, encoding='utf-8')))
        else:
            warn('topic', 'data/topic_questions.json 없음')
        # 이미지 참조 파일 존재 여부
        for path in (rp, tp):
            if os.path.exists(path):
                for q in json.load(open(path, encoding='utf-8')):
                    img = q.get('expImg')
                    if img and not os.path.exists(os.path.join(ROOT, img)):
                        err(q.get('id'), 'expImg 파일 없음: %s' % img)

    for w in warnings:
        print(w)
    for e in errors:
        print(e)
    print('\n요약: 오류 %d건 / 경고 %d건' % (len(errors), len(warnings)))
    if errors or (a.strict and warnings):
        sys.exit(1)


if __name__ == '__main__':
    main()
