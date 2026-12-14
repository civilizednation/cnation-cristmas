# Three.js 경량 3D 제작 지침서

코드로 만드는 3D 캐릭터·소품·맵을 **처음부터 가볍게** 만들기 위한 규칙입니다.
cnation-cristmas의 산타 실험에서 나온 결론을 기준으로 정리했습니다.

> **핵심 결론**
> 산타를 삼각형 96,308개 / 그리기 호출 45회 / 재질 11개에서
> **9,392개 / 6회 / 1개로 줄였는데(-90%)**, 실제 화면에서는 원본과 구분이 거의 안 됐다.
> 부드러운 느낌은 폴리곤 수가 아니라 **부드러운 법선 + 둥근 기본 도형 + 환경광 + 톤매핑**에서 나온다.
> 그러므로 처음부터 "낮음" 설정으로 만들고, 필요한 곳만 올린다.

비교 페이지: https://civilizednation.github.io/cnation-cristmas/compare.html
품질 기준 파일: **`src/three/quality.js`** (분할 수 프리셋 · PRESETS · 기본값, 숫자는 여기에만)
참고 구현: `src/santa/createSanta.js` (detail · material · merge 옵션)

### 품질 기준이 지켜지는 3단계 구조

| 위치 | 내용 | 역할 |
|---|---|---|
| `CLAUDE.md` | "Three.js 작업 시 이 지침서를 따른다" | AI가 세션 시작 때 자동으로 읽음 → **새 파일을 만들 때**도 적용 |
| `src/three/quality.js` | 분할 수 표(`DETAIL`), 프리셋(`PRESETS`), 기본값 | 모든 모델이 여기서만 값을 가져옴 → **기준이 한 곳에만** 있음 |
| 각 모델 파일 상단 주석 | "quality.js 프리셋만 사용, 숫자 직접 입력 금지" | 그 파일을 **고치는** 사람·AI가 바로 알 수 있음 |

다른 프로젝트에 적용할 때는 `quality.js`와 이 지침서를 복사하고 `CLAUDE.md`에 한 줄을 넣는다.

---

## 1. 예산 (모바일 웹 기준)

작업 전에 이 숫자를 넘지 않도록 설계합니다. 넘으면 이유를 적고 넘깁니다.

| 항목 | 캐릭터 1개 | 화면 전체 |
|---|---|---|
| 삼각형 | **3,000 ~ 10,000** (주인공 클로즈업만 최대 25,000) | **300,000 이하** |
| 그리기 호출 (draw call) | **움직이는 부위 수 이하** (보통 4~8) | **150 이하** |
| 재질 | **1개** (특수 효과가 있을 때만 +1) | 전체 10개 이하 권장 |
| 실시간 그림자 | 사용 안 함 (발밑 블롭 그림자) | 켜면 조명 1개, 맵 1024px |
| 픽셀 비율 | – | `min(devicePixelRatio, 2)`, 모바일 게임은 1.5 |
| 목표 프레임 | – | 중급 휴대폰에서 60fps, 최소 30fps |

참고 실측치 (산타 1명):

| 설정 | 삼각형 | 호출 | 재질 |
|---|---|---|---|
| `PRESETS.showcase` (high · physical · 합치기 X) | 96,308 | 45 | 11 |
| `PRESETS.hero` (medium · standard · 합치기) | 24,196 | 6 | 1 |
| **`PRESETS.game` (low · standard · 합치기) ← 기본값** | **9,392** | **6** | **1** |

산타 30명을 띄우면 화면 전체 삼각형이 원본은 약 578만 개, game 프리셋은 약 28만 개다.

---

## 2. 모델링 규칙

### 2-1. 분할 수는 `quality.js`에서만 가져온다 ("낮음"부터 시작)
모델 파일에 분할 숫자를 직접 쓰지 않습니다. `src/three/quality.js`의 표에서 가져옵니다.

```js
// src/three/quality.js
export const DETAIL = {
  high:   { sphere: [40, 28], lathe: 64, tubeRadial: 12, tubeRing: 96, sweep: [96, 36], curve: 12, bevel: 4 },
  medium: { sphere: [20, 14], lathe: 28, tubeRadial: 8,  tubeRing: 48, sweep: [40, 18], curve: 6,  bevel: 3 },
  low:    { sphere: [12, 9],  lathe: 16, tubeRadial: 6,  tubeRing: 28, sweep: [24, 12], curve: 4,  bevel: 2 },
};
export const PRESETS = {
  game:     { detail: 'low',    material: 'standard', merge: true  }, // 기본값: 게임·위젯·여러 개
  hero:     { detail: 'medium', material: 'standard', merge: true  }, // 화면을 크게 차지하는 캐릭터
  showcase: { detail: 'high',   material: 'physical', merge: false }, // 원본 비교용 · 꼭 필요한 클로즈업만
};
export const DEFAULT_QUALITY = PRESETS.game;
```

