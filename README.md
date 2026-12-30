# 가뿐한몸 운동센터

[운영 사이트](https://gabunbody.com/) · [칼럼](https://gabunbody.com/columns/) · [어깨 운동 상담](https://gabunbody.com/columns/shoulder/) · [사이트맵](https://gabunbody.com/sitemap.xml) · [수집 기록](https://github.com/maegom/gappeun_body/actions/workflows/sync.yml)

## 센터에서 글 관리하기

평소에는 네이버 블로그와 유튜브에서만 글과 영상을 관리하면 됩니다. 홈페이지 관리자 로그인은 없습니다. 네이버는 전체 공개로 발행하고 검색 및 외부 보내기 허용 상태를 확인하세요. [네이버 발행 설정 안내](https://help.naver.com/service/5593/contents/15408?osType=COMMONOS)

- 공개 피드에 새로 보이는 항목은 홈페이지에 추가됩니다. 제목, 발췌, 분류, 태그와 대표 이미지도 동기화합니다. 상세 페이지의 블로그 전문은 네이버 모바일 원문을 직접 표시하므로 본문을 수정하면 다시 열 때 원문이 갱신됩니다. 네이버가 외부 표시를 제한하면 ‘새 창에서 읽기’를 사용하세요.
- 삭제·비공개 처리로 피드에서 빠진 글은 다음 정상 수집과 배포 후 홈, 목록, 상세 페이지, 관련 글, 사이트맵에서 제외됩니다. 검색 결과에서는 검색엔진이 다시 방문한 뒤 사라집니다. 공개 저장소 과거 이력과 원본 서비스의 사본까지 지워지는 것은 아닙니다.
- 피드는 최근 목록만 제공합니다. 새 글 때문에 피드 범위를 벗어난 오래된 글도 홈페이지에서 내려갑니다. 홈페이지는 전체 게시물을 영구 보관하는 용도로 사용하지 않습니다.

### 개발자가 순서와 분류를 별도로 지정할 때만

1. [게시물 목록](content/posts.json)에서 제목을 검색해 `id`를 복사합니다. 각 칼럼 주소의 마지막 부분도 같은 값입니다.
2. [편집 설정](content/overrides.json)에 해당 ID와 변경할 항목만 추가합니다. GitHub에서 연필 버튼으로 수정할 수 있습니다. 기존 항목은 보존합니다.
3. 변경을 main에 반영하면 Vercel이 다시 빌드합니다. [운영 목록](https://gabunbody.com/columns/)과 홈 상단 3개 카드에서 결과를 확인합니다.

예를 들어 아래 설정은 블로그 글을 맨 앞으로 올리고 영상 한 편을 숨깁니다. 실제 설정에는 이 예시가 적용되지 않았습니다.

```json
{
  "naver-224340827990": {
    "pin": 1,
    "category": "어깨 운동",
    "title": "오십견과 어깨 움직임",
    "summary": "일상에서 어깨 움직임이 불편할 때 자주 듣는 질문을 살펴봅니다."
  },
  "youtube-U9zAsgibFuY": { "hidden": true }
}
```

- `pin`의 작은 양의 정수가 먼저 표시됩니다. 같은 순위는 최신순입니다. 고정을 풀려면 `pin` 항목을 지웁니다.
- `hidden`은 홈, 목록, 관련 글, 상세 URL에서 제외합니다. 다시 보이려면 `false`로 바꿉니다. 빈칸으로 두지 마세요.
- `category`는 주제 필터에도 반영됩니다. `title`과 `summary`로 홈페이지용 문구를 따로 지정할 수 있습니다.
- `posts.json`은 수집기가 덮어씁니다. 편집 설정은 다음 수집에도 유지됩니다. 피드에 더 이상 없는 게시물은 고정해도 목록에서 내려갑니다.
- 공개 저장소입니다. 숨긴 글의 수집 데이터와 과거 커밋은 공개 상태입니다. 비공개 자료, 고객 연락처, 건강 기록, 비밀번호를 넣지 마세요. 원문 비공개나 삭제가 필요하면 원본 채널도 별도로 관리해야 합니다.

## 배포와 자동 수집

`main`에 연결된 Vercel이 `npm run build`를 실행하고 `dist/`의 정적 파일과 `api/youtube-feed.js` 함수를 제공합니다. 루트 `index.html`은 GitHub Pages 방문자를 대표 도메인으로 안내합니다. Vercel 기본 호스트는 [vercel.json](vercel.json)의 308 규칙으로 같은 경로의 대표 도메인에 연결됩니다.

- [설정](content/settings.json)에서 센터 정보, 블로그와 채널 ID, 상담·예약 URL을 관리합니다. 도메인을 이전할 때는 루트 `index.html`과 `vercel.json`도 함께 변경합니다.
- [GitHub Actions](.github/workflows/sync.yml)가 매시 17분에 공개 RSS와 Atom을 확인합니다. 예약 실행과 외부 피드 반영이 지연될 수 있습니다. 바로 갱신하려면 Actions → Sync columns → Run workflow → main을 선택합니다.
- [자동 수집 기록](https://github.com/maegom/gappeun_body/actions/workflows/sync.yml)에서 성공한 실행을 열고 Summary의 아래쪽 표를 보면 빌드한 사이트맵의 각 URL, 페이지 제목과 원문 태그를 확인할 수 있습니다. 실제 검색 노출은 구글 Search Console의 실적과 네이버 서치어드바이저의 노출/클릭 보고서에서 확인하세요.
- 피드가 제공하는 최근 항목만 표시합니다. 초기 수집량은 네이버 50건, 유튜브 15건입니다. 제목과 발췌, 발행일, 분류, ID, 태그와 네이버 썸네일 주소를 저장합니다. 전문은 복사하지 않습니다. 유튜브 썸네일은 영상 ID로 연결하며, 이미지가 없는 경우 센터 로고로 대체합니다. 영상 상세 페이지는 YouTube 플레이어와 직접 링크를 함께 제공합니다.
- 유튜브 채널과 업로드 목록 피드가 일시적으로 실패할 때 GitHub Actions는 서울 리전의 Vercel 함수에서 같은 공개 채널을 다시 확인합니다. 정상 응답은 30분간 캐시합니다. 임의 URL이나 다른 채널을 지정할 수 없습니다.
- 오류 또는 잘못된 응답이 오면 재시도하고 해당 출처의 마지막 정상 목록을 보존합니다. 다른 채널은 독립적으로 갱신됩니다. 동기화 성공 여부와 최근 발행일은 실행 요약에서 채널별로 확인합니다. 경고가 반복되면 원본 피드 상태를 확인합니다.
- 데이터에 변경이 있을 때만 테스트 및 빌드를 통과한 결과를 봇이 main에 커밋합니다. 브랜치 보호나 봇 쓰기 권한을 변경하면 자동 반영 경로도 검토하세요. 공개 저장소에 활동이 장기간 없으면 예약 작업이 중단될 수 있어 월 1회 실행 기록을 확인하는 편이 좋습니다. [GitHub 예약 실행 문서](https://docs.github.com/en/actions/reference/workflows-and-actions/events-that-trigger-workflows#schedule)

## 하단 링크와 오시는 길

- 인스타그램 계정은 [설정](content/settings.json)의 **instagram** 값을 바꾸면 하단 링크와 계정명이 함께 변경됩니다. 인스타그램은 자동 수집 대상에 포함되지 않습니다.
- 상단 메뉴, 모바일 메뉴, 하단 바로가기의 오시는 길은 [홈페이지 지도](https://gabunbody.com/#visit)로 연결됩니다. 카카오맵의 공식 약도는 [assets/kakao-map.html](assets/kakao-map.html)에서 관리합니다. 센터가 이전하면 카카오맵에서 장소를 검색하고 ‘약도 → 소스 생성하기’로 다시 발급한 컨테이너 ID, timestamp, key와 장소 링크를 교체하세요. [설정](content/settings.json)의 주소·좌표와 **kakaoMap**도 함께 바꿉니다.

## 개발 환경

Node.js 24 권장. 저장소 루트에서 실행합니다.

```sh
npm ci
npm test
npm run build
npm run preview
```

[미리보기](http://127.0.0.1:4173/)에서 확인합니다. 외부 피드 없이도 커밋된 자료로 빌드됩니다. 실제 피드를 갱신할 때만 `npm run sync` 후 다시 빌드합니다.

| 경로 | 역할 |
| --- | --- |
| `src/home.html`, `src/layout.html` | 홈페이지 본문, 공통 메뉴·하단 |
| `src/columns.html`, `src/shoulder.html` | 칼럼 모음과 자체 안내 페이지 |
| `scripts/site.mjs` | 검색 메타데이터, 구조화 데이터, 본문, 상세 URL, 사이트맵 생성 |
| `scripts/feeds.mjs`, `scripts/sync.mjs` | 피드 검증, 파싱, 중복 제거, 편집 적용 및 저장 |
| `assets/site.css`, `assets/filters.js` | 반응형 스타일과 목록 필터 |
| `tests/site.test.mjs` | 원본 검증, 숨김·고정, 문자열 처리, 내부 링크·검색 설정 테스트 |

## 검색용 페이지와 변경 알림

- [상담 안내](content/guides.json)에는 첫 방문, 어깨, 허리, 고관절, 학생 자세, 시니어 운동의 제목·설명·본문이 있습니다. 기존 어깨 본문은 [별도 템플릿](src/shoulder.html)에서 편집합니다. 피드에 글이 없어도 상담 안내 주소는 유지됩니다. [주제 연결 규칙](scripts/guides.mjs)에 따라 비슷한 글과 영상을 안내 페이지에서 볼 수 있습니다.
- [영상 소개문](content/video-intros.json)은 유튜브에서 주제 설명이 오지 않는 일부 영상에만 사용합니다. 원본에 설명을 추가하면 원본을 우선하고, 피드에서 영상을 내리면 별도 페이지도 사라집니다.
- [사이트맵](https://gabunbody.com/sitemap.xml)은 공개된 페이지의 대표 주소와 영상 재생 정보도 제공합니다. [RSS](https://gabunbody.com/rss.xml)는 공개 칼럼과 영상의 홈페이지 주소, 제목, 소개와 원본 발행일을 발행일 순으로 제공합니다. 발행일을 페이지 수정일로 사용하지 않습니다. 페이지 이동 경로와 지역 사업자 정보는 JSON-LD로 제공됩니다.
- [IndexNow 알림 기록](https://github.com/maegom/gappeun_body/actions/workflows/indexnow.yml)에서 Vercel의 운영 배포 성공에 이어 실행된 작업을 확인합니다. 마지막 알림 성공 시점과 비교해 추가·수정·삭제된 페이지를 [네이버 IndexNow](https://searchadvisor.naver.com/guide/indexnow-about)에 알립니다. 관련 카드만 바뀐 상세 페이지는 제외합니다. 미리보기와 GitHub Pages 이벤트는 건너뜁니다. 200은 접수 완료, 202는 소유 확인 중입니다. 색인 여부와 검색 순위는 각 검색 도구에서 별도로 확인하세요.
- 설정의 indexNowKey는 도메인 루트에 같은 이름의 txt 파일로 게시해야 하는 공개 확인값입니다. 비밀번호나 개인 API 키를 넣지 마세요. [네이버 확인 파일 안내](https://searchadvisor.naver.com/guide/indexnow-api-key)

## 검색과 운영 우선순위

1. **매장 정보 일치** — 네이버 플레이스와 Google 비즈니스 프로필의 대표 URL을 `https://gabunbody.com/`으로 맞춥니다. 주소, 전화, 실제 영업시간, 주차, 예약 링크를 월 1회 점검합니다. 가격과 운영시간은 확정하고 변경 담당자를 정한 뒤 홈페이지에 추가하세요. [Google 지역 검색 가이드](https://support.google.com/business/answer/7091?hl=ko)
2. **검색 도구 확인** — [네이버 서치어드바이저](https://searchadvisor.naver.com/console/board)와 [Google Search Console](https://search.google.com/search-console)에 제출하는 파일은 `https://gabunbody.com/sitemap.xml`입니다. 빌드가 루트의 네이버·구글 소유 확인 HTML 파일을 보존합니다. 홈페이지 주소 자체는 XML 사이트맵으로 제출하지 않습니다. [네이버 제출 안내](https://searchadvisor.naver.com/guide/request-feed) · [구글 제출 안내](https://developers.google.com/search/docs/crawling-indexing/sitemaps/build-sitemap?hl=ko)
3. **독자적인 글** — 홈·칼럼 목록·상담 안내 및 공개 글과 영상별 URL을 사이트맵에 넣습니다. 블로그는 제목·분류·발췌·태그, 영상은 제목·설명·재생 정보로 검색 대상이 됩니다. 네이버가 제공하는 외부 프레임 속 전문 전체가 홈페이지 텍스트로 검색된다는 보장은 없습니다. 센터 상담에서 반복되는 새로운 질문을 기록해 안내 글을 보완합니다. 지역명만 바꾼 글과 병원으로 오해할 수 있는 표현은 피합니다.
4. **예약 전 신뢰** — 센터와 코치의 실제 사진, 확인한 경력·자격, 수업 준비물, 취소·변경 방법을 보강합니다. 기존 ‘1만 건 이상’ 문구의 집계 근거도 확인합니다. 사례와 사진은 홈페이지 재게시 범위를 확인한 뒤 노출합니다.
5. **성과 확인** — 4주마다 브랜드 검색어와 지역·운동 관련 검색어를 나눠 노출·클릭과 방문 페이지를 비교합니다. 이어서 예약·톡톡·전화 버튼 클릭과 실제 신규 예약 수를 별도로 확인합니다. 현재 별도 추적 스크립트를 넣지 않았습니다. 방문자 분석을 붙일 때는 상담 내용과 개인 식별 정보가 수집되지 않도록 설계합니다.

## 관리자 계정 판단

개발자가 가끔 노출 순서와 분류를 정리하는 동안은 편집 설정 파일이면 충분합니다. 센터 직원이 수시로 직접 운영하거나 민감한 사례를 게시 전 검토해야 하면 편집 전용 관리자 화면을 권장합니다. 운영자에게 코드 저장소 전체 쓰기 권한을 부여하지 않고, 개인별 로그인과 편집 권한, 초안·승인·숨김, 미리보기, 작업 이력과 복구를 제공합니다. 이때 비공개 편집 데이터는 별도 저장소에서 관리하고, 승인된 내용만 배포합니다. 현재 별도 관리자 계정이나 로그인을 만들지 않았습니다.
