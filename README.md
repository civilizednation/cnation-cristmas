# cnation-cristmas
cnation 크리스마스 — Three.js로 만든 작은 3D 산타 피규어와, 다른 웹앱 위를 걸어다니는 산타 위젯.

- 3D 피규어: https://civilizednation.github.io/cnation-cristmas/
- 산책 위젯 데모: https://civilizednation.github.io/cnation-cristmas/demo.html

## 내 앱에 산타 넣기

`</body>` 앞에 한 줄만 추가하면 화면 아래쪽을 산타가 천천히 걸어다닙니다.
산타는 클릭을 가로채지 않으므로(`pointer-events: none`) 앱 사용을 방해하지 않습니다.

```html
<script src="https://civilizednation.github.io/cnation-cristmas/santa-walker.js"
        data-size="110" data-bottom="0" data-speed="1"></script>
```

| 속성 | 기본값 | 설명 |
|---|---|---|
| `data-size` | `120` | 산타 캔버스 크기(px) |
| `data-bottom` | `0` | 화면 아래에서 띄울 거리(px) |
| `data-speed` | `1` | 걸음 속도 배율 (1 = 천천히 산책) |
| `data-z-index` | `2147483000` | 겹침 순서 |
| `data-rest` | `true` | 가끔 멈춰서 화면 바라보기 |
| `data-auto` | `true` | `false`면 자동으로 띄우지 않음 |

직접 제어하고 싶다면 `data-auto="false"`로 넣고 JS에서 호출하세요.

```js
const santa = window.SantaWalker.mountSantaWalker({ size: 90, bottom: 64 });
santa.pause();   // 멈춤
santa.resume();  // 다시 걷기
santa.destroy(); // 제거
```

React / Next.js에서는 `useEffect`에서 스크립트를 넣으면 됩니다.

```jsx
useEffect(() => {
  const s = document.createElement('script');
  s.src = 'https://civilizednation.github.io/cnation-cristmas/santa-walker.js';
  s.dataset.size = '100';
  document.body.appendChild(s);
}, []);
```

`prefers-reduced-motion`이 켜진 기기에서는 걷지 않고 오른쪽 아래에 서 있습니다.

## 개발

```bash
npm install
npm run dev     # 피규어: /cnation-cristmas/, 데모: /cnation-cristmas/demo.html
npm run build   # dist/ 에 페이지 + santa-walker.js 생성
```

- `src/santa/createSanta.js` — 산타 모델 (몸통·머리·팔·발이 분리된 관절 구조)
- `src/santa/walk.js` — 걷기 애니메이션
- `src/walker.js` — 페이지 위를 걸어다니는 위젯
- `src/main.js` — 3D 피규어 쇼케이스 페이지
