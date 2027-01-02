#!/usr/bin/env python3
"""QUIZ ATELIER 해설 SVG 도해 36종 일괄 생성기 (16:9, warm dark editorial flat-vector)."""
import json
import os
import xml.etree.ElementTree as ET

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT_DIR = os.path.join(ROOT, 'assets', 'exp')
META_PATH = os.path.join(ROOT, 'data', 'exp_images.json')

BG = '#191816'
SURF = '#24211E'
SURF2 = '#2E2A25'
BORDER = '#463F37'
TXT = '#F6F1E9'
SUB = '#C4BCB0'
MUTED = '#8E867B'
ACC = '#D97757'
EM = '#34D399'
AMB = '#FBBF24'
SKY = '#38BDF8'
ROSE = '#FF5E7E'
VIO = '#B784FF'
FONT = "'Noto Sans KR', 'Apple SD Gothic Neo', sans-serif"


def wrap_svg(title, caption, body):
    return f'''<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 800 450" width="800" height="450" font-family="{FONT}">
  <rect width="800" height="450" rx="20" fill="{BG}"/>
  <rect x="16" y="16" width="768" height="418" rx="16" fill="{SURF}" stroke="{BORDER}" stroke-width="2"/>
  <rect x="40" y="34" width="6" height="28" rx="3" fill="{ACC}"/>
  <text x="58" y="57" fill="{TXT}" font-size="24" font-weight="800">{title}</text>
  <line x1="40" y1="74" x2="760" y2="74" stroke="{BORDER}" stroke-width="1.5"/>
  {body}
  <line x1="40" y1="388" x2="760" y2="388" stroke="{BORDER}" stroke-width="1"/>
  <text x="400" y="416" fill="{SUB}" font-size="18" font-weight="600" text-anchor="middle">{caption}</text>
</svg>'''


