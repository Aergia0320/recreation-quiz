#!/usr/bin/env python3
"""Enrich non-spoiler hashtag keywords for all 243 random questions and 228 topic candidates.

Rules:
- Never include any tag that reveals the answer (checked against ansOpt).
- Target 4~5 informative, descriptive hashtags per question (for draft / vote / bank cards).
"""
import glob
import json
import os
import re

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
DATA = os.path.join(ROOT, 'data')

QTYPE_TAGS = {
    '어원·약자형': ['말의유래', '언어추리'],
    '원리·이유형': ['원리추론', '왜그럴까'],
    '수치·규격형': ['숫자·규격', '체감비교'],
    '비교·분류형': ['비교·구별', '카테고리'],
    '스토리·기원형': ['탄생비화', '배경지식'],
    '법·제도형': ['규정·제도', '현실룰'],
    '오해·반전형': ['통념주의', '직관반전'],
    '상식·지식형': ['핵심교양', '잡학지식'],
    '인물·작품형': ['인물·작품', '문화사'],
    '지리·위치형': ['지도·위치', '세계공간'],
}

# Explicit manual overrides to replace known spoiler/weak tags in random questions
RANDOM_SCRUB = {
    'Q005': {'remove': {'단백질·케라틴'}, 'add': ['생체재료', '진화·생태']},
    'Q072': {'remove': {'약자'}, 'add': ['브랜드네이밍', 'IT기업사']},
    'Q079': {'remove': {'음식·음료'}, 'add': ['전시경제', '탄산음료사']},
    'Q083': {'remove': {'음식·음료'}, 'add': ['일상어휘', '차·식문화']},
    'Q127': {'remove': {'열전도'}, 'add': ['촉감착각', '물리현상']},
    'Q133': {'remove': {'부력', '밀도'}, 'add': ['중동지리', '수영현상']},
    'Q134': {'remove': {'소리'}, 'add': ['영화고증', '물리환경']},
    'Q136': {'remove': {'수도'}, 'add': ['오세아니아', '정치타협']},
    'Q139': {'remove': {'단위'}, 'add': ['프랑스사', '도량형혼선']},
    'Q140': {'remove': {'산맥'}, 'add': ['대륙지형', '안보·자연']},
    'Q145': {'remove': {'운하'}, 'add': ['해상물류', '중동·이집트']},
    'Q170': {'remove': {'섬유'}, 'add': ['미세구조', '청소원리']},
    'Q171': {'remove': {'기압'}, 'add': ['주방가전', '온도변화']},
    'Q173': {'remove': {'전자파'}, 'add': ['주방안전', '전자기현상']},
    'Q199': {'remove': {'신화'}, 'add': ['고대종교', '어원추적']},
    'Q230': {'remove': {'조직'}, 'add': ['행동경제', '직장법칙']},
    'Q234': {'remove': {'셰익스피어'}, 'add': ['영문학사', '근대어휘']},
    'Q236': {'remove': {'화용론'}, 'add': ['맥락이해', '담화분석']},
    'Q240': {'remove': {'양자역학'}, 'add': ['사고실험', '현대물리']},
}

DOMAIN_FALLBACK = {
    '역사·지리': ['세계사흐름', '지리배경', '시대맥락', '문명·영토'],
    '생물·인체': ['생명현상', '진화·적응', '자연관찰', '생태·구조'],
    '언어·문화': ['언어문화', '표현·어감', '인문교양', '생활문화'],
    '자연·과학': ['과학원리', '자연법칙', '현상해석', '기초이론'],
    '생활·공학': ['일상속과학', '설계비밀', '생활꿀팁', '도구·기술'],
    '한국·제도': ['한국사회', '제도·상식', '역사·문화', '생활법규'],
}

