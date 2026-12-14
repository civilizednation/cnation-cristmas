# CLAUDE.md

이 레포에서 Three.js로 3D 모델·애니메이션을 만들거나 고칠 때는
[`docs/threejs-optimization-guide.md`](docs/threejs-optimization-guide.md)를 먼저 읽고 그 규칙(특히 1장 예산, 11장 작업 규칙)을 따른다.

- 모델 생성 함수 기본값: `detail: 'low'`, `material: 'standard'`, `merge: true`
- 참고 구현: `src/santa/createSanta.js`, `src/santa/walk.js`
- 원본과 최적화본 비교: `compare.html`
- 빌드: `npm run build` (페이지 + `dist/santa-walker.js`), 배포는 `main` 푸시 시 GitHub Pages