def make_all():
    svgs = {}
    meta = {}

    def add(qid, title, caption, alt, body):
        svgs[qid] = wrap_svg(title, caption, body)
        meta[qid] = {'src': f'assets/exp/{qid}.svg', 'alt': alt, 'caption': caption}

    # 1. Q013: Aluminum can concave dome bottom
    add('Q013', '알루미늄 캔 바닥의 돔(아치) 압력 분산', '내부 2~4기압의 힘을 테두리로 분산해 파열 방지', '캔 바닥 돔 구조', f'''
      <g transform="translate(80,100)">
        <rect x="30" y="10" width="220" height="220" rx="12" fill="{SURF2}" stroke="{BORDER}" stroke-width="3"/>
        <line x1="30" y1="210" x2="250" y2="210" stroke="{ROSE}" stroke-width="5"/>
        <path d="M140 80 L140 190 M90 95 L90 190 M190 95 L190 190" stroke="{ROSE}" stroke-width="4" stroke-linecap="round"/>
        <polygon points="140,204 130,186 150,186" fill="{ROSE}"/>
        <polygon points="90,204 80,186 100,186" fill="{ROSE}"/>
        <polygon points="190,204 180,186 200,186" fill="{ROSE}"/>
        <text x="140" y="256" fill="{ROSE}" font-size="21" font-weight="800" text-anchor="middle">평평한 바닥 (휘어짐·파열)</text>
      </g>
      <g transform="translate(440,100)">
        <path d="M30 10 L250 10 L250 220 L236 220 Q140 148 44 220 L30 220 Z" fill="{SURF2}" stroke="{EM}" stroke-width="3"/>
        <path d="M140 70 L140 155" stroke="{AMB}" stroke-width="4"/>
        <path d="M132 162 Q82 170 46 210" fill="none" stroke="{EM}" stroke-width="4" stroke-dasharray="6 4"/>
        <path d="M148 162 Q198 170 234 210" fill="none" stroke="{EM}" stroke-width="4" stroke-dasharray="6 4"/>
        <text x="140" y="130" fill="{AMB}" font-size="20" font-weight="800" text-anchor="middle">2~4기압</text>
        <text x="140" y="256" fill="{EM}" font-size="21" font-weight="800" text-anchor="middle">오목한 돔 (테두리로 분산)</text>
      </g>''')

    # 2. Q014: Rounded airplane window
    add('Q014', '사각 창문 vs 둥근 여객기 창문 응력 비교', '모서리 집중 응력을 곡선으로 분산해 균열 방지', '여객기 창문 모서리 응력', f'''
      <g transform="translate(90,100)">
        <rect x="40" y="20" width="180" height="200" fill="{SKY}" fill-opacity="0.22" stroke="{ROSE}" stroke-width="5"/>
        <circle cx="40" cy="20" r="18" fill="{ROSE}" fill-opacity="0.45"/>
        <circle cx="220" cy="20" r="18" fill="{ROSE}" fill-opacity="0.45"/>
        <circle cx="40" cy="220" r="18" fill="{ROSE}" fill-opacity="0.45"/>
        <circle cx="220" cy="220" r="18" fill="{ROSE}" fill-opacity="0.45"/>
        <line x1="220" y1="20" x2="255" y2="-4" stroke="{ROSE}" stroke-width="4"/>
        <text x="130" y="128" fill="{ROSE}" font-size="22" font-weight="800" text-anchor="middle">모서리 집중</text>
        <text x="130" y="258" fill="{ROSE}" font-size="21" font-weight="800" text-anchor="middle">사각형 (피로 균열 위험)</text>
      </g>
      <g transform="translate(460,100)">
        <rect x="40" y="20" width="180" height="200" rx="68" fill="{SKY}" fill-opacity="0.22" stroke="{EM}" stroke-width="5"/>
        <rect x="26" y="6" width="208" height="228" rx="80" fill="none" stroke="{EM}" stroke-width="2" stroke-dasharray="8 6"/>
        <text x="130" y="128" fill="{EM}" font-size="22" font-weight="800" text-anchor="middle">곡선 분산</text>
        <text x="130" y="258" fill="{EM}" font-size="21" font-weight="800" text-anchor="middle">둥근 창문 (안전 표준)</text>
      </g>''')

    # 3. Q015: Airplane window bleed hole 3 layers
    add('Q015', '여객기 3겹 아크릴 창문과 블리드 홀', '중간 판 작은 구멍이 바깥 판에 기압을 분산', '블리드 홀 단면도', f'''
      <text x="120" y="116" fill="{ROSE}" font-size="21" font-weight="800" text-anchor="middle">외부 (-50℃ 저압)</text>
      <text x="680" y="116" fill="{SKY}" font-size="21" font-weight="800" text-anchor="middle">객실 (기압 유지)</text>
      <rect x="230" y="100" width="38" height="230" rx="6" fill="{SKY}" stroke="{TXT}" stroke-width="2"/>
      <rect x="380" y="100" width="28" height="162" rx="5" fill="{AMB}" fill-opacity="0.85" stroke="{TXT}" stroke-width="2"/>
      <rect x="380" y="280" width="28" height="50" rx="5" fill="{AMB}" fill-opacity="0.85" stroke="{TXT}" stroke-width="2"/>
      <rect x="520" y="100" width="18" height="230" rx="4" fill="{MUTED}" stroke="{TXT}" stroke-width="2"/>
      <path d="M510 271 L415 271" stroke="{EM}" stroke-width="4" stroke-dasharray="6 4"/>
      <path d="M372 271 L282 271" stroke="{EM}" stroke-width="4"/>
      <polygon points="274,271 290,262 290,280" fill="{EM}"/>
      <circle cx="394" cy="271" r="10" fill="{BG}" stroke="{EM}" stroke-width="3"/>
      <text x="249" y="362" fill="{SKY}" font-size="19" font-weight="800" text-anchor="middle">바깥 판</text>
      <text x="394" y="362" fill="{AMB}" font-size="19" font-weight="800" text-anchor="middle">블리드 홀</text>
      <text x="529" y="362" fill="{SUB}" font-size="19" font-weight="800" text-anchor="middle">보호 판</text>
      <text x="120" y="220" fill="{EM}" font-size="20" font-weight="700" text-anchor="middle">기압 하중 담당</text>
      <text x="680" y="220" fill="{SUB}" font-size="19" font-weight="700" text-anchor="middle">습기 배출·김 방지</text>''')

    # 4. Q018: QR code 3 finder squares
    add('Q018', 'QR코드 귀퉁이 탐지 패턴이 3개인 이유', '360도 어느 각도로 스캔해도 위아래 방향 즉시 판독', 'QR코드 위치 탐지 패턴', f'''
      <g transform="translate(150,104)">
        <rect width="230" height="230" rx="14" fill="#F6F1E9"/>
        <rect x="20" y="20" width="62" height="62" fill="{ACC}"/><rect x="31" y="31" width="40" height="40" fill="#F6F1E9"/><rect x="42" y="42" width="18" height="18" fill="{ACC}"/>
        <rect x="148" y="20" width="62" height="62" fill="{ACC}"/><rect x="159" y="31" width="40" height="40" fill="#F6F1E9"/><rect x="170" y="42" width="18" height="18" fill="{ACC}"/>
        <rect x="20" y="148" width="62" height="62" fill="{ACC}"/><rect x="31" y="159" width="40" height="40" fill="#F6F1E9"/><rect x="42" y="170" width="18" height="18" fill="{ACC}"/>
        <rect x="152" y="152" width="54" height="54" fill="none" stroke="{MUTED}" stroke-width="3" stroke-dasharray="6 4"/>
        <text x="179" y="186" fill="{MUTED}" font-size="22" font-weight="800" text-anchor="middle">비움</text>
        <g fill="#2E2A25">
          <rect x="100" y="30" width="12" height="12"/><rect x="120" y="50" width="12" height="12"/>
          <rect x="96" y="96" width="14" height="14"/><rect x="118" y="106" width="14" height="14"/><rect x="140" y="96" width="12" height="12"/>
          <rect x="100" y="130" width="12" height="12"/><rect x="110" y="160" width="14" height="14"/><rect x="180" y="108" width="14" height="14"/>
        </g>
      </g>
      <g transform="translate(450,130)">
        <text x="0" y="24" fill="{EM}" font-size="24" font-weight="800">✓ 3개 = 방향 유일 결정</text>
        <text x="0" y="64" fill="{SUB}" font-size="19" font-weight="600">빈 귀퉁이 위치로 0° / 90°</text>
        <text x="0" y="92" fill="{SUB}" font-size="19" font-weight="600">180° / 270° 회전을 즉시 구분</text>
        <text x="0" y="146" fill="{ROSE}" font-size="22" font-weight="800">✕ 4개면 회전 구분 불가</text>
        <text x="0" y="182" fill="{SUB}" font-size="19" font-weight="600">데이터 영역까지 손해 발생</text>
      </g>''')

    # 5. Q022: Watch ads 10:10
    add('Q022', '시계 광고의 표준 시각 10시 10분', '로고 가림 없이 대칭·미소 형태를 만드는 배치', '시계 10시 10분 대칭', f'''
      <g transform="translate(215,226)">
        <circle r="126" fill="{SURF2}" stroke="{AMB}" stroke-width="6"/>
        <circle r="112" fill="none" stroke="{BORDER}" stroke-width="2" stroke-dasharray="3 11"/>
        <text x="0" y="-42" fill="{TXT}" font-size="20" font-weight="900" text-anchor="middle" letter-spacing="2">BRAND</text>
        <text x="0" y="-22" fill="{ACC}" font-size="14" font-weight="700" text-anchor="middle">12시 로고 명당</text>
        <line x1="0" y1="0" x2="-66" y2="-38" stroke="{EM}" stroke-width="10" stroke-linecap="round"/>
        <line x1="0" y1="0" x2="78" y2="-45" stroke="{EM}" stroke-width="7" stroke-linecap="round"/>
        <circle r="9" fill="{AMB}"/>
        <path d="M-50 40 Q0 80 50 40" fill="none" stroke="{EM}" stroke-width="4" stroke-dasharray="6 5"/>
      </g>
      <g transform="translate(430,130)">
        <text x="0" y="28" fill="{EM}" font-size="25" font-weight="800">10시 10분 (V자 구도)</text>
        <text x="0" y="68" fill="{SUB}" font-size="20">• 12시 브랜드 로고 노출 완벽</text>
        <text x="0" y="102" fill="{SUB}" font-size="20">• 좌우 대칭의 안정적 균형</text>
        <text x="0" y="136" fill="{SUB}" font-size="20">• 웃는 입꼬리처럼 긍정적 인상</text>
        <text x="0" y="190" fill="{ROSE}" font-size="20" font-weight="700">반대: 8시 20분 (처진 ㅅ자)</text>
      </g>''')

    # 6. Q023: Microwave Faraday mesh
    add('Q023', '전자레인지 문 그물망의 파장 필터 원리', '파장 12cm 마이크로파는 차단, 빛만 통과', '전자레인지 그물망 파장', f'''
      <rect x="378" y="104" width="18" height="248" rx="4" fill="{MUTED}"/>
      <circle cx="387" cy="148" r="7" fill="{BG}"/><circle cx="387" cy="186" r="7" fill="{BG}"/>
      <circle cx="387" cy="224" r="7" fill="{BG}"/><circle cx="387" cy="262" r="7" fill="{BG}"/><circle cx="387" cy="300" r="7" fill="{BG}"/>
      <text x="387" y="374" fill="{SUB}" font-size="18" font-weight="700" text-anchor="middle">구멍 1~2mm</text>
      <path d="M80 180 Q130 100 180 180 T280 180 T355 180" fill="none" stroke="{ROSE}" stroke-width="6"/>
      <line x1="360" y1="150" x2="360" y2="210" stroke="{ROSE}" stroke-width="5"/>
      <text x="200" y="124" fill="{ROSE}" font-size="22" font-weight="800" text-anchor="middle">마이크로파 (파장 약 12cm)</text>
      <text x="200" y="226" fill="{ROSE}" font-size="20" font-weight="700" text-anchor="middle">구멍보다 훨씬 커서 반사!</text>
      <path d="M80 288 Q92 276 104 288 T128 288 T152 288 T176 288 T200 288 T224 288 T248 288 T272 288 T296 288 T320 288 T344 288 T368 288 T420 288 T470 288 T520 288 T570 288 T620 288 T670 288" fill="none" stroke="{AMB}" stroke-width="3.5"/>
      <polygon points="695,288 675,278 675,298" fill="{AMB}"/>
      <text x="580" y="256" fill="{EM}" font-size="22" font-weight="800" text-anchor="middle">가시광선 (380~750nm)</text>
      <text x="580" y="330" fill="{EM}" font-size="20" font-weight="700" text-anchor="middle">구멍을 그대로 통과 → 내부 확인</text>''')

    # 7. Q025: Speed bump spec 3.6m / 10cm
    add('Q025', '과속방지턱 국토부 표준 규격 (3.6m × 10cm)', '중형차 축간거리 2.8m보다 길어 하부 긁힘 방지', '과속방지턱 규격 도해', f'''
      <line x1="60" y1="286" x2="740" y2="286" stroke="{MUTED}" stroke-width="4"/>
      <path d="M190 286 Q400 186 610 286 Z" fill="{AMB}" fill-opacity="0.35" stroke="{AMB}" stroke-width="5"/>
      <!-- Car wheels spanning over bump -->
      <rect x="260" y="168" width="280" height="46" rx="16" fill="{SKY}" fill-opacity="0.85"/>
      <rect x="315" y="138" width="160" height="36" rx="12" fill="{SKY}" fill-opacity="0.6"/>
      <circle cx="305" cy="222" r="24" fill="{BG}" stroke="{TXT}" stroke-width="6"/>
      <circle cx="495" cy="222" r="24" fill="{BG}" stroke="{TXT}" stroke-width="6"/>
      <line x1="305" y1="112" x2="495" y2="112" stroke="{SKY}" stroke-width="3"/>
      <text x="400" y="104" fill="{SKY}" font-size="20" font-weight="800" text-anchor="middle">중형차 축간거리 ≈ 2.8m</text>
      <line x1="190" y1="322" x2="610" y2="322" stroke="{AMB}" stroke-width="4"/>
      <line x1="190" y1="310" x2="190" y2="334" stroke="{AMB}" stroke-width="4"/>
      <line x1="610" y1="310" x2="610" y2="334" stroke="{AMB}" stroke-width="4"/>
      <text x="400" y="356" fill="{AMB}" font-size="24" font-weight="800" text-anchor="middle">표준 길이(폭) = 3.6m</text>
      <line x1="665" y1="236" x2="665" y2="286" stroke="{EM}" stroke-width="4"/>
      <text x="680" y="268" fill="{EM}" font-size="20" font-weight="800">높이 10cm</text>''')

    # 8. Q028: A4 ratio 1 : sqrt(2)
    add('Q028', 'A4 용지가 반으로 접어도 닮은꼴인 이유', 'x/2 : 1 = 1 : x → x = √2 (약 1 : 1.414)', 'A4 용지 루트2 비율', f'''
      <g transform="translate(105,112)">
        <rect x="0" y="0" width="210" height="297" fill="none"/>
        <rect x="0" y="0" width="160" height="226" rx="6" fill="{SKY}" fill-opacity="0.22" stroke="{SKY}" stroke-width="4"/>
        <line x1="0" y1="113" x2="160" y2="113" stroke="{AMB}" stroke-width="3" stroke-dasharray="7 5"/>
        <text x="80" y="-12" fill="{SKY}" font-size="21" font-weight="800" text-anchor="middle">가로 = 1</text>
        <text x="-18" y="118" fill="{SKY}" font-size="21" font-weight="800" text-anchor="end">세로 = x</text>
        <text x="80" y="65" fill="{TXT}" font-size="22" font-weight="800" text-anchor="middle">A5 (반장)</text>
        <text x="80" y="178" fill="{AMB}" font-size="20" font-weight="700" text-anchor="middle">x/2</text>
      </g>
      <g transform="translate(360,136)">
        <rect width="360" height="190" rx="18" fill="{SURF2}" stroke="{BORDER}" stroke-width="2"/>
        <text x="180" y="54" fill="{AMB}" font-size="26" font-weight="800" text-anchor="middle">x/2 : 1  =  1 : x</text>
        <text x="180" y="106" fill="{TXT}" font-size="26" font-weight="800" text-anchor="middle">x² = 2  →  x = √2</text>
        <text x="180" y="156" fill="{EM}" font-size="28" font-weight="900" text-anchor="middle">1 : 1.414</text>
      </g>''')

    # 9. Q029: A0 = 1 m² subdivision
    add('Q029', 'ISO 216 표준: A0 원판 넓이 = 1 m²', 'A0(841×1189mm)을 4번 반으로 자르면 A4(1/16)', 'A0 용지 분할도', f'''
      <g transform="translate(140,104)">
        <rect x="0" y="0" width="520" height="252" rx="6" fill="{SURF2}" stroke="{TXT}" stroke-width="4"/>
        <line x1="260" y1="0" x2="260" y2="252" stroke="{ACC}" stroke-width="4"/>
        <line x1="260" y1="126" x2="520" y2="126" stroke="{AMB}" stroke-width="4"/>
        <line x1="390" y1="126" x2="390" y2="252" stroke="{SKY}" stroke-width="4"/>
        <line x1="390" y1="189" x2="520" y2="189" stroke="{EM}" stroke-width="4"/>
        <rect x="390" y="189" width="130" height="63" fill="{EM}" fill-opacity="0.28"/>
        <text x="130" y="138" fill="{ACC}" font-size="38" font-weight="900" text-anchor="middle">A1</text>
        <text x="130" y="170" fill="{SUB}" font-size="18" text-anchor="middle">1/2 m²</text>
        <text x="390" y="72" fill="{AMB}" font-size="34" font-weight="900" text-anchor="middle">A2</text>
        <text x="390" y="100" fill="{SUB}" font-size="17" text-anchor="middle">1/4 m²</text>
        <text x="325" y="198" fill="{SKY}" font-size="30" font-weight="900" text-anchor="middle">A3</text>
        <text x="455" y="166" fill="{VIO}" font-size="24" font-weight="900" text-anchor="middle">A4</text>
        <text x="455" y="230" fill="{EM}" font-size="22" font-weight="900" text-anchor="middle">A4 (1/16)</text>
      </g>''')

    # 10. Q031: Ambulance mirror lettering
    add('Q031', '구급차 전면 거울 글씨의 광학 원리', '백미러로 비칠 때 좌우가 한 번 더 뒤집혀 정방향', '구급차 거울 글씨 원리', f'''
      <rect x="60" y="130" width="260" height="170" rx="18" fill="{SURF2}" stroke="{ROSE}" stroke-width="3"/>
      <text x="190" y="170" fill="{ROSE}" font-size="20" font-weight="800" text-anchor="middle">구급차 보닛 실제 표기</text>
      <text x="190" y="238" fill="{TXT}" font-size="34" font-weight="900" text-anchor="middle" transform="translate(380,0) scale(-1,1)">AMBULANCE</text>
      <line x1="340" y1="215" x2="460" y2="215" stroke="{AMB}" stroke-width="5" stroke-dasharray="8 6"/>
      <text x="400" y="196" fill="{AMB}" font-size="18" font-weight="800" text-anchor="middle">백미러 반사</text>
      <rect x="480" y="130" width="260" height="170" rx="18" fill="{SURF2}" stroke="{EM}" stroke-width="3"/>
      <text x="610" y="170" fill="{EM}" font-size="20" font-weight="800" text-anchor="middle">앞차 백미러에서 보임</text>
      <text x="610" y="238" fill="{EM}" font-size="34" font-weight="900" text-anchor="middle">AMBULANCE</text>''')

    # 11. Q034: Korea 5-digit postal code N->S
    add('Q034', '대한민국 5자리 우편번호 방향 규칙 (01 → 63)', '서울(01~08)에서 출발해 남쪽 제주(63)까지 증가', '우편번호 북→남 방향', f'''
      <line x1="160" y1="120" x2="160" y2="335" stroke="{ACC}" stroke-width="6"/>
      <polygon points="160,352 146,326 174,326" fill="{ACC}"/>
      <text x="115" y="235" fill="{ACC}" font-size="20" font-weight="800" text-anchor="end">북→남</text>
      {''.join(f'<circle cx="160" cy="{y}" r="11" fill="{c}"/><rect x="210" y="{y-22}" width="460" height="44" rx="12" fill="{SURF2}" stroke="{c}" stroke-width="2"/><text x="234" y="{y+8}" fill="{c}" font-size="22" font-weight="900">{code}</text><text x="360" y="{y+8}" fill="{TXT}" font-size="21" font-weight="700">{lbl}</text>' for y,code,lbl,c in [(126,'01 ~ 08','서울특별시 (북부 출발)',SKY),(180,'10 ~ 26','경기 · 인천 · 강원',EM),(234,'27 ~ 35','충청북·남도 · 세종 · 대전',AMB),(288,'36 ~ 62','경상권 · 전라권',ACC),(342,'63','제주특별자치도 (최남단)',ROSE)])}''')

    # 12. Q036: Highway dashed white line 8m + 12m
    add('Q036', '고속도로 흰색 점선 표준 규격 (8m / 12m)', '점선 8m + 빈 공간 12m = 20m 주기 (중형차 약 5m)', '고속도로 점선 규격', f'''
      <rect x="60" y="130" width="680" height="150" rx="16" fill="#2A2723" stroke="{BORDER}" stroke-width="2"/>
      <!-- Car for scale ~5m (100px = 5m -> 20px/m) -->
      <rect x="110" y="150" width="100" height="42" rx="12" fill="{SKY}"/>
      <text x="160" y="178" fill="#0D0C0B" font-size="16" font-weight="900" text-anchor="middle">차 ≈ 5m</text>
      <!-- 8m dash = 160px, 12m gap = 240px, next 8m dash = 160px -->
      <rect x="110" y="218" width="160" height="18" rx="4" fill="{TXT}"/>
      <rect x="510" y="218" width="160" height="18" rx="4" fill="{TXT}"/>
      <line x1="110" y1="306" x2="270" y2="306" stroke="{EM}" stroke-width="4"/>
      <text x="190" y="338" fill="{EM}" font-size="24" font-weight="900" text-anchor="middle">점선 8m</text>
      <line x1="270" y1="306" x2="510" y2="306" stroke="{AMB}" stroke-width="4" stroke-dasharray="6 4"/>
      <text x="390" y="338" fill="{AMB}" font-size="24" font-weight="900" text-anchor="middle">빈 공간 12m</text>
      <text x="590" y="338" fill="{SUB}" font-size="21" font-weight="700" text-anchor="middle">1주기 = 20m</text>''')

    # 13. Q070: Olympic 5 rings
    add('Q070', '오륜기 5색 + 흰 바탕의 상징 (1913년)', '당시 전 세계 국기에 최소 한 색 이상 포함되도록 선정', '오륜기 다섯 고리', f'''
      <rect x="130" y="102" width="540" height="240" rx="18" fill="#FAF7F2"/>
      <g fill="none" stroke-width="18">
        <circle cx="270" cy="196" r="56" stroke="#0085C7"/>
        <circle cx="400" cy="196" r="56" stroke="#171614"/>
        <circle cx="530" cy="196" r="56" stroke="#DF0024"/>
        <circle cx="335" cy="252" r="56" stroke="#F4C300"/>
        <circle cx="465" cy="252" r="56" stroke="#009F3D"/>
      </g>
      <text x="400" y="370" fill="{SUB}" font-size="19" font-weight="700" text-anchor="middle">파랑 · 노랑 · 검정 · 초록 · 빨강 + 흰 바탕</text>''')

    # 14. Q085: Camel hump = fat tissue
    add('Q085', '낙타 등 위 혹의 실제 성분', '물이 아니라 에너지원인 지방 조직이 농축된 구조', '낙타 혹 단면', f'''
      <rect x="90" y="116" width="280" height="220" rx="20" fill="{SURF2}" stroke="{ROSE}" stroke-width="3"/>
      <text x="230" y="176" fill="{ROSE}" font-size="28" font-weight="900" text-anchor="middle">흔한 오해 ✕</text>
      <text x="230" y="232" fill="{TXT}" font-size="36" font-weight="900" text-anchor="middle">💧 물탱크</text>
      <text x="230" y="290" fill="{SUB}" font-size="19" text-anchor="middle">액체 물이 차 있지 않다</text>
      <rect x="430" y="116" width="280" height="220" rx="20" fill="{SURF2}" stroke="{EM}" stroke-width="3"/>
      <text x="570" y="176" fill="{EM}" font-size="28" font-weight="900" text-anchor="middle">실제 사실 ✓</text>
      <text x="570" y="232" fill="{AMB}" font-size="36" font-weight="900" text-anchor="middle">지방 조직</text>
      <text x="570" y="290" fill="{SUB}" font-size="19" text-anchor="middle">등에 모아 체열 방출 유리</text>''')

    # 15. Q086: Human bones 206 -> Hands 54
    add('Q086', '성인 인체 뼈 206개의 위치별 분포', '양손(54개)과 양발(52개)만으로 전체 절반 이상!', '인체 뼈 분포 막대', f'''
      {''.join(f'<text x="225" y="{y+26}" fill="{TXT}" font-size="22" font-weight="800" text-anchor="end">{lbl}</text><rect x="245" y="{y}" width="{w}" height="38" rx="8" fill="{c}"/><text x="{258+w}" y="{y+27}" fill="{c}" font-size="22" font-weight="900">{val}</text>' for y,lbl,w,val,c in [(122,'양손 (한 손 27개)',340,'54개 (26%)',EM),(182,'양발 (한 발 26개)',328,'52개 (25%)',SKY),(242,'척추·갈비·흉골',316,'51개 (25%)',AMB),(302,'머리·팔다리 등 기타',308,'49개 (24%)',MUTED)])}''')

    # 16. Q106: Golf ball dimples turbulence
    add('Q106', '골프공 딤플(홈)이 비거리를 늘리는 원리', '얇은 난류층이 뒤쪽 저압 소용돌이(항력)를 축소', '골프공 딤플 공기흐름', f'''
      <text x="210" y="114" fill="{ROSE}" font-size="22" font-weight="800" text-anchor="middle">매끈한 공 (큰 소용돌이)</text>
      <circle cx="150" cy="222" r="56" fill="{SURF2}" stroke="{ROSE}" stroke-width="4"/>
      <path d="M90 176 Q170 150 320 144 M90 268 Q170 294 320 300" fill="none" stroke="{SKY}" stroke-width="3.5"/>
      <ellipse cx="268" cy="222" rx="54" ry="62" fill="{ROSE}" fill-opacity="0.24" stroke="{ROSE}" stroke-width="2" stroke-dasharray="6 4"/>
      <text x="268" y="229" fill="{ROSE}" font-size="19" font-weight="800" text-anchor="middle">큰 항력</text>
      <text x="585" y="114" fill="{EM}" font-size="22" font-weight="800" text-anchor="middle">딤플 공 (작은 소용돌이)</text>
      <circle cx="530" cy="222" r="56" fill="{SURF2}" stroke="{EM}" stroke-width="4" stroke-dasharray="8 4"/>
      <path d="M470 176 Q560 156 700 184 M470 268 Q560 288 700 260" fill="none" stroke="{EM}" stroke-width="3.5"/>
      <ellipse cx="628" cy="222" rx="34" ry="36" fill="{EM}" fill-opacity="0.24" stroke="{EM}" stroke-width="2" stroke-dasharray="6 4"/>
      <text x="628" y="229" fill="{EM}" font-size="18" font-weight="800" text-anchor="middle">저항↓</text>
      <text x="400" y="348" fill="{SUB}" font-size="20" font-weight="700" text-anchor="middle">비거리 최대 약 2배 차이 발생</text>''')

    # 17. Q114: Rule of 72
    add('Q114', '복리 투자 72의 법칙 수학적 유래', 'ln(2)×100 ≈ 69.3을 약수가 많은 72로 보정', '72의 법칙 계산', f'''
      <rect x="65" y="122" width="300" height="210" rx="18" fill="{SURF2}" stroke="{SKY}" stroke-width="2.5"/>
      <text x="215" y="172" fill="{SKY}" font-size="22" font-weight="800" text-anchor="middle">정확한 수식</text>
      <text x="215" y="228" fill="{TXT}" font-size="30" font-weight="900" text-anchor="middle">ln(2) × 100</text>
      <text x="215" y="280" fill="{AMB}" font-size="34" font-weight="900" text-anchor="middle">≈ 69.3</text>
      <text x="400" y="236" fill="{ACC}" font-size="40" font-weight="900" text-anchor="middle">→</text>
      <rect x="435" y="122" width="300" height="210" rx="18" fill="{SURF2}" stroke="{EM}" stroke-width="2.5"/>
      <text x="585" y="172" fill="{EM}" font-size="22" font-weight="800" text-anchor="middle">암산 편의 보정</text>
      <text x="585" y="238" fill="{EM}" font-size="48" font-weight="900" text-anchor="middle">72</text>
      <text x="585" y="290" fill="{SUB}" font-size="18" text-anchor="middle">약수 12개 (2·3·4·6·8·9·12...)</text>''')

    # 18. Q118: Longitude illusion NY vs Santiago
    add('Q118', '세계지도 경도 착시: 뉴욕 vs 산티아고', '남미는 생각보다 훨씬 동쪽에 위치 (산티아고 70°W)', '뉴욕 산티아고 경도선', f'''
      <line x1="360" y1="96" x2="360" y2="360" stroke="{ROSE}" stroke-width="3" stroke-dasharray="7 5"/>
      <line x1="450" y1="96" x2="450" y2="360" stroke="{EM}" stroke-width="3" stroke-dasharray="7 5"/>
      <circle cx="360" cy="148" r="14" fill="{SKY}"/>
      <text x="336" y="155" fill="{SKY}" font-size="22" font-weight="800" text-anchor="end">뉴욕 (서경 74°)</text>
      <circle cx="450" cy="306" r="14" fill="{EM}"/>
      <text x="476" y="313" fill="{EM}" font-size="22" font-weight="800">산티아고 (서경 70°)</text>
      <path d="M360 228 L450 228" stroke="{AMB}" stroke-width="4"/>
      <polygon points="450,228 434,219 434,237" fill="{AMB}"/>
      <text x="405" y="214" fill="{AMB}" font-size="18" font-weight="800" text-anchor="middle">동쪽으로 4°!</text>
      <text x="150" y="306" fill="{MUTED}" font-size="20" font-weight="700" text-anchor="middle">서쪽 (태평양)</text>
      <text x="670" y="155" fill="{MUTED}" font-size="20" font-weight="700" text-anchor="middle">동쪽 (대서양)</text>''')

    # 19. Q119: Monty Hall probability
    add('Q119', '몬티 홀 문제: 바꾸면 승률이 2배가 되는 이유', '첫 선택 정답 1/3 vs 나머지 두 문 합산 2/3', '몬티 홀 확률 도해', f'''
      <g transform="translate(90,118)">
        <rect x="0" y="0" width="160" height="200" rx="14" fill="{SURF2}" stroke="{AMB}" stroke-width="4"/>
        <text x="80" y="64" fill="{AMB}" font-size="22" font-weight="800" text-anchor="middle">내 선택 (1번)</text>
        <text x="80" y="128" fill="{TXT}" font-size="40" font-weight="900" text-anchor="middle">1 / 3</text>
        <text x="80" y="170" fill="{SUB}" font-size="17" text-anchor="middle">유지 시 승률</text>
      </g>
      <g transform="translate(310,104)">
        <rect x="0" y="0" width="400" height="228" rx="18" fill="{EM}" fill-opacity="0.14" stroke="{EM}" stroke-width="4" stroke-dasharray="10 6"/>
        <rect x="24" y="24" width="158" height="148" rx="12" fill="{SURF2}" stroke="{EM}" stroke-width="3"/>
        <text x="103" y="88" fill="{EM}" font-size="22" font-weight="800" text-anchor="middle">2번 문</text>
        <text x="103" y="132" fill="{EM}" font-size="30" font-weight="900" text-anchor="middle">2 / 3</text>
        <rect x="218" y="24" width="158" height="148" rx="12" fill="{BG}" stroke="{MUTED}" stroke-width="2" opacity="0.55"/>
        <text x="297" y="88" fill="{MUTED}" font-size="22" font-weight="800" text-anchor="middle">3번 문 (열림)</text>
        <text x="297" y="130" fill="{ROSE}" font-size="28" font-weight="800" text-anchor="middle">🐐 염소</text>
        <text x="200" y="206" fill="{EM}" font-size="22" font-weight="900" text-anchor="middle">바꾸면 나머지 2/3 확률을 독식!</text>
      </g>''')

    # 20. Q120: Lightning and thunder 3 seconds ~ 1km
    add('Q120', '번개와 천둥 3초 시차 = 약 1km 거리', '빛은 즉시 도달, 소리는 1초에 약 340m 이동', '천둥 번개 거리 계산', f'''
      <text x="115" y="232" fill="{AMB}" font-size="68" text-anchor="middle">⚡</text>
      <text x="685" y="232" fill="{SKY}" font-size="56" text-anchor="middle">👂</text>
      <line x1="175" y1="168" x2="625" y2="168" stroke="{AMB}" stroke-width="5"/>
      <text x="400" y="150" fill="{AMB}" font-size="22" font-weight="800" text-anchor="middle">빛 (초속 30만 km) → 거의 0초 도달</text>
      <path d="M175 268 Q220 242 265 268 T355 268 T445 268 T535 268 T625 268" fill="none" stroke="{SKY}" stroke-width="5"/>
      <text x="400" y="314" fill="{SKY}" font-size="23" font-weight="800" text-anchor="middle">소리 (초속 340m) × 3초 = 1,020m ≈ 1km</text>''')

    # 21. Q121: Water freezes expands ~9%
    add('Q121', '물이 얼음으로 얼면 부피가 약 9% 증가', '육각형 빈 공간(결정 구조) 때문에 밀도 감소·부피 팽창', '물 얼음 부피 비교', f'''
      <rect x="120" y="148" width="180" height="190" rx="14" fill="{SKY}" fill-opacity="0.65" stroke="{TXT}" stroke-width="3"/>
      <text x="210" y="250" fill="#0D0C0B" font-size="28" font-weight="900" text-anchor="middle">물 100%</text>
      <text x="210" y="128" fill="{SKY}" font-size="22" font-weight="800" text-anchor="middle">액체 (조밀한 배열)</text>
      <text x="400" y="246" fill="{AMB}" font-size="44" font-weight="900" text-anchor="middle">→</text>
      <rect x="500" y="131" width="180" height="207" rx="14" fill="#A5F3FC" fill-opacity="0.65" stroke="{EM}" stroke-width="4"/>
      <rect x="500" y="131" width="180" height="17" rx="4" fill="{AMB}"/>
      <text x="590" y="246" fill="#0D0C0B" font-size="28" font-weight="900" text-anchor="middle">얼음 109%</text>
      <text x="590" y="114" fill="{EM}" font-size="22" font-weight="800" text-anchor="middle">고체 (+약 9% 팽창)</text>''')

    # 22. Q123: Rainbow is full circle
    add('Q123', '무지개의 실제 모양은 완전한 원(동그라미)', '지평선이 아래쪽을 가려 반원 아치처럼 보일 뿐', '무지개 원형 구조', f'''
      <g transform="translate(260,224)">
        <circle r="118" fill="none" stroke="{ROSE}" stroke-width="9"/>
        <circle r="108" fill="none" stroke="{AMB}" stroke-width="9"/>
        <circle r="98" fill="none" stroke="{EM}" stroke-width="9"/>
        <circle r="88" fill="none" stroke="{SKY}" stroke-width="9"/>
        <circle r="78" fill="none" stroke="{VIO}" stroke-width="9"/>
        <line x1="-155" y1="12" x2="155" y2="12" stroke="{TXT}" stroke-width="3" stroke-dasharray="8 5"/>
        <rect x="-155" y="12" width="310" height="122" fill="{BG}" fill-opacity="0.72"/>
        <text x="0" y="68" fill="{MUTED}" font-size="20" font-weight="800" text-anchor="middle">지평선 아래 가려진 부분</text>
        <text x="0" y="-128" fill="{TXT}" font-size="19" font-weight="800" text-anchor="middle">지상에서 보이는 아치</text>
      </g>
      <g transform="translate(470,152)">
        <text x="0" y="24" fill="{AMB}" font-size="24" font-weight="800">실제 = 360° 원형</text>
        <text x="0" y="68" fill="{SUB}" font-size="20">• 비행기 창문·높은 산에서</text>
        <text x="0" y="98" fill="{SUB}" font-size="20">  원형 무지개 관측 가능</text>
        <text x="0" y="142" fill="{EM}" font-size="20" font-weight="700">반사각: 약 40° ~ 42°</text>
      </g>''')

    # 23. Q124: Sunlight 8m 20s
    add('Q124', '태양빛이 지구까지 도달하는 시간 = 8분 20초', '약 1억 5,000만 km ÷ 초속 30만 km = 500초', '태양 지구 빛 도달시간', f'''
      <circle cx="135" cy="222" r="56" fill="{AMB}"/>
      <text x="135" y="230" fill="#0D0C0B" font-size="22" font-weight="900" text-anchor="middle">태양</text>
      <circle cx="665" cy="222" r="34" fill="{SKY}"/>
      <text x="665" y="229" fill="#0D0C0B" font-size="18" font-weight="900" text-anchor="middle">지구</text>
      <line x1="205" y1="222" x2="615" y2="222" stroke="{AMB}" stroke-width="6" stroke-dasharray="12 8"/>
      <polygon points="622,222 602,211 602,233" fill="{AMB}"/>
      <text x="410" y="182" fill="{TXT}" font-size="24" font-weight="800" text-anchor="middle">거리 약 1억 5,000만 km (1 AU)</text>
      <text x="410" y="276" fill="{EM}" font-size="30" font-weight="900" text-anchor="middle">500초 = 8분 20초</text>''')

    # 24. Q125: Air composition
    add('Q125', '지구 대기(건조 공기)의 실제 구성 비율', '산소는 21%뿐, 가장 많은 기체는 질소(78%)', '공기 성분 막대 그래프', f'''
      <rect x="80" y="150" width="500" height="72" rx="10" fill="{SKY}"/>
      <rect x="584" y="150" width="134" height="72" rx="10" fill="{EM}"/>
      <rect x="722" y="150" width="14" height="72" rx="4" fill="{AMB}"/>
      <text x="330" y="195" fill="#0D0C0B" font-size="30" font-weight="900" text-anchor="middle">질소 (N₂) · 78%</text>
      <text x="651" y="195" fill="#0D0C0B" font-size="23" font-weight="900" text-anchor="middle">산소 21%</text>
      <text x="330" y="276" fill="{SKY}" font-size="22" font-weight="700" text-anchor="middle">생물 단백질·DNA의 필수 원소</text>
      <text x="651" y="276" fill="{EM}" font-size="20" font-weight="700" text-anchor="middle">호흡·연소</text>
      <text x="729" y="252" fill="{AMB}" font-size="16" font-weight="800" text-anchor="end">아르곤·CO₂ 등 1%</text>''')

    # 25. Q128: Mariana Trench vs Everest
    add('Q128', '마리아나 해구(10.9km) vs 에베레스트(8.8km)', '최고봉을 통째로 넣어도 위로 2km 넘게 물이 남음', '해구 vs 에베레스트 비교', f'''
      <rect x="110" y="112" width="580" height="236" rx="12" fill="{SKY}" fill-opacity="0.22" stroke="{SKY}" stroke-width="2.5"/>
      <line x1="110" y1="112" x2="690" y2="112" stroke="{SKY}" stroke-width="5"/>
      <text x="128" y="138" fill="{SKY}" font-size="18" font-weight="800">해수면 0m</text>
      <!-- Everest submerged from trench bottom (y=348) up ~190px -->
      <polygon points="180,348 310,158 440,348" fill="{ACC}" fill-opacity="0.85"/>
      <text x="310" y="280" fill="{TXT}" font-size="22" font-weight="900" text-anchor="middle">에베레스트</text>
      <text x="310" y="308" fill="{TXT}" font-size="20" font-weight="700" text-anchor="middle">8,849m</text>
      <!-- Remaining water > 2km -->
      <line x1="485" y1="112" x2="485" y2="158" stroke="{AMB}" stroke-width="5"/>
      <text x="502" y="142" fill="{AMB}" font-size="22" font-weight="900">+2km 이상 남음!</text>
      <text x="580" y="302" fill="{EM}" font-size="21" font-weight="900" text-anchor="middle">챌린저 해연</text>
      <text x="580" y="328" fill="{EM}" font-size="19" font-weight="700" text-anchor="middle">약 10,900m</text>''')

    # 26. Q129: Speed of sound in media
    add('Q129', '매질별 음파(소리) 전달 속도 비교', '입자가 촘촘히 붙은 고체(강철)일수록 가장 빠름', '음파 속도 막대 비교', f'''
      {''.join(f'<text x="200" y="{y+30}" fill="{TXT}" font-size="23" font-weight="800" text-anchor="end">{lbl}</text><rect x="220" y="{y}" width="{w}" height="44" rx="10" fill="{c}"/><text x="{236+w}" y="{y+30}" fill="{c}" font-size="23" font-weight="900">{val}</text>' for y,lbl,w,val,c in [(128,'공기 (기체)',42,'≈ 343 m/s',SKY),(206,'물 (액체)',140,'≈ 1,480 m/s',AMB),(284,'강철 (고체)',370,'≈ 5,960 m/s',EM)])}''')

    # 27. Q130: Sunset Rayleigh scattering
    add('Q130', '저녁 노을이 붉게 보이는 이유 (레일리 산란)', '대기층을 길게 통과하며 짧은 파란빛은 모두 흩어짐', '노을 빛 산란 도해', f'''
      <circle cx="110" cy="230" r="46" fill="{AMB}"/>
      <text x="110" y="238" fill="#0D0C0B" font-size="20" font-weight="900" text-anchor="middle">태양</text>
      <rect x="210" y="122" width="380" height="216" rx="18" fill="{SKY}" fill-opacity="0.14" stroke="{SKY}" stroke-width="2" stroke-dasharray="8 6"/>
      <text x="400" y="152" fill="{SKY}" font-size="19" font-weight="800" text-anchor="middle">두꺼운 대기층 (긴 이동 경로)</text>
      <path d="M160 220 L310 198 L290 162 M310 198 L360 264 M310 198 L390 176" fill="none" stroke="{SKY}" stroke-width="4" stroke-dasharray="5 4"/>
      <text x="330" y="294" fill="{SKY}" font-size="18" font-weight="700" text-anchor="middle">파란빛: 사방으로 산란</text>
      <line x1="160" y1="234" x2="640" y2="234" stroke="{ROSE}" stroke-width="7"/>
      <polygon points="650,234 630,222 630,246" fill="{ROSE}"/>
      <text x="698" y="242" fill="{ROSE}" font-size="24" font-weight="900" text-anchor="middle">붉은빛</text>''')

    # 28. Q132: Celsius = Fahrenheit at -40
    add('Q132', '섭씨(℃)와 화씨(℉)가 같아지는 교차점', 'F = 1.8C + 32 와 F = C 의 해는 정확히 -40°', '섭씨 화씨 그래프', f'''
      <line x1="160" y1="224" x2="680" y2="224" stroke="{MUTED}" stroke-width="2"/>
      <line x1="420" y1="98" x2="420" y2="352" stroke="{MUTED}" stroke-width="2"/>
      <line x1="200" y1="340" x2="640" y2="108" stroke="{SKY}" stroke-width="4"/>
      <line x1="260" y1="348" x2="540" y2="102" stroke="{ACC}" stroke-width="4"/>
      <circle cx="310" cy="282" r="14" fill="{AMB}" stroke="{BG}" stroke-width="3"/>
      <line x1="310" y1="282" x2="310" y2="224" stroke="{AMB}" stroke-width="2.5" stroke-dasharray="5 4"/>
      <text x="310" y="214" fill="{AMB}" font-size="22" font-weight="900" text-anchor="middle">-40°</text>
      <text x="330" y="314" fill="{AMB}" font-size="24" font-weight="900">(-40℃ = -40℉)</text>
      <text x="635" y="132" fill="{SKY}" font-size="19" font-weight="800" text-anchor="end">y = C (섭씨)</text>
      <text x="530" y="116" fill="{ACC}" font-size="19" font-weight="800" text-anchor="end">F = 1.8C + 32</text>''')

    # 29. Q137: Egypt timeline (Cleopatra closer to moon landing)
    add('Q137', '클레오파트라의 시간적 위치 (실제 타임라인)', '대피라미드보다 인류 달 착륙에 약 500년 더 가까움', '이집트 역사 타임라인', f'''
      <line x1="80" y1="230" x2="720" y2="230" stroke="{MUTED}" stroke-width="6" stroke-linecap="round"/>
      <line x1="120" y1="230" x2="430" y2="230" stroke="{ROSE}" stroke-width="8"/>
      <line x1="430" y1="230" x2="680" y2="230" stroke="{EM}" stroke-width="8"/>
      <circle cx="120" cy="230" r="13" fill="{AMB}"/><text x="120" y="186" fill="{AMB}" font-size="20" font-weight="900" text-anchor="middle">대피라미드</text><text x="120" y="210" fill="{SUB}" font-size="17" text-anchor="middle">BC 2560</text>
      <circle cx="430" cy="230" r="15" fill="{TXT}"/><text x="430" y="180" fill="{TXT}" font-size="22" font-weight="900" text-anchor="middle">클레오파트라</text><text x="430" y="206" fill="{SUB}" font-size="17" text-anchor="middle">BC 30</text>
      <circle cx="680" cy="230" r="13" fill="{SKY}"/><text x="680" y="186" fill="{SKY}" font-size="20" font-weight="900" text-anchor="middle">달 착륙</text><text x="680" y="210" fill="{SUB}" font-size="17" text-anchor="middle">AD 1969</text>
      <text x="275" y="280" fill="{ROSE}" font-size="24" font-weight="900" text-anchor="middle">약 2,530년</text>
      <text x="555" y="280" fill="{EM}" font-size="24" font-weight="900" text-anchor="middle">약 1,999년 ✓</text>''')

    # 30. Q142: Nepal non-rectangular flag
    add('Q142', '유엔 회원국 중 유일한 비사각형 국기 (네팔)', '두 개의 붉은 삼각형이 히말라야 산맥과 두 종교 상징', '네팔 국기 기하학', f'''
      <g transform="translate(260,96)">
        <polygon points="0,0 190,120 75,120 220,256 0,256" fill="#DC143C" stroke="#003893" stroke-width="10" stroke-linejoin="miter"/>
        <circle cx="60" cy="86" r="18" fill="#FFFFFF"/>
        <circle cx="60" cy="78" r="15" fill="#DC143C"/>
        <circle cx="66" cy="202" r="24" fill="#FFFFFF"/>
      </g>
      <g transform="translate(520,152)">
        <text x="0" y="24" fill="{TXT}" font-size="23" font-weight="900">네팔 국기 특징</text>
        <text x="0" y="66" fill="{SUB}" font-size="19">• 유일한 오각형/이중삼각</text>
        <text x="0" y="100" fill="{SUB}" font-size="19">• 위: 달 / 아래: 태양</text>
        <text x="0" y="134" fill="{SUB}" font-size="19">• 스위스·바티칸은 정사각</text>
      </g>''')

    # 31. Q149: Korea expressway numbering
    add('Q149', '대한민국 고속도로 노선 번호 규칙', '남북 방향 = 홀수(1번 경부), 동서 방향 = 짝수(10번 남해)', '고속도로 홀짝 방향', f'''
      <g transform="translate(100,116)">
        <rect width="270" height="224" rx="18" fill="{SURF2}" stroke="{SKY}" stroke-width="3"/>
        <line x1="135" y1="36" x2="135" y2="152" stroke="{SKY}" stroke-width="8"/>
        <polygon points="135,20 121,44 149,44" fill="{SKY}"/>
        <polygon points="135,166 121,142 149,142" fill="{SKY}"/>
        <text x="135" y="198" fill="{SKY}" font-size="26" font-weight="900" text-anchor="middle">홀수 = 남북 축</text>
        <text x="135" y="218" fill="{SUB}" font-size="16" text-anchor="middle">1번 경부 · 15번 서해안</text>
      </g>
      <g transform="translate(430,116)">
        <rect width="270" height="224" rx="18" fill="{SURF2}" stroke="{EM}" stroke-width="3"/>
        <line x1="56" y1="96" x2="214" y2="96" stroke="{EM}" stroke-width="8"/>
        <polygon points="40,96 64,82 64,110" fill="{EM}"/>
        <polygon points="230,96 206,82 206,110" fill="{EM}"/>
        <text x="135" y="198" fill="{EM}" font-size="26" font-weight="900" text-anchor="middle">짝수 = 동서 축</text>
        <text x="135" y="218" fill="{SUB}" font-size="16" text-anchor="middle">10번 남해 · 50번 영동</text>
      </g>''')

    # 32. Q152: Taegeukgi 4 trigrams
    add('Q152', '태극기 4괘(건·곤·감·리)의 위치와 상징', '좌상 건(☰·하늘), 우하 곤(☷·땅), 우상 감(☵·물), 좌하 리(☲·불)', '태극기 4괘 배치', f'''
      <rect x="200" y="98" width="400" height="260" rx="12" fill="#FAF7F2"/>
      <circle cx="400" cy="228" r="56" fill="#CD2E3A"/>
      <path d="M344 228 A56 56 0 0 0 456 228 A28 28 0 0 1 400 228 A28 28 0 0 0 344 228 Z" fill="#0047A0"/>
      <text x="275" y="148" fill="#171614" font-size="38" font-weight="900" text-anchor="middle">☰</text>
      <text x="115" y="152" fill="{EM}" font-size="22" font-weight="900" text-anchor="middle">건(하늘)</text>
      <text x="525" y="148" fill="#171614" font-size="38" font-weight="900" text-anchor="middle">☵</text>
      <text x="685" y="152" fill="{SKY}" font-size="22" font-weight="900" text-anchor="middle">감(물)</text>
      <text x="275" y="326" fill="#171614" font-size="38" font-weight="900" text-anchor="middle">☲</text>
      <text x="115" y="320" fill="{ROSE}" font-size="22" font-weight="900" text-anchor="middle">리(불)</text>
      <text x="525" y="326" fill="#171614" font-size="38" font-weight="900" text-anchor="middle">☷</text>
      <text x="685" y="320" fill="{AMB}" font-size="22" font-weight="900" text-anchor="middle">곤(땅)</text>''')

    # 33. Q158: Giraffe vs Human 7 cervical vertebrae
    add('Q158', '사람과 기린의 목뼈 개수는 똑같이 7개!', '포유류 대부분은 목 길이와 무관하게 경추 7개 유지', '기린 사람 목뼈 비교', f'''
      <g transform="translate(175,112)">
        <text x="60" y="16" fill="{SKY}" font-size="23" font-weight="900" text-anchor="middle">사람 (목뼈 7개)</text>
        {''.join(f'<rect x="42" y="{120 + i*22}" width="36" height="16" rx="6" fill="{SKY}"/>' for i in range(7))}
        <text x="60" y="308" fill="{SUB}" font-size="18" text-anchor="middle">작고 짧은 뼈</text>
      </g>
      <text x="400" y="232" fill="{AMB}" font-size="38" font-weight="900" text-anchor="middle">=</text>
      <g transform="translate(500,112)">
        <text x="60" y="16" fill="{EM}" font-size="23" font-weight="900" text-anchor="middle">기린 (목뼈 7개)</text>
        {''.join(f'<rect x="34" y="{36 + i*34}" width="52" height="28" rx="8" fill="{EM}"/>' for i in range(7))}
        <text x="60" y="308" fill="{SUB}" font-size="18" text-anchor="middle">한 개가 최대 25cm!</text>
      </g>''')

    # 34. Q172: Tire sidewall code 205/55 R 17
    add('Q172', '타이어 옆면 숫자 암호 해독 (205/55 R 17)', '단면폭 205mm · 편평비 55% · 래디얼(R) · 휠 지름 17인치', '타이어 규격 해독', f'''
      <rect x="75" y="132" width="650" height="106" rx="22" fill="{SURF2}" stroke="{BORDER}" stroke-width="3"/>
      <text x="200" y="200" fill="{SKY}" font-size="48" font-weight="900" text-anchor="middle">205</text>
      <text x="285" y="200" fill="{MUTED}" font-size="44" text-anchor="middle">/</text>
      <text x="365" y="200" fill="{AMB}" font-size="48" font-weight="900" text-anchor="middle">55</text>
      <text x="480" y="200" fill="{VIO}" font-size="48" font-weight="900" text-anchor="middle">R</text>
      <text x="600" y="200" fill="{EM}" font-size="48" font-weight="900" text-anchor="middle">17</text>
      <text x="200" y="286" fill="{SKY}" font-size="21" font-weight="800" text-anchor="middle">단면폭 (mm)</text>
      <text x="365" y="286" fill="{AMB}" font-size="21" font-weight="800" text-anchor="middle">편평비 (%)</text>
      <text x="480" y="286" fill="{VIO}" font-size="21" font-weight="800" text-anchor="middle">래디얼 구조</text>
      <text x="600" y="286" fill="{EM}" font-size="22" font-weight="900" text-anchor="middle">휠 지름 (인치) ✓</text>''')

    # 35. Q184: Prism dispersion
    add('Q184', '프리즘 통과 시 빛의 굴절 순서', '파장이 긴 빨간빛은 덜 꺾이고, 짧은 보라빛은 가장 많이 꺾임', '프리즘 굴절 도해', f'''
      <line x1="70" y1="242" x2="310" y2="218" stroke="{TXT}" stroke-width="8"/>
      <text x="155" y="204" fill="{TXT}" font-size="21" font-weight="800" text-anchor="middle">백색광</text>
      <polygon points="385,108 265,332 505,332" fill="{SURF2}" fill-opacity="0.7" stroke="{TXT}" stroke-width="4"/>
      <line x1="310" y1="218" x2="435" y2="205" stroke="{ROSE}" stroke-width="4"/>
      <line x1="310" y1="218" x2="452" y2="236" stroke="{EM}" stroke-width="4"/>
      <line x1="310" y1="218" x2="468" y2="266" stroke="{VIO}" stroke-width="4"/>
      <line x1="435" y1="205" x2="670" y2="175" stroke="{ROSE}" stroke-width="6"/>
      <line x1="452" y1="236" x2="670" y2="245" stroke="{EM}" stroke-width="6"/>
      <line x1="468" y1="266" x2="670" y2="318" stroke="{VIO}" stroke-width="6"/>
      <text x="685" y="182" fill="{ROSE}" font-size="22" font-weight="800">빨강 (최소)</text>
      <text x="685" y="252" fill="{EM}" font-size="20" font-weight="700">초록</text>
      <text x="685" y="325" fill="{VIO}" font-size="23" font-weight="900">보라 (최대) ✓</text>''')

    # 36. Q253: Ring of Fire schematic
    add('Q253', '환태평양 조산대 · 불의 고리 (Ring of Fire)', '지구 지진 약 90%, 활화산 약 75%가 태평양 가장자리에 집중', '불의 고리 모식도', f'''
      <ellipse cx="400" cy="240" rx="220" ry="118" fill="{SKY}" fill-opacity="0.16" stroke="{SKY}" stroke-width="2.5"/>
      <path d="M225 320 Q150 220 245 140 Q400 84 555 140 Q650 220 575 320" fill="none" stroke="{ACC}" stroke-width="10" stroke-linecap="round" stroke-dasharray="14 8"/>
      <text x="400" y="252" fill="{SKY}" font-size="38" font-weight="900" text-anchor="middle">태평양</text>
      <text x="200" y="346" fill="{TXT}" font-size="18" font-weight="700" text-anchor="middle">뉴질랜드·인니</text>
      <text x="160" y="206" fill="{TXT}" font-size="18" font-weight="700" text-anchor="middle">일본·필리핀</text>
      <text x="400" y="114" fill="{AMB}" font-size="19" font-weight="800" text-anchor="middle">알래스카</text>
      <text x="645" y="206" fill="{TXT}" font-size="18" font-weight="700" text-anchor="middle">미국 서부</text>
      <text x="600" y="346" fill="{TXT}" font-size="18" font-weight="700" text-anchor="middle">칠레·안데스</text>''')

    os.makedirs(OUT_DIR, exist_ok=True)
    for qid, content in svgs.items():
        # Validate XML well-formedness!
        ET.fromstring(content)
        out_p = os.path.join(OUT_DIR, f'{qid}.svg')
        with open(out_p, 'w', encoding='utf-8') as f:
            f.write(content)
        sz = os.path.getsize(out_p)
        assert sz < 15360, f'{qid}.svg exceeds 15KB ({sz})'

    with open(META_PATH, 'w', encoding='utf-8') as mf:
        json.dump(meta, mf, ensure_ascii=False, indent=1)

    print(f'[SVG OK] Generated & XML-validated {len(svgs)} SVGs -> assets/exp/ and data/exp_images.json')


if __name__ == '__main__':
    make_all()