CONTEXT_RULES = [
    (r'한국|조선|고려|신라|백제|서울|부산|세종대왕|훈민정음|한글|국내', '한국맥락'),
    (r'유럽|프랑스|영국|독일|이탈리아|그리스|로마|스페인|네덜란드|북유럽|스위스|포르투갈', '유럽권'),
    (r'미국|뉴욕|할리우드|캐나다|브라질|멕시코|남미|아메리카|페루|칠레', '아메리카'),
    (r'일본|중국|인도|이집트|중동|아랍|태국|베트남|튀르키예|터키|페르시아', '아시아·중동'),
    (r'호주|아프리카|남극|북극|사막|해양|대서양|태평양|지중해|바닷물|해류', '자연환경'),
    (r'고대|기원전|고대로마|그리스신화|중세|르네상스|왕조|고전시대', '고대·중세'),
    (r'18세기|19세기|산업혁명|나폴레옹|대영제국|빅토리아', '근대사'),
    (r'20세기|세계대전|냉전|19[0-9]{2}년|20[0-9]{2}년|스마트폰|인터넷', '근현대사'),
    (r'음식|요리|식물|과일|채소|커피|녹차|홍차|양파|마늘|고추|발효|향신료|식재료', '식문화·재료'),
    (r'동물|조류|물고기|어류|곤충|포유류|파충류|고양이|강아지|상어|고래|사자|호랑이|곰|토끼', '동물의세계'),
    (r'인체|혈액|골격|근육|시각|청각|피부|호르몬|면역|수면|소화기|신장|심장|허파', '몸의신비'),
    (r'우주|행성|태양계|지구본|파장|중력|블랙홀|은하|위성|천문학', '우주·천체'),
    (r'법률|세금|헌법|규정|경찰|군대|교통|공항|신호등|도로교통|화폐|경제학|인플레이션', '사회시스템'),
    (r'음악|악기|영화|미술|문학|소설|연극|오페라|회화|건축|오케스트라', '예술·매체'),
    (r'컴퓨터|소프트웨어|키보드|브라우저|알고리즘|네트워크|디지털|반도체|프로그래밍', '디지털·IT'),
]

TOPIC_BASE_TAGS = {
    '워프레임': ['SF액션', '루트슈터'],
    '리그 오브 레전드': ['MOBA', 'e스포츠'],
    '이터널 리턴': ['서바이벌MOBA', '루미아섬'],
    '보컬로이드': ['음성합성', '투고곡씬'],
    '블리자드 게임': ['블리자드', '명작계보'],
    'J-POP': ['일본음악', '차트·라이브'],
    '메이플스토리': ['2D_MMORPG', '메이플월드'],
    '공룡': ['고생물학', '중생대'],
    '한국 군대': ['국방·병영', '복무상식'],
    '배틀그라운드': ['배틀로얄', '전술FPS'],
    '종합 애니메이션': ['애니메이션', '제작·연출'],
    '서브컬처 게임': ['수집형RPG', '서브컬처'],
    '마인크래프트': ['샌드박스', '생존·건축'],
    '엘든 링': ['소울라이크', '프롬소프트'],
    '프로젝트 좀보이드': ['좀비생존', '시뮬레이션'],
    '슬레이 더 스파이어': ['덱빌딩', '슬더스2'],
    '레인보우 식스 시즈': ['택티컬FPS', '공방전술'],
    '롤토체스 (TFT)': ['오토배틀러', '시너지운영'],
    '포켓몬': ['턴제RPG', '배틀·상성'],
}

TOPIC_KEYWORD_RULES = [
    (r'패치|업데이트|리워크|신규|2024|2025|2026|빌드\s*42|시즈\s*X|Z-A|슬더스\s*2', '최신변화'),
    (r'출시|최초|역사|초기|오리지널|1세대|2세대|세트\s*1|구작|추억|클래식|계보', '역사·클래식'),
    (r'확률|계산|배율|공식|수치|레벨|비율|체력|데미지|피해|골드|코스트|경험치', '수치·계산'),
    (r'조합|제작|레시피|재료|빌드|모딩|세팅|아이템|장비|총기|유물|방어구', '아이템·빌드'),
    (r'상성|카운터|약점|무효|면역|배타|우선순위|판정|메커니즘|규칙|기믹', '판정·상성'),
    (r'스토리|로어|세계관|설정|엔딩|분기|동맹|세력|도시|국적', '로어·배경'),
    (r'대회|우승|e스포츠|선수|차트|빌보드|매출|개발사|작곡|성우|감독|제작사|타이업', '외부·비화'),
    (r'지형|던전|구조|좌표|타일|랜드마크|포털|지하층|신장|전장', '맵·공간'),
    (r'버그|이스터에그|예외|트릭|역설|혼동', '예외·트릭'),
    (r'특성|스킬|패시브|궁극기|전회|마법|시너지|증강|포지션|직업|어빌리티', '시스템·능력'),
    (r'보스|레이드|데미갓|챔피언|오퍼레이터|캐릭터|포켓몬|기물|영웅', '유닛·로스터'),
    (r'멀티플레이|협동|PvP|드래프트|랭크전|매치', '플레이모드'),
]