모델 파일은 이렇게 시작한다:

```js
// 품질 기준: 분할 수·재질·합치기는 src/three/quality.js의 프리셋만 사용한다 (숫자 직접 입력 금지).
// 기본값은 PRESETS.game (low · standard · merge). 예산과 규칙: docs/threejs-optimization-guide.md
import { DEFAULT_QUALITY, detailFor } from '../three/quality.js';

export function createGoblin({ detail = DEFAULT_QUALITY.detail, material = DEFAULT_QUALITY.material,
                               merge = DEFAULT_QUALITY.merge, shadows = false } = {}) {
  const d = detailFor(detail);
  const sphere = new THREE.SphereGeometry(1, ...d.sphere);
  // ...
}
// 사용: createGoblin()  /  createGoblin(PRESETS.hero)  /  createGoblin(PRESETS.showcase)
```

- 표에 없는 종류의 도형이 필요하면 **`quality.js`에 키를 추가**한다 (세 단계 모두 값 지정).
- 클로즈업 페이지도 먼저 `game`으로 만든다. 산타 쇼케이스 페이지도 비교 결과 차이가 없어서 `game`을 쓴다.
  `showcase`는 비교 기준이 필요하거나 실제로 차이가 보일 때만 쓴다.

- 구(Sphere) `12×9`도 법선이 부드러우면 둥글게 보인다. 각져 보이는 곳은 **윤곽(실루엣)**뿐이다.
- 실루엣이 크게 보이는 부위(모자 테두리, 머리 윤곽)만 한 단계 올린다.
- 눈 반짝임, 단추처럼 작은 부위는 더 낮춰도 된다 (`sphere: [8, 6]`).
- `flatShading`은 로우폴리 스타일을 원할 때만 쓴다. 부드러운 느낌을 원하면 끈다.

### 2-2. 기본 도형 조합으로 만든다
| 만들 것 | 쓸 도형 |
|---|---|
| 몸통, 병, 종 모양 | `LatheGeometry` (회전체) |
| 머리, 손, 발, 털 뭉치 | 단위 구 1개를 공유 + `scale` (타원체) |
| 벨트, 테두리, 링 | `TubeGeometry` (닫힌 곡선) |
| 수염, 납작한 장식 | `ExtrudeGeometry` + 베벨 |
| 휘어진 모자, 꼬리, 촉수 | 곡선을 따라 단면을 쓸어 만든 직접 생성 지오메트리 |

- 같은 모양은 **지오메트리 1개를 공유**한다 (구 하나를 수십 번 재사용).
- 겹치는 부분은 안쪽에 숨긴다. 떠 보이는 조각(예: 산타 모자의 따로 놀던 주름 타원)은 만들지 않는다.
- 뒤·옆·위에서도 확인한다. 걸어다니면 뒤통수가 보인다.

### 2-3. 좌표는 루트 기준으로 쓰고, 관절은 피벗 그룹으로
- 모든 부품 좌표를 **기본 자세의 루트 좌표**로 적고, `attach()`가 부모 기준으로 변환하게 한다. 부품 위치를 한 좌표계에서 조정할 수 있다.
- 움직이는 부위마다 피벗 그룹을 둔다: `Body`(엉덩이), `Head`(목), `Left/Right arm`(어깨), `Left/Right foot`.
- 애니메이션은 스키닝(뼈대) 대신 **피벗 그룹 회전·이동**으로 한다. 가볍고, 메쉬 합치기와 잘 맞는다.
- 부위는 `userData`에 객체로 저장하지 말고 **이름으로 찾는다** (`getObjectByName`). 그래야 `clone()`한 캐릭터도 애니메이션이 된다.

---

## 3. 재질 규칙

- 기본은 **`MeshStandardMaterial` 1개**. `MeshPhysicalMaterial`(clearcoat)은 쇼케이스 클로즈업 전용이다.
  - clearcoat를 빼면 거칠기(roughness)를 약 30% 낮춰 광택 느낌을 보충한다.
