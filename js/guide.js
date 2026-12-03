// 안내 선배: 노란 안전모를 쓴 작업복 차림 픽셀 캐릭터 (상반신)
// 글자 지도 한 칸 = 픽셀 하나. K 윤곽, Y 안전모, S 피부, J 작업복(베이지), N 남색 깃, B 파란 셔츠, G 로고 금색
'use strict';
const GUIDE = (() => {
  const PAL = {"K": "#11141c", "Y": "#f5c400", "y": "#c99a00", "w": "#fff6b0", "S": "#f2c9a0", "s": "#cf9f78", "H": "#2a2320", "J": "#cdbfa8", "j": "#a29682", "N": "#262a34", "n": "#3d4458", "B": "#2a7fc4", "G": "#c1a255", "M": "#a5503c", "R": "#e8463a", "W": "#ffffff", "T": "#7fc8f0"};
  const MAPS = {
    base: [
      "......KKKKKKKKK.......",
      "....KKYYYYYYYwYKK.....",
      "...KYYYYYYYYYYwYYK....",
      "..KYYYYYYYYYYYYYYYK...",
      "..KYYYYYYGGYYYYYYYK...",
      ".KyyyyyyyyyyyyyyyyyK..",
      "..KHHHSSSSSSSSSHHHK...",
      "..KHSSSSSSSSSSSSSHK...",
      "..KSSKKSSSSSSSKKSSK...",
      "..KSSKKSSSSSSSKKSSK...",
      "..KSSSSSSSSSSSSSSSK...",
      "..KsRSSSSSSSSSSSRsK...",
      "..KsSSSSSMMMSSSSSsK...",
      "...KSSSSSSSSSSSSSK....",
      "....KKKSSSSSSSKKK.....",
      "...KJJJNBBBBBNJJJK....",
      "..KJJJJJNBBBNJJJJJK...",
      ".KJJjJJJJNBNJJJJGjJK..",
      ".KJJjJJJJJNJJJJJJjJK..",
    ],
    ok: [
      "......KKKKKKKKK.......",
      "....KKYYYYYYYwYKK.....",
      "...KYYYYYYYYYYwYYK....",
      "..KYYYYYYYYYYYYYYYK...",
      "..KYYYYYYGGYYYYYYYK...",
      ".KyyyyyyyyyyyyyyyyyK..",
      "..KHHHSSSSSSSSSHHHK...",
      "..KHSSSSSSSSSSSSSHK...",
      "..KSSKKSSSSSSSKKSSK...",
      "..KSSKKSSSSSSSKKSSK...",
      "..KSSSSSSSSSSSSSSSK...",
      "..KsRSSMSSSSMSSSRsK...",
      "..KsSSSSMMMMSSSSSsKKK.",
      "...KSSSSSSSSSSSSSK.KS.",
      "....KKKSSSSSSSKKK..KK.",
      "...KJJJNBBBBBNJJJKKSSK",
      "..KJJJJJNBBBNJJJJJKSSK",
      ".KJJjJJJJNBNJJJJGjJSK.",
      ".KJJjJJJJJNJJJJJJjJSK.",
    ],
    ng: [
      "......KKKKKKKKK.......",
      "....KKYYYYYYYwYKK.....",
      "...KYYYYYYYYYYwYYK....",
      "..KYYYYYYYYYYYYYYYK...",
      "..KYYYYYYGGYYYYYYYK...",
      ".KyyyyyyyyyyyyyyyyyK..",
      "T.KHHHSSSSSSSSSHHHKK..",
      "T.KHSSSSSSSSSSSSSHKSK.",
      "T.KSSKKSSSSSSSKKSSKSK.",
      "..KSSKKSSSSSSSKKSSKJK.",
      "..KSSSSSSSSSSSSSSSKJK.",
      "..KsRSSSSSSSSSSSRsKJK.",
      "..KsSSSSMMMMSSSSSsKJK.",
      "...KSSSMSSSSMSSSSKKJK.",
      "....KKKSSSSSSSKKK.....",
      "...KJJJNBBBBBNJJJK....",
      "..KJJJJJNBBBNJJJJJK...",
      ".KJJjJJJJNBNJJJJGjJK..",
      ".KJJjJJJJJNJJJJJJjJK..",
    ]
  };
  const SC = 4; // 그림 1픽셀 = 화면 4px
  const cache = {};
  function src(pose) {
    if (cache[pose]) return cache[pose];
    const m = MAPS[pose], c = document.createElement('canvas');
    c.width = m[0].length * SC; c.height = m.length * SC;
    const x = c.getContext('2d');
    m.forEach((row, j) => [...row].forEach((ch, i) => {
      if (PAL[ch]) { x.fillStyle = PAL[ch]; x.fillRect(i * SC, j * SC, SC, SC); }
    }));
    return (cache[pose] = c.toDataURL());
  }
  // 공정별 한마디 (지시서 말풍선)
  const SAY = [
    '코일은 사람 몸만큼 무거워요. 천천히, 가운데를 맞춰요!',
    '엣지는 압력 세팅이 핵심이에요. 시험 가공으로 맞춰 봐요.',
    '전처리부터 건조까지 한 줄로 쭉 이어진 라인이에요.',
    '카메라 화면에 얼룩이 보이면 바로 눌러 체크해요!',
    '배터리 속 같은 전해액에서도 필름이 잘 붙어 있나 봐요.',
  ];
  // 말풍선 달린 선배 HTML
  function html(pose, text, cls = '') {
    return `<div class="guide ${cls}"><img class="guide-face pix" src="${src(pose)}" alt="안내 선배"><p class="bubble">${text}</p></div>`;
  }
  return { src, html, SAY };
})();