STOP_SUB_WORDS = {
    '기본', '심화', '매칭', '비교', '변화', '시스템', '규칙', '핵심', '이름', '숨은',
    '기능', '단골', '다시즌', '파생형', '역설', '유무', '관계', '체계', '요소', '조건',
    '효과', '계산', '시간', '종류', '특징', '차이', '대표', '최초', '종합', '기타',
    '판정', '메커니즘', '획득', '서열', '방식', '구성', '원리', '이유', '전용', '공통',
    '연대', '구조', '비화', '우승', '선발', '운영', '성장', '파생', '일반', '역할',
    '유래', '배경', '환경', '수치', '규격', '제한', '적용', '개근', '소재', '추억',
    '확장', '현대화', '추가', '기존', '3인방', '6대', '다크', '섹터', '스타팅', 'vs', 'VS',
}


def is_spoiler_tag(tag, ans_text, other_opts):
    """Return True if tag leaks the answer uniquely."""
    if not tag or len(tag) < 2:
        return True
    t_clean = re.sub(r'[·\s_\-/]+', '', tag).lower()
    ans_clean = re.sub(r'[·\s_\-/]+', '', ans_text).lower()
    if not t_clean or not ans_clean:
        return False
    # Exact substring of answer (only flag if it doesn't appear in >=2 other options)
    in_others = sum(1 for o in other_opts if t_clean in re.sub(r'[·\s_\-/]+', '', o).lower())
    if t_clean in ans_clean and in_others < 2:
        return True
    # Also check split parts >= 2 chars
    for part in re.split(r'[·\s_\-/()]+', tag):
        p = part.strip().lower()
        if len(p) >= 2 and p in ans_clean:
            p_others = sum(1 for o in other_opts if p in o.lower())
            if p_others < 2:
                return True
    return False


def dedupe_add(target, tag, ans_text, other_opts, max_n=5):
    tag = str(tag).strip().lstrip('#').replace(' ', '')
    if not tag or len(tag) > 12:
        return
    if tag in target:
        return
    if is_spoiler_tag(tag, ans_text, other_opts):
        return
    if len(target) < max_n:
        target.append(tag)


def enrich_random():
    files = ['out_1.json', 'out_2.json', 'out_3.json', 'short_killers.json', 'extra_expansion.json']
    total = 0
    leaks_after = 0
    # Remove noisy auto-added tags before re-enriching idempotently
    AUTO_ADDED_CLEANUP = {
        '식문화·재료', '사회시스템', '동물의세계', '우주·천체', '몸의신비', '자연환경',
        '한국맥락', '유럽권', '아메리카', '아시아·중동', '고대·중세', '근대사', '근현대사',
        '예술·매체', '디지털·IT', '말의유래', '언어추리', '원리추론', '왜그럴까', '숫자·규격',
        '체감비교', '비교·구별', '카테고리', '탄생비화', '배경지식', '규정·제도', '현실룰',
        '통념주의', '직관반전', '핵심교양', '잡학지식', '인물·작품', '문화사', '지도·위치',
        '세계공간', '짧은승부', '지문독해', '고난도주의', '세계사흐름', '지리배경', '시대맥락',
        '문명·영토', '생명현상', '진화·적응', '자연관찰', '생태·구조', '언어문화', '표현·어감',
        '인문교양', '생활문화', '과학원리', '자연법칙', '현상해석', '기초이론', '일상속과학',
        '설계비밀', '생활꿀팁', '도구·기술', '한국사회', '제도·상식', '역사·문화', '생활법규'
    }
    for fn in files:
        path = os.path.join(DATA, 'remaster', fn)
        qs = json.load(open(path, encoding='utf-8'))
        for q in qs:
            qid = q.get('id', '')
            ans_text = q['opts'][q['ansIdx']]
            other_opts = [o for i, o in enumerate(q['opts']) if i != q['ansIdx']]
            scrub = RANDOM_SCRUB.get(qid, {})
            rm = scrub.get('remove', set())

            new_tags = []
            # 1. Keep clean existing tags (drop spoiler & prior auto-tags)
            for t in (q.get('tags') or []):
                if t in rm or t in AUTO_ADDED_CLEANUP:
                    continue
                dedupe_add(new_tags, t, ans_text, other_opts, max_n=5)

            # 2. Explicit clean replacement tags
            for t in scrub.get('add', []):
                dedupe_add(new_tags, t, ans_text, other_opts, max_n=5)

            # 3. Context facet tags extracted from question stem (non-answer)
            stem = str(q.get('q', ''))
            for pat, label in CONTEXT_RULES:
                if re.search(pat, stem):
                    dedupe_add(new_tags, label, ans_text, other_opts, max_n=5)

            # 4. Question type tags
            for qt in QTYPE_TAGS.get(q.get('qtype', ''), []):
                dedupe_add(new_tags, qt, ans_text, other_opts, max_n=5)

            # 5. Length/difficulty style tags to enrich player choice info
            if q.get('lenCat') == '단문' or len(stem) <= 50:
                dedupe_add(new_tags, '짧은승부', ans_text, other_opts, max_n=5)
            elif len(stem) >= 95:
                dedupe_add(new_tags, '지문독해', ans_text, other_opts, max_n=5)
            if q.get('diff') == '상':
                dedupe_add(new_tags, '고난도주의', ans_text, other_opts, max_n=5)

            # 6. Domain fallbacks so every question has at least 4~5 tags
            for fb in DOMAIN_FALLBACK.get(q.get('domain', ''), ['상식퀴즈', '교양']):
                if len(new_tags) >= 5:
                    break
                dedupe_add(new_tags, fb, ans_text, other_opts, max_n=5)

            q['tags'] = new_tags
            total += 1
            for t in q['tags']:
                if is_spoiler_tag(t, ans_text, other_opts):
                    leaks_after += 1
                    print(f'[LEAK WARN] {qid} {t} vs {ans_text}')
        json.dump(qs, open(path, 'w', encoding='utf-8'), ensure_ascii=False, indent=1)
    print(f'[RANDOM TAGS] Enriched {total} questions | leaks={leaks_after}')