- 색은 재질을 나누지 말고 **정점 색(vertex color)**으로 넣는다 → 재질 1개로 합칠 수 있다.
- 금속(버클 등)처럼 꼭 다른 성질이 필요한 부위만 재질을 하나 더 둔다. 그 외엔 색으로 흉내 낸다.
  - 산타에서 합치기를 하면 금색 버클의 금속 광택이 사라졌지만 게임 크기에서는 티가 나지 않았다.
- 재질은 캐릭터끼리 **공유**한다. 캐릭터마다 `new Material()` 하지 않는다.
- 부드러운 느낌의 핵심 설정 (이건 성능 부담이 거의 없으니 항상 켠다):

```js
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.5;
const pmrem = new THREE.PMREMGenerator(renderer);
scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture; // 1회만 생성
pmrem.dispose();
scene.environmentIntensity = 0.7;
```

---

## 4. 메쉬 합치기 (그리기 호출 줄이기)

**같이 움직이는 부품은 하나의 메쉬로 합친다.** 산타는 45개 → 6개(부위 수)가 됐다.

```js
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

// group 바로 아래 메쉬들을 하나로 합치고, 각 재질 색을 정점 색으로 굽는다.
function mergeMeshes(group, material) {
  const meshes = group.children.filter(c => c.isMesh);
  if (!meshes.length) return;
  const parts = meshes.map(mesh => {
    mesh.updateMatrix();
    const src = mesh.geometry;
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', src.attributes.position.clone());
    g.setAttribute('normal', src.attributes.normal.clone());
    const n = src.attributes.position.count;
    g.setIndex(src.index ? src.index.clone() : Array.from({ length: n }, (_, i) => i));
    g.applyMatrix4(mesh.matrix);
    const { r, g: gr, b } = mesh.material.color;
    const colors = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) colors.set([r, gr, b], i * 3);
    g.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    return g;
  });
  meshes.forEach(m => group.remove(m));
  group.add(new THREE.Mesh(mergeGeometries(parts, false), material)); // material: { vertexColors: true }
}
```

주의:
- 합칠 지오메트리는 속성(attribute) 구성이 같아야 한다 → 위처럼 `position · normal · color`만 남기고, 인덱스 유무를 맞춘다.
- 합치면 공유하던 구 지오메트리가 복사되므로 **정점 메모리는 늘 수 있다** (medium 설정에서 +25%). 호출 수 감소가 훨씬 이득이라 감수한다.
- 합치기는 **모델을 다 만든 뒤 마지막 단계**에서 옵션으로 켠다. 개발 중에는 꺼 두면 부품별로 이름을 보며 디버깅하기 쉽다.

---

## 5. 여러 개 띄우기

| 상황 | 방법 |
|---|---|
| 같은 캐릭터 여러 명 (각자 다르게 움직임) | 템플릿 1개를 만들고 `template.clone()` → 지오메트리·재질 공유 |
| 같은 모양 수십~수천 개 (나무, 풀, 타일, 똑같이 움직이는 몹) | `InstancedMesh` → 종류당 호출 1회 |
| 관절 있는 같은 유닛이 아주 많음 | 부위별 `InstancedMesh` (몸통·머리·팔·발 각각) |
| 멀리 있는 캐릭터 | `THREE.LOD`로 `low` / 더 낮은 버전 교체 |
| 타일 맵 | 같은 재질 타일을 지오메트리 하나로 합치거나 `InstancedMesh` |

- 캐릭터 생성은 무겁다 (산타 원본 30~50ms). **게임 시작 시 미리 만들고 재사용**한다. 전투 중에 새로 만들지 않는다.

---

## 6. 조명·그림자·렌더러

- 조명: 환경광(RoomEnvironment) + `DirectionalLight` 1~3개 + `AmbientLight`. 점광원(PointLight) 다수는 피한다.
- 그림자: 기본은 **발밑 블롭 그림자** (방사형 그라데이션 텍스처 1장을 평면에, 텍스처·재질 공유).
  - 실시간 그림자를 켜면 그림자 맵 그리기 때문에 **그리기 호출이 2배**가 된다 (산타 원본 45 → 91).
  - 꼭 필요하면 조명 1개만, `mapSize` 1024, 그림자 카메라 범위를 장면에 딱 맞게.
