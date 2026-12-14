# CLAUDE.md

이 레포에서 Three.js로 3D 모델·애니메이션을 만들거나 고칠 때는
[`docs/threejs-optimization-guide.md`](docs/threejs-optimization-guide.md)를 먼저 읽고 그 규칙(특히 1장 예산, 11장 작업 규칙)을 따른다.

- 분할 수·재질·합치기는 **`src/three/quality.js`의 프리셋만** 사용한다. 모델 파일에 분할 숫자를 직접 쓰지 않는다.
- 모델 생성 함수 기본값은 `DEFAULT_QUALITY` (= `PRESETS.game`: low · standard · merge). 쇼케이스 페이지·산책 위젯 모두 `PRESETS.game` 사용. `PRESETS.showcase`는 원본 비교용.
- 새 모델 파일 상단에는 지침서 2-1장의 품질 기준 주석 두 줄을 넣는다.
- 참고 구현: `src/santa/createSanta.js`, `src/santa/walk.js`
- 빌드: `npm run build` (페이지 + `dist/santa-walker.js`), 배포는 `main` 푸시 시 GitHub Pages
- 캐릭터 보관함은 cnation-3d 레포로 옮겨 갔다. 새 캐릭터와 지침서 최신본은 cnation-3d에서 관리한다.