def enrich_topics():
    files = sorted(glob.glob(os.path.join(DATA, 'topic_candidates', '*.json')))
    total = 0
    leaks_after = 0
    diff_style = {'쉬움': '기초체크', '보통': '핵심실전', '어려움': '고인물컷'}
    for f in files:
        qs = json.load(open(f, encoding='utf-8'))
        for q in qs:
            ans_text = q['opts'][q['ansIdx']]
            other_opts = [o for i, o in enumerate(q['opts']) if i != q['ansIdx']]
            new_tags = []

            # 1. Sub-area tokens (only non-spoiler & non-stopword)
            sub = str(q.get('sub', ''))
            for part in re.split(r'[·/\s,()]+', sub):
                part = part.strip()
                if len(part) >= 2 and part not in STOP_SUB_WORDS and not part.isdigit():
                    dedupe_add(new_tags, part, ans_text, other_opts, max_n=5)

            # 2. Stem pattern tags (non-spoiler mechanic/category hints)
            stem = sub + ' ' + str(q.get('q', ''))
            for pat, label in TOPIC_KEYWORD_RULES:
                if re.search(pat, stem):
                    dedupe_add(new_tags, label, ans_text, other_opts, max_n=5)

            # 3. Topic base genre tags
            for bt in TOPIC_BASE_TAGS.get(q.get('topic', ''), []):
                dedupe_add(new_tags, bt, ans_text, other_opts, max_n=5)

            # 4. Difficulty flavor tag
            d = q.get('diff') or ('쉬움' if q.get('tier') == 'warm' else '보통')
            dedupe_add(new_tags, diff_style.get(d, '핵심실전'), ans_text, other_opts, max_n=5)

            # 5. Ensure at least 4 tags
            for fb in ['지식대결', '4지선다', '세부고증', '주제특화']:
                if len(new_tags) >= 4:
                    break
                dedupe_add(new_tags, fb, ans_text, other_opts, max_n=5)

            q['tags'] = new_tags
            total += 1
            for t in q['tags']:
                if is_spoiler_tag(t, ans_text, other_opts):
                    leaks_after += 1
                    print(f'[TOPIC LEAK WARN] {q["id"]} {t} vs {ans_text}')
        json.dump(qs, open(f, 'w', encoding='utf-8'), ensure_ascii=False, indent=1)
    print(f'[TOPIC TAGS] Enriched {total} candidates | leaks={leaks_after}')


if __name__ == '__main__':
    enrich_random()
    enrich_topics()