- 렌더러:
  - `renderer.setPixelRatio(Math.min(devicePixelRatio, 2))` — 모바일 게임은 1.5까지 내려도 된다.
  - `powerPreference: 'high-performance'` (게임), `'low-power'` (위젯·장식).
  - 작은 위젯은 **작은 캔버스를 CSS로 움직인다** (산책 산타 방식). 화면 전체 캔버스를 쓰지 않는다.
  - 화면에 안 보일 때(탭 숨김, 일시정지)는 렌더 루프를 멈춘다.

---

## 7. 애니메이션

- 걷기 같은 반복 동작은 **위상(phase) 하나로 계산**한다 (`sin`, `cos`). 키프레임 데이터가 필요 없다.
- 발이 땅에 닿아 있는 동안은 이동 속도와 똑같이 뒤로 보내야 **발이 미끄러지지 않는다** (`walk.js`의 `groundSpeed`).
- 여러 캐릭터는 시작 위상을 다르게 줘서 똑같이 움직이지 않게 한다 (`createWalkAnimator(root, { phase })`).
- `dt`는 최대 0.1초로 자른다 (탭 복귀 시 순간이동 방지).
- `prefers-reduced-motion`이면 걷지 않고 서 있게 한다.

---

## 8. 정리(메모리 누수 방지)

교체·삭제 시 반드시 해제한다:

```js
const seen = new Set();
root.traverse(o => {
  if (!o.isMesh) return;
  if (!seen.has(o.geometry)) { seen.add(o.geometry); o.geometry.dispose(); }
  if (!seen.has(o.material)) { seen.add(o.material); o.material.dispose(); }
});
texture?.dispose(); renderer.dispose(); // 위젯을 완전히 없앨 때
```

---

## 9. 번들 크기

- Three.js 자체가 gzip 약 140KB다. 모델 코드는 캐릭터당 수 KB로 무시할 수준이다.
- `import * as THREE`도 빌드 시 트리셰이킹되지만, addons는 **필요한 것만** 개별 import한다.
- 위젯처럼 남의 앱에 넣는 파일은 Three.js가 통째로 들어간다는 점을 안내한다.
- 외부 3D 파일(.glb)이 필요하면 Draco/Meshopt 압축, 텍스처는 KTX2를 쓴다.

---

## 10. 검증 방법 (작업 끝날 때마다)

1. **숫자 확인** — 렌더 후 `renderer.info.render.triangles`, `renderer.info.render.calls`를 출력해 1장의 예산과 비교한다.
2. **눈으로 확인** — 정면·측면·뒤·위 4방향 스크린샷. 떠 있는 조각, 뚫린 면, 각진 실루엣을 찾는다.
3. **비교 확인** — 원본(high)과 최적화본을 나란히 띄워 본다 (`compare.html` 방식: 카메라 공유, 한쪽씩 부하 테스트).
4. **실기기 확인** — fps는 반드시 **실제 휴대폰**에서 잰다. 클라우드·헤드리스 환경은 GPU가 없어서 fps가 의미 없다.
5. 결과를 커밋 메시지나 README에 삼각형 · 호출 · 재질 수로 남긴다.

---

## 11. Claude에게 주는 작업 규칙

Three.js로 캐릭터·소품·맵을 만들거나 고칠 때:

1. 이 지침서의 **1장 예산**을 먼저 확인하고, 그 안에서 설계한다.
2. 모델 생성 함수는 처음부터 `detail` · `material` · `merge` 옵션을 받게 만들고, 기본값은 **`DEFAULT_QUALITY`(= `PRESETS.game`)**에서 가져온다. 분할 숫자는 **`src/three/quality.js`에서만** 가져오고 모델 파일에 직접 쓰지 않는다. `PRESETS.showcase`는 클로즈업 1개에서만 쓴다.
   - 프로젝트에 `quality.js`가 없으면 이 레포의 `src/three/quality.js`를 복사해서 먼저 만든다.
   - 모델 파일 상단에는 2-1의 두 줄 주석을 넣는다.
3. 움직이는 부위는 피벗 그룹으로 나누고, 부위 이름으로 찾는 헬퍼(`getXxxParts`)를 함께 만든다.
4. 같은 것을 여러 개 띄우면 `clone()` 또는 `InstancedMesh`를 쓴다. 재질·지오메트리를 새로 만들지 않는다.
5. 실시간 그림자 대신 블롭 그림자를 기본으로 한다.
6. 작업이 끝나면 **10장 검증**을 하고, 결과(삼각형 · 호출 · 재질 수, 원본 대비 %)를 사용자에게 보고한다.
7. 예산을 넘겨야 하면 넘기기 전에 이유와 대안을 사용자에게 먼저 설명한다.
